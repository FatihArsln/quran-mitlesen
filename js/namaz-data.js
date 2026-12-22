/**
 * Texte für „Namaz lernen“ (hanafitische Reihenfolge, wie in türkischen Moscheen üblich).
 *
 * Arabische Gebetstexte: überliefert und gemeinfrei. Lesehilfen und Übersetzungen: eigene Fassung.
 * Aufnahmen: Muhammad Jumah für OpenDua, CC BY 4.0, gestreamt von audio.opendua.org.
 * Quranverse und kurze Suren kommen beim Öffnen von der Quran.com API und stehen nicht hier.
 *
 * lines: from/to sind Sekunden in der Aufnahme (an den Atempausen gemessen).
 * Ohne audio gibt es noch keine frei nutzbare Aufnahme mit genau diesem Wortlaut.
 */

const OPENDUA = "https://audio.opendua.org/hisn/v0.0.3/";

/** Lehrende Fassung: Mahmud Khalil al-Husary (Muallim), langsam und deutlich. */
export const TEACHING_RECITER_ID = 12;

export const GROUPS = [
  { id: "order", key: "namaz.groupOrder" },
  { id: "witr", key: "namaz.groupWitr" },
  { id: "surahs", key: "namaz.groupSurahs" },
];

const surah = (chapter, group = "surahs", when = "namaz.whenSurah") => ({ id: `sure-${chapter}`, group, when, chapter });

