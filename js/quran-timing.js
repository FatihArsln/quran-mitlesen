/**
 * Wort-Timing aus Quran.com API v4.
 * Segmente sind [from, to, startMs, endMs]: from inklusive, to exklusive,
 * 0-basiert über die Wörter (ohne Versende-Zeichen). Werte dürfen Zahlen
 * oder Zahlenstrings sein. Dreiwerte [index, startMs, endMs] gelten als ein Wort.
 */

function parseSegment(row, segmentIndex) {
  if (!Array.isArray(row)) return null;
  const nums = row.slice(0, 4).map((value) => Number(value));
  if (nums.some((value) => !Number.isFinite(value))) return null;
  if (row.length >= 4) {
    const [from, to, start, end] = nums;
    if (to <= from || end <= start) return null;
    return { from, to, start, end, segmentIndex };
  }
  if (row.length === 3) {
    const [index, start, end] = nums;
    if (end <= start) return null;
    return { from: index, to: index + 1, start, end, segmentIndex };
  }
  return null;
}

/**
 * @param {Array<Array<number|string>>} segments
 * @param {number} timeMs Position in der Vers-Audiodatei
 * @returns {{from: number, to: number, segmentIndex: number}|null}
 */
export function findActiveWordRange(segments, timeMs) {
  if (!Number.isFinite(timeMs) || !Array.isArray(segments) || segments.length === 0) return null;
  const parsed = [];
  for (let index = 0; index < segments.length; index += 1) {
    const segment = parseSegment(segments[index], index);
    if (segment) parsed.push(segment);
  }
  if (parsed.length === 0) return null;
  parsed.sort((a, b) => a.start - b.start || a.from - b.from);

  let hold = null;
  for (const segment of parsed) {
    if (timeMs < segment.start) break;
    if (timeMs < segment.end) {
      return { from: segment.from, to: segment.to, segmentIndex: segment.segmentIndex };
    }
    hold = segment;
  }
  if (hold && timeMs >= hold.start) {
    return { from: hold.from, to: hold.to, segmentIndex: hold.segmentIndex };
  }
  return null;
}

/** Nur diese Hosts liefert die Quran.com-API für die angebotenen Rezitatoren. */
export const AUDIO_HOSTS = ["verses.quran.com", "mirrors.quranicaudio.com"];

/** Absolute https-URL nur auf einem zugelassenen Audio-Host. */
export function isAllowedAudioUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && AUDIO_HOSTS.includes(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Relative, protokollrelative oder absolute Rezitations-URL.
 * Absolute Adressen anderer Hosts werden verworfen.
 */
export function resolveRecitationUrl(url) {
  if (!url) return null;
  const value = String(url).trim();
  if (!value) return null;
  let absolute = value;
  if (value.startsWith("//")) absolute = `https:${value}`;
  else if (!value.startsWith("https://") && !value.startsWith("http://")) {
    absolute = `https://verses.quran.com/${value.replace(/^\/+/, "")}`;
  }
  return isAllowedAudioUrl(absolute) ? absolute : null;
}

const HTML_ENTITIES = {
  nbsp: " ",
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
};

/** Fußnoten-Tags aus Übersetzungen entfernen, damit nur Text angezeigt wird. */
export function stripHtml(value) {
  return String(value ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&([a-z]+);/gi, (full, name) => HTML_ENTITIES[name.toLowerCase()] ?? full)
    .replace(/&#(\d+);/g, (_, digits) => {
      const code = Number(digits);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}
