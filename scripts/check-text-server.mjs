/*
 * Täglicher Test des Zwischenservers (.github/workflows/text-server.yml).
 * Der Rückfall auf die alte API verdeckt einen Ausfall, deshalb prüft GitHub den neuen Weg.
 */
import { pathToFileURL } from "node:url";

const SERVER = "https://text.qurancar.com/v1";

export async function checkTextServer(fetchImpl = fetch) {
  for (const [path, count] of [["/sure/1/7", 7], ["/vers/14/41/12", 1]]) {
    const response = await fetchImpl(`${SERVER}${path}`, {
      headers: { Origin: "https://qurancar.de" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`${path}: Status ${response.status}`);
    const data = await response.json();
    const verses = data.verses || [data.verse];
    if (verses.length !== count || !verses.every((verse) => verse?.words?.length)) throw new Error(`${path}: unvollständig`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await checkTextServer();
  console.log("Zwischenserver antwortet vollständig.");
}