export const ITEMS = [
  {
    id: "subhaneke", group: "order", when: "namaz.whenStart", audio: `${OPENDUA}OD-028.mp3`,
    name: { tr: "Sübhâneke", de: "Subhanaka", en: "Subhanaka" }, arabicName: "سُبْحَانَكَ",
    lines: [
      { from: 0, to: 6.3, ar: "سُبْحَانَكَ اللّٰهُمَّ وَبِحَمْدِكَ", lat: "Subhânakallâhumma wa bihamdik", okunus: "Sübhânekellâhümme ve bihamdik",
        de: "Gepriesen bist Du, o Allah, und Lob sei Dir.", en: "Glory be to You, O Allah, and praise be to You.", tr: "Allah’ım! Seni her eksiklikten uzak tutar, sana hamdederim." },
      { from: 6.7, to: 11.5, ar: "وَتَبَارَكَ اسْمُكَ وَتَعَالَى جَدُّكَ", lat: "wa tabârakasmuk, wa taʿâlâ jadduk", okunus: "ve tebârekesmük, ve teâlâ ceddük",
        de: "Gesegnet ist Dein Name und erhaben Deine Größe.", en: "Blessed is Your name and exalted is Your majesty.", tr: "Adın mübarektir, şanın yücedir." },
      { from: 11.5, to: 15.9, ar: "وَلَا إِلٰهَ غَيْرُكَ", lat: "wa lâ ilâha ghayruk", okunus: "ve lâ ilâhe gayrük",
        de: "Und es gibt keinen Gott außer Dir.", en: "And there is no god but You.", tr: "Senden başka ilah yoktur." },
    ],
  },
  surah(1, "order", "namaz.whenStand"),
  {
    id: "ruku", group: "order", when: "namaz.whenRuku", times: 3, audio: `${OPENDUA}OD-033.mp3`,
    name: { tr: "Rükû tesbihi", de: "Im Rukuʿ", en: "In rukuʿ" }, arabicName: "الرُّكُوع",
    lines: [{ from: 0, to: 3.8, ar: "سُبْحَانَ رَبِّيَ الْعَظِيمِ", lat: "Subhâna rabbiyal ʿazîm", okunus: "Sübhâne Rabbiyel azîm",
      de: "Gepriesen sei mein Herr, der Gewaltige.", en: "Glory be to my Lord, the Magnificent.", tr: "Yüce Rabbimi her eksiklikten uzak tutarım." }],
  },
  {
    id: "semiallah", group: "order", when: "namaz.whenRise", audio: `${OPENDUA}OD-038.mp3`,
    name: { tr: "Semiallâhü limen hamideh", de: "Samiʿallahu liman hamidah", en: "Samiʿallahu liman hamidah" }, arabicName: "سَمِعَ اللّٰهُ",
    lines: [{ from: 0, to: 4.1, ar: "سَمِعَ اللّٰهُ لِمَنْ حَمِدَهُ", lat: "Samiʿallâhu liman hamidah", okunus: "Semiallâhü limen hamideh",
      de: "Allah hört den, der Ihn lobt.", en: "Allah hears the one who praises Him.", tr: "Allah, kendisine hamdedeni işitir." }],
  },
  {
    id: "rabbena-hamd", group: "order", when: "namaz.whenRisen", audio: `${OPENDUA}OD-039.mp3`,
    name: { tr: "Rabbenâ ve lekel hamd", de: "Rabbana wa lakal hamd", en: "Rabbana wa lakal hamd" }, arabicName: "رَبَّنَا وَلَكَ الْحَمْدُ",
    lines: [{ from: 0, to: 3.5, ar: "رَبَّنَا وَلَكَ الْحَمْدُ", lat: "Rabbanâ wa lakal hamd", okunus: "Rabbenâ ve lekel hamd",
      de: "Unser Herr, und Dir gebührt das Lob.", en: "Our Lord, and to You belongs all praise.", tr: "Rabbimiz! Hamd yalnız sanadır." }],
  },
  {
    id: "secde", group: "order", when: "namaz.whenSujud", times: 3, audio: `${OPENDUA}OD-041.mp3`,
    name: { tr: "Secde tesbihi", de: "Im Sujud", en: "In sujud" }, arabicName: "السُّجُود",
    lines: [{ from: 0, to: 3.6, ar: "سُبْحَانَ رَبِّيَ الْأَعْلَى", lat: "Subhâna rabbiyal aʿlâ", okunus: "Sübhâne Rabbiyel a’lâ",
      de: "Gepriesen sei mein Herr, der Höchste.", en: "Glory be to my Lord, the Most High.", tr: "En yüce olan Rabbimi her eksiklikten uzak tutarım." }],
  },
  {
    id: "tahiyyat", group: "order", when: "namaz.whenSit", audio: `${OPENDUA}OD-052.mp3`,
    name: { tr: "Ettehiyyâtü", de: "At-Tahiyyat", en: "At-Tahiyyat" }, arabicName: "التَّحِيَّات",
    lines: [
      { from: 0.2, to: 3.9, ar: "التَّحِيَّاتُ لِلّٰهِ", lat: "At-tahiyyâtu lillâhi", okunus: "Ettehıyyâtü lillâhi",
        de: "Alle Ehrerbietung gebührt Allah,", en: "All greetings are for Allah,", tr: "Bütün tazimler Allah’a mahsustur," },
      { from: 4.0, to: 8.8, ar: "وَالصَّلَوَاتُ وَالطَّيِّبَاتُ", lat: "was-salawâtu wat-tayyibât", okunus: "vessalevâtü vettayyibât",
        de: "ebenso die Gebete und alles Gute.", en: "and all prayers and good things.", tr: "bütün ibadetler ve güzel sözler de." },
      { from: 9.0, to: 13.5, ar: "السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ", lat: "As-salâmu ʿalayka ayyuhan-nabiyyu", okunus: "Esselâmü aleyke eyyühen-nebiyyü",
        de: "Friede sei mit dir, o Prophet,", en: "Peace be upon you, O Prophet,", tr: "Ey Peygamber! Selam sana olsun," },
      { from: 13.5, to: 17.8, ar: "وَرَحْمَةُ اللّٰهِ وَبَرَكَاتُهُ", lat: "wa rahmatullâhi wa barakâtuh", okunus: "ve rahmetullâhi ve berakâtüh",
        de: "und Allahs Barmherzigkeit und Sein Segen.", en: "and the mercy of Allah and His blessings.", tr: "Allah’ın rahmeti ve bereketi de." },
      { from: 17.9, to: 24.9, ar: "السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللّٰهِ الصَّالِحِينَ", lat: "As-salâmu ʿalaynâ wa ʿalâ ʿibâdillâhis-sâlihîn", okunus: "Esselâmü aleynâ ve alâ ibâdillâhis-sâlihîn",
        de: "Friede sei mit uns und mit Allahs rechtschaffenen Dienern.", en: "Peace be upon us and upon the righteous servants of Allah.", tr: "Selam bize ve Allah’ın salih kullarına olsun." },
      { from: 25.5, to: 35.0, ar: "أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللّٰهُ", lat: "Ash-hadu an lâ ilâha illallâh", okunus: "Eşhedü en lâ ilâhe illallâh",
        de: "Ich bezeuge, dass es keinen Gott gibt außer Allah,", en: "I bear witness that there is no god but Allah,", tr: "Şahitlik ederim ki Allah’tan başka ilah yoktur," },
      { from: 35.3, to: 42.9, ar: "وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ", lat: "wa ash-hadu anna Muhammadan ʿabduhu wa rasûluh", okunus: "ve eşhedü enne Muhammeden abdühû ve resûlüh",
        de: "und ich bezeuge, dass Muhammad Sein Diener und Gesandter ist.", en: "and I bear witness that Muhammad is His servant and messenger.", tr: "ve şahitlik ederim ki Muhammed O’nun kulu ve elçisidir." },
    ],
  },
  {
    id: "salli", group: "order", when: "namaz.whenLastSit", audio: `${OPENDUA}OD-053.mp3`,
    name: { tr: "Allâhümme salli", de: "Allahumma salli", en: "Allahumma salli" }, arabicName: "اللّٰهُمَّ صَلِّ",
    lines: [
      { from: 0, to: 7.8, ar: "اللّٰهُمَّ صَلِّ عَلَى مُحَمَّدٍ", lat: "Allâhumma salli ʿalâ Muhammad", okunus: "Allâhümme salli alâ Muhammedin",
        de: "O Allah, segne Muhammad", en: "O Allah, send prayers upon Muhammad", tr: "Allah’ım! Muhammed’e" },
      { from: 8.0, to: 13.6, ar: "وَعَلَى آلِ مُحَمَّدٍ", lat: "wa ʿalâ âli Muhammad", okunus: "ve alâ âli Muhammed",
        de: "und die Familie Muhammads,", en: "and upon the family of Muhammad,", tr: "ve Muhammed’in ailesine rahmet eyle," },
      { from: 13.7, to: 19.7, ar: "كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ", lat: "kamâ sallayta ʿalâ Ibrâhîm", okunus: "kemâ salleyte alâ İbrâhîme",
        de: "wie Du Ibrahim gesegnet hast", en: "as You sent prayers upon Ibrahim", tr: "İbrahim’e" },
      { from: 19.9, to: 25.7, ar: "وَعَلَى آلِ إِبْرَاهِيمَ", lat: "wa ʿalâ âli Ibrâhîm", okunus: "ve alâ âli İbrâhîm",
        de: "und die Familie Ibrahims.", en: "and upon the family of Ibrahim.", tr: "ve İbrahim’in ailesine rahmet ettiğin gibi." },
      { from: 25.7, to: 31.7, ar: "إِنَّكَ حَمِيدٌ مَجِيدٌ", lat: "innaka hamîdun majîd", okunus: "inneke hamîdün mecîd",
        de: "Du bist wahrlich der Lobenswerte, der Ruhmvolle.", en: "You are indeed Praiseworthy, Glorious.", tr: "Şüphesiz sen övülmeye layıksın, şanı yücesin." },
    ],
  },
  {
    id: "barik", group: "order", when: "namaz.whenLastSit", audio: `${OPENDUA}OD-053.mp3`,
    name: { tr: "Allâhümme bârik", de: "Allahumma barik", en: "Allahumma barik" }, arabicName: "اللّٰهُمَّ بَارِكْ",
    lines: [
      { from: 31.8, to: 38.4, ar: "اللّٰهُمَّ بَارِكْ عَلَى مُحَمَّدٍ", lat: "Allâhumma bârik ʿalâ Muhammad", okunus: "Allâhümme bârik alâ Muhammedin",
        de: "O Allah, gib Muhammad Deinen Segen", en: "O Allah, bless Muhammad", tr: "Allah’ım! Muhammed’e" },
      { from: 38.4, to: 44.5, ar: "وَعَلَى آلِ مُحَمَّدٍ", lat: "wa ʿalâ âli Muhammad", okunus: "ve alâ âli Muhammed",
        de: "und der Familie Muhammads,", en: "and the family of Muhammad,", tr: "ve Muhammed’in ailesine bereket ver," },
      { from: 44.6, to: 51.6, ar: "كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ", lat: "kamâ bârakta ʿalâ Ibrâhîm", okunus: "kemâ bârekte alâ İbrâhîme",
        de: "wie Du Ibrahim Deinen Segen gegeben hast", en: "as You blessed Ibrahim", tr: "İbrahim’e" },
      { from: 51.7, to: 57.4, ar: "وَعَلَى آلِ إِبْرَاهِيمَ", lat: "wa ʿalâ âli Ibrâhîm", okunus: "ve alâ âli İbrâhîm",
        de: "und der Familie Ibrahims.", en: "and the family of Ibrahim.", tr: "ve İbrahim’in ailesine bereket verdiğin gibi." },
      { from: 57.4, to: 63.9, ar: "إِنَّكَ حَمِيدٌ مَجِيدٌ", lat: "innaka hamîdun majîd", okunus: "inneke hamîdün mecîd",
        de: "Du bist wahrlich der Lobenswerte, der Ruhmvolle.", en: "You are indeed Praiseworthy, Glorious.", tr: "Şüphesiz sen övülmeye layıksın, şanı yücesin." },
    ],
  },
  {
    id: "rabbena-atina", group: "order", when: "namaz.whenLastSit", audio: `${OPENDUA}OD-235.mp3`,
    name: { tr: "Rabbenâ âtinâ", de: "Rabbana atina", en: "Rabbana atina" }, arabicName: "رَبَّنَا آتِنَا",
    lines: [
      { from: 0, to: 5.9, ar: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً", lat: "Rabbanâ âtinâ fid-dunyâ hasanatan", okunus: "Rabbenâ âtinâ fid-dünyâ haseneten",
        de: "Unser Herr, gib uns im Diesseits Gutes", en: "Our Lord, give us good in this world", tr: "Rabbimiz! Bize dünyada iyilik ver," },
      { from: 5.9, to: 9.5, ar: "وَفِي الْآخِرَةِ حَسَنَةً", lat: "wa fil-âkhirati hasanatan", okunus: "ve fil-âhırati haseneten",
        de: "und im Jenseits Gutes", en: "and good in the hereafter", tr: "ahirette de iyilik ver" },
      { from: 9.5, to: 14.3, ar: "وَقِنَا عَذَابَ النَّارِ", lat: "wa qinâ ʿadhâban-nâr", okunus: "ve kınâ azâben-nâr",
        de: "und bewahre uns vor der Strafe des Feuers.", en: "and protect us from the punishment of the Fire.", tr: "ve bizi ateş azabından koru." },
    ],
  },
  {
    id: "rabbenagfirli", group: "order", when: "namaz.whenLastSit", chapter: 14, verse: 41,
    name: { tr: "Rabbenağfirlî", de: "Rabbanaghfirli", en: "Rabbanaghfirli" }, arabicName: "رَبَّنَا اغْفِرْ لِي",
  },
  {
    id: "selam", group: "order", when: "namaz.whenEnd", times: 2,
    name: { tr: "Selâm", de: "Salam", en: "Salam" }, arabicName: "السَّلَام",
    lines: [{ ar: "السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللّٰهِ", lat: "As-salâmu ʿalaykum wa rahmatullâh", okunus: "Esselâmü aleyküm ve rahmetullâh",
      de: "Friede sei mit euch und Allahs Barmherzigkeit.", en: "Peace be upon you and the mercy of Allah.", tr: "Allah’ın selamı ve rahmeti üzerinize olsun." }],
  },
  {
    id: "kunut-1", group: "witr", when: "namaz.whenWitr",
    name: { tr: "Kunut 1 · Allâhümme innâ nesteînük", de: "Qunut 1 · Allahumma inna nastaʿinuk", en: "Qunut 1 · Allahumma inna nastaʿinuk" }, arabicName: "الْقُنُوت ١",
    lines: [
      { ar: "اللّٰهُمَّ إِنَّا نَسْتَعِينُكَ وَنَسْتَغْفِرُكَ وَنَسْتَهْدِيكَ", lat: "Allâhumma innâ nastaʿînuka wa nastaghfiruka wa nastahdîk", okunus: "Allâhümme innâ nesteînüke ve nestağfirüke ve nestehdîk",
        de: "O Allah, wir bitten Dich um Hilfe, um Vergebung und um Rechtleitung.", en: "O Allah, we ask You for help, forgiveness and guidance.", tr: "Allah’ım! Senden yardım, bağışlanma ve hidayet dileriz." },
      { ar: "وَنُؤْمِنُ بِكَ وَنَتُوبُ إِلَيْكَ وَنَتَوَكَّلُ عَلَيْكَ", lat: "wa nu’minu bika wa natûbu ilayka wa natawakkalu ʿalayk", okunus: "ve nü’minü bike ve netûbü ileyke ve netevekkelü aleyk",
        de: "Wir glauben an Dich, kehren reuig zu Dir um und vertrauen auf Dich.", en: "We believe in You, turn to You in repentance and rely on You.", tr: "Sana iman eder, sana tövbe eder ve sana güveniriz." },
      { ar: "وَنُثْنِي عَلَيْكَ الْخَيْرَ كُلَّهُ نَشْكُرُكَ وَلَا نَكْفُرُكَ", lat: "wa nuthnî ʿalaykal khayra kullahu nashkuruka wa lâ nakfuruk", okunus: "ve nüsnî aleykel hayra küllehû neşkürüke ve lâ nekfürük",
        de: "Wir loben Dich für alles Gute, danken Dir und sind nicht undankbar.", en: "We praise You for all good, thank You and are not ungrateful.", tr: "Bütün hayırlarla seni överiz, sana şükreder, nankörlük etmeyiz." },
      { ar: "وَنَخْلَعُ وَنَتْرُكُ مَنْ يَفْجُرُكَ", lat: "wa nakhlaʿu wa natruku man yafjuruk", okunus: "ve nahleu ve netrukü men yefcürük",
        de: "Wir sagen uns von dem los, der sich Dir widersetzt, und verlassen ihn.", en: "We renounce and leave whoever disobeys You.", tr: "Sana karşı geleni bırakır, ondan ayrılırız." },
    ],
  },
  {
    id: "kunut-2", group: "witr", when: "namaz.whenWitr",
    name: { tr: "Kunut 2 · Allâhümme iyyâke na’büdü", de: "Qunut 2 · Allahumma iyyaka naʿbudu", en: "Qunut 2 · Allahumma iyyaka naʿbudu" }, arabicName: "الْقُنُوت ٢",
    lines: [
      { ar: "اللّٰهُمَّ إِيَّاكَ نَعْبُدُ وَلَكَ نُصَلِّي وَنَسْجُدُ", lat: "Allâhumma iyyâka naʿbudu wa laka nusallî wa nasjud", okunus: "Allâhümme iyyâke na’büdü ve leke nüsallî ve nescüd",
        de: "O Allah, nur Dir dienen wir, für Dich beten wir und werfen uns nieder.", en: "O Allah, You alone we worship, to You we pray and prostrate.", tr: "Allah’ım! Yalnız sana kulluk eder, senin için namaz kılar, sana secde ederiz." },
      { ar: "وَإِلَيْكَ نَسْعَى وَنَحْفِدُ", lat: "wa ilayka nasʿâ wa nahfid", okunus: "ve ileyke nes’â ve nahfid",
        de: "Zu Dir streben und eilen wir.", en: "Towards You we strive and hasten.", tr: "Sana koşar, sana yönelmek için çabalarız." },
      { ar: "نَرْجُو رَحْمَتَكَ وَنَخْشَى عَذَابَكَ", lat: "narjû rahmataka wa nakhshâ ʿadhâbak", okunus: "nercû rahmeteke ve nahşâ azâbek",
        de: "Wir hoffen auf Deine Barmherzigkeit und fürchten Deine Strafe.", en: "We hope for Your mercy and fear Your punishment.", tr: "Rahmetini umar, azabından korkarız." },
      { ar: "إِنَّ عَذَابَكَ بِالْكُفَّارِ مُلْحِقٌ", lat: "inna ʿadhâbaka bil-kuffâri mulhiq", okunus: "inne azâbeke bil-küffâri mülhık",
        de: "Deine Strafe trifft gewiss die Leugner.", en: "Your punishment will surely reach the deniers.", tr: "Şüphesiz azabın inkâr edenlere ulaşır." },
    ],
  },
  ...[103, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114].map((chapter) => surah(chapter)),
];

export function itemById(id) {
  return ITEMS.find((item) => item.id === id) || null;
}

export function hasAudio(item) {
  return Boolean(item.audio || item.chapter);
}

/** Aufnahmen nur von OpenDua; Quran-Audio prüft quran-timing.js. */
export function isAllowedDuaUrl(url) {
  return typeof url === "string" && url.startsWith(OPENDUA) && /^OD-\d{3}\.mp3$/.test(url.slice(OPENDUA.length));
}
