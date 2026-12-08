/**
 * Türkische und ASCII-Schreibweise auf dieselbe Suchform bringen.
 * Großes punktiertes İ, großes I und kleines ı fallen alle auf „i“.
 */

const FOLD = {
  ç: "c",
  ğ: "g",
  ö: "o",
  ş: "s",
  ü: "u",
  â: "a",
  î: "i",
  û: "u",
  á: "a",
  à: "a",
  ä: "a",
  é: "e",
  è: "e",
  ê: "e",
  ó: "o",
  ò: "o",
  ú: "u",
};

export function foldTurkish(value) {
  if (value == null) return "";
  let text = String(value).normalize("NFC").toLocaleLowerCase("tr");
  text = text.replace(/ı/g, "i");
  let folded = "";
  for (const ch of text) folded += FOLD[ch] ?? ch;
  folded = folded.normalize("NFD").replace(/\p{M}/gu, "");
  return folded.replace(/[^a-z0-9]+/g, " ").trim();
}
