import { STORY_CHAPTERS } from "./story";
import type { ObjectiveOption, StoryChapter } from "./story";

// ─────────────────────────────────────────────────────────────────────────────
// ROCKRIDGE RANCH — központi konfiguráció és szimulációs motor.
// Minden egyensúlyi érték (árak, fizetések, kapacitások, fáradtság, súlyok,
// öröklési valószínűségek, tehetségkeretek) itt, egy helyen módosítható.
// A felület (App.tsx) csak megjelenít; a szabályokat ez a modul ellenőrzi.
// ─────────────────────────────────────────────────────────────────────────────

// Egy megismerési EGYSÉG pontértéke (lásd CONFIG.potentialDiscovery).
const POTENTIAL_DISCOVERY_UNIT = 10;

export const CONFIG = {
  startMoney: 14000,
  startReputation: 12,
  maxHorses: 20,
  maxStaff: 10,
  horseUpkeepPerWeek: 38, // $ / ló / hét (automatikus ellátás)
  breedingFee: 600, // sikeres vemhességkor fizetendő
  breedingBaseChance: 0.5,
  pregnancyWeeks: 10,
  raisingWeeks: 2, // ellés után ennyi hétig nem edzhető/versenyeztethető az utód
  breedingCooldownWeeks: 6, // ellés/párosítás után a szülők pihennek
  restFatigue: -30, // beosztás nélküli hét: automatikus normál pihenés
  regenBaseFatigue: -42, // regenerációs istálló alapja (+ szint és állatkezelés bónusz)
  trainingFatigue: { 1: 10, 2: 15, 3: 25 } as Record<number, number>,
  trainingGainScale: { 1: 0.62, 2: 1, 3: 1.55 } as Record<number, number>,
  trainingBaseGain: 2.35,
  // Egy teljes heti szakági edzés alapmennyisége pontosan ugyanannyi szakági
  // tapasztalat, mint egy hivatalos versenyen való részvétel alapmennyisége.
  disciplineXpBase: 8,
  // Kevés, csak az aktuális hétre szóló kártya: a versenyek száma és
  // rangja a hírnévszinttel nő (lásd weeklyCompetitionTiers).
  // Véletlenszerű esemény: a hét egy véletlen pillanatában, azonnali
  // felugró ablakkal jelentkezik (nem kártyaként, nem a naptárban).
  randomEventChancePerWeek: 0.3,
  // Idősebességek: szünet / normál / kétszeres / négyszeres (másodperc/hét).
  speedSecondsPerWeek: [0, 5, 2.5, 1.25],
  maxEntriesPerCompetition: 3,
  // Relatív fejlődési szorzók (nem közvetlenül hozzáadandó pontok; a
  // mögöttes sebességet a trainingBaseGain és a disciplineXpBase adja).
  // A célzott képességedzés az alapképességek egyetlen hatékony útja:
  // szakági edzés és versenyzés csak rendkívül kis mértékben fejleszti őket,
  // így folyamatos versenyeztetéssel nem lehet rövid idő alatt fizikailag
  // kiválóvá tenni egy lovat.
  growth: {
    abilityTraining: { base: 1.0, discipline: 0.0 },
    disciplineTraining: { base: 0.05, discipline: 1.0 },
    competition: { base: 0.05, discipline: 1.0 },
    lovarda: { base: 0.0, discipline: 0.0 },
    rest: { base: 0.0, discipline: 0.0 },
  },
  // Potenciál-megismerés: a tevékenységek pontjai képességenként szűkítik
  // az ismert minimum–maximum potenciálsávot. A pontmennyiséget a lóhoz
  // beosztott ember lóismerete szorozza: 0,6 + 0,1 × Lóismeret.
  // Egy EGYSÉG jelenleg 10 megismerési pont: verseny 1 egység (10 pont),
  // képességedzés 1,5 egység (15 pont), szakági edzés és felügyelt
  // regeneráció 0,5–0,5 egység (5–5 pont). Az egység átírásával minden
  // tevékenység pontmennyisége arányosan változik.
  potentialDiscovery: {
    unit: POTENTIAL_DISCOVERY_UNIT,
    competition: 1 * POTENTIAL_DISCOVERY_UNIT,
    abilityTraining: 1.5 * POTENTIAL_DISCOVERY_UNIT,
    disciplineTraining: 0.5 * POTENTIAL_DISCOVERY_UNIT,
    regeneration: 0.5 * POTENTIAL_DISCOVERY_UNIT,
    knowledgeBase: 0.6,
    knowledgePerLevel: 0.1,
  },
  // Automatikus pihenés alapbeállításai (a tulajdonosi házban állítható).
  autoRest: { enabled: true, restThreshold: 25, resumeThreshold: 90 },
  // XP: minden küszöb egy szabadon elkölthető képességpontot ad, a
  // következő küszöb fokozatosan nő (lásd xpForLevel).
  xpBase: 70,
  xpGrowth: 1.32,
  // Lovarda: vendéglovagoltatás — kis fáradtság, rendszeres kisebb bevétel.
  lovardaFatigue: 6,
  lovardaBaseIncome: 42, // $ / ló / hét alap
  lovardaTemperamentIncome: 0.85, // × a fegyelem és bátorság átlaga
  lovardaStaffXp: 12,
  // Lóeladás: azonnali eladás ~50%, újsághirdetésre 65–85%-os ajánlatok
  // érkeznek 0–4 héten belül.
  instantSellRate: 0.5,
  offerRateMin: 0.65,
  offerRateMax: 0.85,
  offerDelayMaxWeeks: 4,
  offersPerListing: 3,
  // Saját álláshirdetés az újságban.
  jobAdCost: 120,
  jobApplicantChancePerWeek: 0.55,
  // Sikeres vemhesség után a felügyelő alkalmazott felszabadul-e.
  breedingStaffReleasedAfterPregnancy: true,
  // Tenyésztési kísérlet csak felügyelővel (alkalmazott vagy a játékos) indulhat.
  breedingStaffRequired: true,
};

// ── Véletlenszám-generátor (állapota a mentésben tárolódik) ─────────────────
let rngState = 987654321;
export function setRngSeed(seed: number) { rngState = (seed | 0) || 1; }
export function getRngState() { return rngState; }
function rand01(): number {
  rngState = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rand = (min: number, max: number) => min + rand01() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand01() * arr.length)] as T;
const shuffle = <T,>(arr: readonly T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand01() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
};
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
let uidCounter = 0;
export const uid = () =>
  `id-${Date.now().toString(36)}-${(uidCounter++).toString(36)}-${Math.floor(rand01() * 1e9).toString(36)}`;

// ── Képességek ───────────────────────────────────────────────────────────────
export const ABILITIES = [
  { key: "speed", label: "Sebesség" },
  { key: "acceleration", label: "Gyorsulás" },
  { key: "stamina", label: "Állóképesség" },
  { key: "strength", label: "Erő" },
  { key: "agility", label: "Ügyesség" },
  { key: "discipline", label: "Fegyelem" },
  { key: "courage", label: "Bátorság" },
] as const;
export type AbilityKey = (typeof ABILITIES)[number]["key"];
export const ABILITY_KEYS = ABILITIES.map((a) => a.key) as AbilityKey[];
export const abilityLabel = (k: AbilityKey) => ABILITIES.find((a) => a.key === k)?.label ?? k;

export const STAFF_SKILLS = [
  { key: "riding", label: "Lovastudás" },
  { key: "reflex", label: "Reflex" },
  { key: "precision", label: "Precizitás" },
  { key: "balance", label: "Egyensúly" },
  { key: "tactics", label: "Taktika" },
  { key: "teaching", label: "Oktatókészség" },
  { key: "handling", label: "Állatkezelés" },
  { key: "knowledge", label: "Lóismeret" },
] as const;
export type StaffSkill = (typeof STAFF_SKILLS)[number]["key"];
export const SKILL_KEYS = STAFF_SKILLS.map((s) => s.key) as StaffSkill[];
export const skillLabel = (k: StaffSkill) => STAFF_SKILLS.find((s) => s.key === k)?.label ?? k;
/** A versenyeken számító öt lovasképesség, a súlyvektorok sorrendjében. */
export const RIDER_SKILLS: StaffSkill[] = ["riding", "reflex", "precision", "balance", "tactics"];

// ── Körkarám-edzésprogramok: két teljesen különböző kategória ───────────────
// A. Képességedzés: a hét alapképesség egyike, célzottan.
// B. Szakági edzés: egy konkrét lovassport/versenyszám gyakorlása.
// Minden körkarám önálló, megmaradó programmal rendelkezik; az oda beosztott
// összes ló ugyanazt a programot végzi. (A régi páros programkulcsok csak a
// mentésmigrációhoz maradnak meg, elsődleges képességükre fordítva.)
export type TrainingMode = "ability" | "discipline";
const LEGACY_PROGRAM_PRIMARY: Record<string, AbilityKey> = {
  sprint: "acceleration", run: "speed", endurance: "stamina",
  obstacle: "strength", slalom: "agility", obedience: "discipline",
  habituation: "courage",
};

// ── Versenyszakágak és események ─────────────────────────────────────────────
// Szakági képzettséget (lónak és lovasnak is) kizárólag a 18 hivatalos,
// edzhető versenyszám kap: Galopp, Quarter, Ügető, Akadályverseny,
// Quarter Horse, Díjugratás, Díjlovaglás, Lovastusa, Távlovaglás,
// Fogathajtás, Hordókerülés, Pole bending, Reining, Cutting,
// Working cow horse, Lasszózás, Team roping és Trail.
// A Ranch versatility rendes hivatalos verseny, de nincs saját szakági
// képzettsége: a Reining, a Cutting, a Working cow horse és a Trail
// képzettségének átlaga számít benne (lónak és lovasnak is).
// Minden más lovas dolog kizárólag véletlenszerű eseményként jelenik meg:
// - lovasíjászat, lovastorna, trükklovaglás, pólótorna és súlyhúzó verseny:
//   csak lovat keresnek, az eredmény a ló képességeitől függ (a mi
//   embereink nem űzik ezeket a sportokat);
// - vándorcirkusz, westernfilm-forgatás, Wild West Show, városi felvonulás
//   és marhaterelés: semmilyen képesség nem számít, csak hogy a ló egy
//   lovassal együtt megjelenik;
// - rendőrségi alkalmassági vizsga: siker esetén nem pénzdíj jár, hanem
//   vételi ajánlat a piaci érték másfélszereséért.
// horseWeights sorrendje: sebesség, gyorsulás, állóképesség, erő, ügyesség,
// fegyelem, bátorság. riderWeights: lovastudás, reflex, precizitás,
// egyensúly, taktika. Hivatalos versenyen mindkét vektor összege 100.
export type DisciplineCategory = "regular" | "periodic" | "event";
export type DisciplineKind = "official" | "composite" | "event-horse" | "event-appearance" | "event-police";
export interface DisciplineDef {
  key: string; label: string; category: DisciplineCategory; kind: DisciplineKind;
  horseWeights: number[]; riderWeights: number[];
  fatigue: number; distance: string; icon: string; desc: string;
  /** [ló, lovas, kiképzettség, véletlen] arányok; alap: 40/35/20/5. */
  mix: [number, number, number, number];
  minRepLevel: number;
  related: string[];
  /** Ranch versatility: ezeknek a szakágaknak az átlaga számít. */
  compositeOf?: string[];
  /** Eseménynél: a ló súlyozott képességpontszáma ehhez mérve dönt. */
  eventThreshold?: number;
  /** Eseménynél: sikeres teljesítés pénzdíja (rendőrséginél 0). */
  eventReward?: number;
  eventReputation?: number;
}
const D = (
  key: string, label: string, category: DisciplineCategory,
  horseWeights: number[], riderWeights: number[],
  fatigue: number, distance: string, icon: string, desc: string,
  related: string[] = [], minRepLevel = 1,
  mix: [number, number, number, number] = [0.4, 0.35, 0.2, 0.05],
  extra: Partial<DisciplineDef> = {},
): DisciplineDef => ({
  key, label, category, kind: category === "event" ? "event-horse" : "official",
  horseWeights, riderWeights, fatigue, distance, icon, desc, related, minRepLevel, mix, ...extra,
});

export const DISCIPLINES: DisciplineDef[] = [
  // Rendszeresen elérhető hivatalos versenyszámok (szakági edzés is van)
  D("galopp", "Galopp", "regular", [40, 15, 30, 5, 0, 5, 5], [25, 15, 5, 20, 35], 30, "1600 m", "♞",
    "Hosszú vágta a megyei pályán. Aki túl korán hajrázik, a célegyenesben elfogy.", ["sprint", "steeple"]),
  D("sprint", "Quarter", "regular", [35, 40, 5, 15, 5, 0, 0], [25, 35, 10, 20, 10], 22, "400 m", "⚡",
    "Negyed mérföld, egyetlen robbanás. A rajt dönti el szinte az egészet.", ["galopp", "quarterhorse"], 1, [0.48, 0.3, 0.17, 0.05]),
  D("barrel", "Hordókerülés", "regular", [20, 30, 5, 10, 25, 10, 0], [20, 30, 15, 30, 5], 24, "3 hordó", "◎",
    "Három hordó, szűk ívek, porfelhő. A rodeók közönségkedvence.", ["pole"]),
  D("pole", "Pole bending", "regular", [15, 20, 5, 5, 35, 20, 0], [20, 30, 20, 25, 5], 24, "6 rúd", "≋",
    "Szlalom hat rúd között, oda-vissza. Egy érintés is időbe kerül.", ["barrel"]),
  D("jumping", "Díjugratás", "regular", [5, 5, 5, 30, 25, 15, 15], [20, 15, 30, 30, 5], 28, "12 akadály", "⌒",
    "Tizenkét akadály, hibátlan pálya a cél. A bátorság legalább annyit számít, mint az erő.", ["eventing"]),
  D("reining", "Reining", "regular", [0, 10, 5, 15, 30, 35, 5], [30, 15, 35, 15, 5], 22, "mintafeladat", "↻",
    "Csúszó megállások, pörgések, hátralépések — a western díjlovaglás.", ["dressage", "cowhorse"]),
  // Időszakos hivatalos versenyszámok (szakági edzés is van)
  D("trot", "Ügető", "periodic", [30, 10, 25, 10, 5, 20, 0], [25, 15, 15, 15, 30], 30, "2000 m", "♟",
    "Ügetésben, sulkyval. Aki vágtába vált, kiesik — fegyelem kérdése.", ["galopp"]),
  D("steeple", "Akadályverseny", "periodic", [20, 5, 25, 20, 10, 5, 15], [25, 20, 10, 25, 20], 42, "3200 m, sövények", "♝",
    "Vágta sövényakadályokkal. Gyorsaság és merészség egyszerre kell.", ["galopp", "jumping"], 2),
  D("quarterhorse", "Quarter Horse", "periodic", [15, 20, 5, 15, 25, 15, 5], [30, 20, 25, 15, 10], 24, "fajtaverseny", "♙",
    "Quarter Horse fajtaverseny: nyugodt, engedelmes western mozgás és hibátlan bemutatás a bírák előtt.", ["sprint", "reining", "trail"]),
  D("dressage", "Díjlovaglás", "periodic", [0, 0, 5, 15, 35, 40, 5], [35, 5, 40, 15, 5], 20, "négyszög", "✿",
    "Csendes precizitás a négyszögben. Minden átmenet számít.", ["reining"]),
  D("eventing", "Lovastusa", "periodic", [15, 5, 20, 20, 15, 10, 15], [25, 15, 20, 25, 15], 45, "3 részfeladat", "♜",
    "Díjlovaglás, terep és ugrás egy hétvégén. A legsokoldalúbb lovak versenye.", ["jumping", "dressage"], 2),
  D("endurance", "Távlovaglás", "periodic", [10, 0, 55, 5, 5, 15, 10], [25, 5, 10, 10, 50], 62, "80 km", "➶",
    "Hajnalban indulnak, alkonyatkor érnek célba. A tempóbeosztás a lovas művészete.", ["galopp"], 2),
  D("driving", "Fogathajtás", "periodic", [5, 5, 15, 30, 15, 25, 5], [30, 15, 30, 5, 20], 30, "akadálypálya", "⊚",
    "Egyesfogat az akadálypályán. A hajtó keze és a ló ereje összjátéka.", ["trail"]),
  D("cutting", "Cutting", "periodic", [5, 30, 5, 10, 30, 5, 15], [20, 35, 5, 15, 25], 28, "marhacsorda", "♉",
    "Egy marhát kell kiválasztani és elválasztani a csordától. A ló ösztöne dönt.", ["cowhorse", "lasso"]),
  D("cowhorse", "Working cow horse", "periodic", [10, 25, 10, 10, 25, 10, 10], [25, 30, 15, 15, 15], 32, "marhával", "♈",
    "Reining-mintafeladat és marhamunka egyben, a ranchlovak vizsgája.", ["cutting", "reining"], 2),
  D("lasso", "Lasszózás", "periodic", [15, 25, 5, 15, 15, 20, 5], [20, 30, 25, 10, 15], 26, "borjú", "◉",
    "Borjúfogás lasszóval, időre. A ló megállása fél siker.", ["teamroping", "cutting"]),
  D("teamroping", "Team roping", "periodic", [15, 25, 5, 15, 20, 15, 5], [20, 30, 25, 10, 15], 26, "páros", "⚭",
    "Két lovas, egy marha, két lasszó. Az összhang mindent eldönt.", ["lasso"]),
  D("trail", "Trail", "periodic", [0, 0, 10, 10, 25, 30, 25], [30, 10, 30, 15, 15], 20, "akadályösvény", "⌘",
    "Kapuk, hidak, vízátkelés — nyugodt, megbízható lovaknak való pálya.", ["quarterhorse", "driving"]),
  // Ranch versatility: rendes verseny, de saját szakági képzettség nélkül —
  // a Reining, a Cutting, a Working cow horse és a Trail átlaga számít.
  D("versatility", "Ranch versatility", "periodic", [10, 15, 10, 15, 20, 20, 10], [30, 15, 25, 15, 15], 34, "5 részfeladat", "★",
    "Öt részfeladat a ranchmunka minden oldaláról. Saját szakági képzettsége nincs: a Reining, a Cutting, a Working cow horse és a Trail jártasságának átlaga számít, lónak és lovasnak is.",
    [], 2, [0.4, 0.35, 0.2, 0.05],
    { kind: "composite", compositeOf: ["reining", "cutting", "cowhorse", "trail"] }),
  // Csak eseményként: a ló képességei döntenek, csak lovat keresnek
  D("archery", "Lovasíjászat", "event", [20, 15, 10, 5, 20, 20, 10], [0, 0, 0, 0, 0], 28, "íjászpálya", "➳",
    "A lovasíjász csapat lovat keres a bemutatójához — a saját embereink nem űzik ezt a sportot, az íjászt ők hozzák. A ló gyorsasága, ügyessége és fegyelme dönt.",
    [], 2, [1, 0, 0, 0], { eventThreshold: 42, eventReward: 650, eventReputation: 4 }),
  D("vaulting", "Lovastorna", "event", [0, 5, 15, 20, 30, 20, 10], [0, 0, 0, 0, 0], 30, "kör", "❀",
    "A lovastornászok nyugodt, egyenletes mozgású lovat keresnek — a tornászokat ők hozzák, a mi embereink nem űzik ezt a sportot. A ló ügyessége, ereje és fegyelme dönt.",
    [], 1, [1, 0, 0, 0], { eventThreshold: 40, eventReward: 550, eventReputation: 3 }),
  D("trick", "Trükklovaglás", "event", [10, 20, 5, 15, 30, 5, 15], [0, 0, 0, 0, 0], 30, "bemutató", "✧",
    "A trükklovasok látványos, fordulékony lovat keresnek a mutatványaikhoz — a mi embereink nem űzik ezt a sportot. A ló ügyessége és gyorsulása dönt.",
    [], 1, [1, 0, 0, 0], { eventThreshold: 42, eventReward: 700, eventReputation: 4 }),
  D("polo", "Pólótorna", "event", [25, 25, 15, 5, 20, 5, 5], [0, 0, 0, 0, 0], 38, "mérkőzés", "⚒",
    "A vendég pólócsapat lovat bérelne a mérkőzésre — a játékosokat ők hozzák, a mi embereink nem űzik ezt a sportot. A ló sebessége, gyorsulása és fordulékonysága dönt.",
    [], 3, [1, 0, 0, 0], { eventThreshold: 48, eventReward: 1100, eventReputation: 5 }),
  D("pulling", "Súlyhúzó verseny", "event", [0, 5, 20, 55, 0, 10, 10], [0, 0, 0, 0, 0], 36, "szán", "⚓",
    "A vásártéri súlyhúzáshoz erős lovat keresnek, a hajtót ők adják. Nyers erő és kitartás dönt, szakági képzettség nem számít.",
    [], 1, [1, 0, 0, 0], { eventThreshold: 44, eventReward: 800, eventReputation: 3 }),
  // Csak eseményként: semmilyen képesség nem számít, csak a megjelenés
  D("circus", "Vándorcirkusz", "event", [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0], 18, "porond", "✪",
    "A vándorcirkusz porondjára hívják a farmot: elég, ha a ló egy lovassal együtt megjelenik, képesség nem számít.",
    [], 1, [0, 0, 0, 0], { kind: "event-appearance", eventReward: 450, eventReputation: 4 }),
  D("film", "Westernfilm-forgatás", "event", [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0], 16, "forgatási nap", "▣",
    "Filmstáb érkezett a megyébe, és lovat lovassal keresnek egy jelenethez. A megjelenésért fizetnek, képesség nem számít.",
    [], 1, [0, 0, 0, 0], { kind: "event-appearance", eventReward: 950, eventReputation: 3 }),
  D("wildwest", "Wild West Show", "event", [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0], 20, "bemutató", "✦",
    "A legendás vándorshow bemutatójára hívják a farmot: elég, ha a ló egy lovassal együtt megjelenik, képesség nem számít.",
    [], 2, [0, 0, 0, 0], { kind: "event-appearance", eventReward: 750, eventReputation: 5 }),
  D("parade", "Városi felvonulás", "event", [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0], 12, "főutca", "⚑",
    "A város ünnepi felvonulására hívják a farmot: zászlók, zenekar, tömeg. Elég megjelenni lóval és lovassal, képesség nem számít.",
    [], 1, [0, 0, 0, 0], { kind: "event-appearance", eventReward: 250, eventReputation: 5 }),
  D("cattledrive", "Marhaterelés", "event", [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0], 30, "egész nap", "♆",
    "A szomszéd birtokról marhát kell áthajtani a legelőre, jó fizetségért. Elég, ha a ló egy lovassal együtt megjelenik, képesség nem számít.",
    [], 1, [0, 0, 0, 0], { kind: "event-appearance", eventReward: 780, eventReputation: 2 }),
  // Csak eseményként: siker esetén vételi ajánlat a piaci érték 1,5×-éért
  D("police", "Rendőrségi alkalmassági vizsga", "event", [10, 10, 15, 15, 15, 20, 15], [0, 0, 0, 0, 0], 24, "vizsgapálya", "✚",
    "A seriff hivatala szolgálati lovakat válogat: bátorság és fegyelem a mérce. Pénzdíj nincs — aki átmegy a vizsgán, arra vételi ajánlatot tesznek a piaci érték másfélszereséért.",
    [], 2, [1, 0, 0, 0], { kind: "event-police", eventThreshold: 46, eventReward: 0, eventReputation: 0 }),
];
export type DisciplineKey = string;
export const disciplineDef = (k: string): DisciplineDef =>
  DISCIPLINES.find((d) => d.key === k) ?? (DISCIPLINES[0] as DisciplineDef);
export const disciplineLabel = (k: string) => disciplineDef(k).label;
/** A 18 edzhető szakág: csak ezek kapnak szakági képzettséget. */
export const TRAINABLE_DISCIPLINES = DISCIPLINES.filter((d) => d.kind === "official");
export const TRAINABLE_DISCIPLINE_KEYS = TRAINABLE_DISCIPLINES.map((d) => d.key);
/** Hivatalos versenyszámok: a 18 edzhető + a Ranch versatility. */
export const OFFICIAL_DISCIPLINES = DISCIPLINES.filter((d) => d.kind === "official" || d.kind === "composite");
export const OFFICIAL_DISCIPLINE_KEYS = OFFICIAL_DISCIPLINES.map((d) => d.key);
/** Csak eseményként megjelenő lovas dolgok (nincs szakági képzettségük). */
export const EVENT_DISCIPLINES = DISCIPLINES.filter((d) => d.category === "event");
export const EVENT_DISCIPLINE_KEYS = EVENT_DISCIPLINES.map((d) => d.key);
export const isTrainableDiscipline = (key: string) => TRAINABLE_DISCIPLINE_KEYS.includes(key);
export const isOfficialDiscipline = (key: string) => OFFICIAL_DISCIPLINE_KEYS.includes(key);
export const isEventDiscipline = (key: string) => EVENT_DISCIPLINE_KEYS.includes(key);
/** Kompatibilitás: a szakági képzettség kulcsai a 18 edzhető szakág. */
export const DISCIPLINE_KEYS = TRAINABLE_DISCIPLINE_KEYS;
/** Hatékony szakági tapasztalat: Ranch versatility esetén a négy
 *  összetevő szakág átlaga, eseményszakágnál nulla. */
export function effectiveDisciplineXp(
  xp: Record<string, number> | undefined, discipline: string,
): number {
  const def = disciplineDef(discipline);
  if (def.kind === "composite" && def.compositeOf) {
    return def.compositeOf.reduce((sum, key) => sum + (xp?.[key] ?? 0), 0) / def.compositeOf.length;
  }
  if (def.kind !== "official") return 0;
  return xp?.[discipline] ?? 0;
}

export const MONTHS = [
  "Január", "Február", "Március", "Április", "Május", "Június",
  "Július", "Augusztus", "Szeptember", "Október", "November", "December",
];
export const seasonOf = (month: number): { name: string; icon: string } =>
  month === 11 || month <= 1 ? { name: "Tél", icon: "❄" }
  : month <= 4 ? { name: "Tavasz", icon: "❀" }
  : month <= 7 ? { name: "Nyár", icon: "☀" }
  : { name: "Ősz", icon: "❦" };

// ── Fajták (statisztikai hajlamok, nem merev szerepkörök) ────────────────────
// bias sorrendje megegyezik az ABILITY_KEYS sorrendjével.
export const BREEDS = [
  { key: "quarter", label: "American Quarter Horse", bias: [4, 9, 0, 6, 7, 2, 0], prestige: 1.05 },
  { key: "thoroughbred", label: "Angol telivér", bias: [10, 4, 8, 0, 0, -2, 6], prestige: 1.12 },
  { key: "arabian", label: "Arab telivér", bias: [3, 0, 10, -3, 3, 7, 2], prestige: 1.1 },
  { key: "warmblood", label: "Melegvérű sportló", bias: [0, 0, 2, 9, 7, 7, 3], prestige: 1.12 },
  { key: "paint", label: "American Paint Horse", bias: [2, 7, 0, 2, 8, 6, 0], prestige: 1.0 },
  { key: "appaloosa", label: "Appaloosa", bias: [3, 3, 7, 3, 4, 3, 3], prestige: 1.0 },
  { key: "standardbred", label: "Amerikai ügető", bias: [8, 2, 7, 0, 0, 8, 0], prestige: 1.03 },
] as const;
export type BreedKey = (typeof BREEDS)[number]["key"];
export const breedLabel = (k: string) => BREEDS.find((b) => b.key === k)?.label ?? k;

export const COATS = [
  "Sárga", "Fekete", "Palomino arany", "Szürke deres", "Pej",
  "Tarka (pinto)", "Fakó", "Vörös deres", "Sötétpej",
];
export const MARKINGS = [
  "fehér hókával", "csillaggal a homlokán", "két fehér harisnyával",
  "keskeny orrcsíkkal", "jegy nélkül", "világos sörénnyel",
  "sötét lábvégekkel", "foltos farral", "fehér orral",
];

// ── Adatmodell ───────────────────────────────────────────────────────────────
export type Sex = "kanca" | "mén" | "herélt";
export interface HorseResult { label: string; place: number; field: number; prize: number; when: string; rider?: string; feedback?: string }
export interface Horse {
  id: string; name: string; breed: BreedKey; sex: Sex;
  portrait: number; coat: string; marking: string;
  abilities: Record<AbilityKey, number>;
  potential: Record<AbilityKey, number>;
  /** A ranch által ismert potenciálsáv képességenként. Ismeretlen lónál a
   *  minimum az aktuális érték, a maximum 100; megismerési pontokkal a sáv
   *  a tényleges potenciálig szűkül, azon túl soha. */
  knownPotentialMin: Record<AbilityKey, number>;
  knownPotentialMax: Record<AbilityKey, number>;
  fatigue: number; // 0 kipihent … 100 kimerült
  disciplineXp: Record<string, number>;
  results: HorseResult[]; starts: number; wins: number; prizeMoney: number;
  trophies: string[];
  sire?: string; dam?: string;
  pregnantWeeksLeft: number | null;
  pregnantSire?: string;
  /** Kézi felülbírálás: a játékos tudatosan munkába állította pihenés helyett
   *  (egy hétre szól, utána az automatikus pihenés újra érvényesülhet). */
  autoRestOverride?: boolean;
  raisingWeeks: number;
  breedCooldownWeeks: number;
  listed: boolean;
}
export interface StaffResult { label: string; place: number; when: string }
export type PlayerGender = "nő" | "férfi";
export interface PlayerProfile {
  /** Az előre definiált főszereplő egyedi azonosítója és kampánya. */
  protagonistId: string;
  campaignId: string;
  name: string; gender: PlayerGender; avatar: number; staffId: string;
}
export interface Staff {
  id: string; name: string; portrait: number;
  /** Szakági jártasság lovasként — csak a 18 edzhető szakágban; a Ranch
   *  versatilityben a négy összetevő szakág átlaga számít. */
  disciplineXp: Record<string, number>;
  /** A játékos saját avatárja: tulajdonos, ezért nem kap fizetést és nem bocsátható el. */
  isPlayer?: boolean;
  gender?: PlayerGender;
  skills: Record<StaffSkill, number>;
  xp: number; level: number; skillPoints: number;
  results: StaffResult[]; starts: number; wins: number;
  unavailableWeeks: number;
}
export type AssignBuilding = "bigpen" | "smallpen1" | "smallpen2" | "regen" | "breeding" | "lovarda";
export interface TaskAssignment { subjectId: string; building: AssignBuilding; slot: number }
export interface Entry { competitionId: string; slot: number; horseId: string | null; staffId: string | null; feePaid: boolean }
/** A hivatalos versenyek öt presztízskategóriája (I–V). */
export type PrestigeTier = 1 | 2 | 3 | 4 | 5;
export interface Competition {
  id: string; name: string; discipline: string; tier: PrestigeTier;
  entryFee: number; prizePool: number; opponentCount: number; opponentLevel: number;
  special?: string; isNew?: boolean;
}
export interface PlannedEvent { absWeek: number; discipline: string; name: string; tier: PrestigeTier; special: string }
export interface BuyerAd {
  id: string; buyer: string; desc: string;
  ability: AbilityKey; minValue: number; premium: number; expiresAbsWeek: number;
}
export interface Letter { id: string; title: string; body: string; when: string; read: boolean }
/** A történeti rendszer állapota: fejezetek, várakozó párbeszédes jelenetek,
 *  célok és a történeti feltételekhez szükséges számlálók. A történet
 *  kizárólag két szereplő közötti párbeszédekben bontakozik ki (story.ts);
 *  levelek és naplók nincsenek. */
export interface StoryState {
  chapterIndex: number;
  startedChapterId: string | null;
  pendingScenes: string[];
  completedChapters: string[];
  finished: boolean;
  creditsSeen: boolean;
  flags: Record<string, boolean>;
  /** A küldetés felvételekor (a fejezet párbeszédei után) rögzített
   *  számlálók. Csak az ezután elért eredmény számít bele a küldetésbe. */
  baseline: Record<string, number>;
  /** Annak a fejezetnek az azonosítója, amelyhez a baseline tartozik. */
  objectiveBaselineChapterId: string | null;
  /** Állapothoz kötött cél (pl. épületszint) esetén, ha a cél a küldetés
   *  felvételekor már teljesült, a küldetés eddig a hétig látható marad,
   *  és csak a hét zárásakor zárul le — nem tűnik el a játékos szeme elől. */
  objectiveReadyAtWeek?: number | null;
  stats: StoryStats;
  choicesMade: number;
}
/** A történeti küldetésekhez szükséges számlálók. A küldetés haladása a
 *  felvételkori baseline-hoz képest mért különbség. */
export interface StoryStats {
  startsByTier: number[]; winsByTier: number[]; podiumsByTier: number[];
  trainingWeeks: number; prizeMoney: number; hires: number; horsesBought: number;
  /** Edzés lóhetekben, fajtánként és lovas szerint. */
  trainHorseWeeks: number;
  abilityTrainHorseWeeks: number;
  disciplineTrainHorseWeeks: number;
  rustyBigPenWeeks: number;
  jackTrainWeeks: number;
  employeeTrainWeeks: number;
  /** Hét, amelyen legalább két különböző ló edzett. */
  twoHorseTrainWeeks: number;
  lovardaHorseWeeks: number;
  /** Hét, amelyen ló és alkalmazott együtt volt a regenerációs istállóban. */
  regenPairWeeks: number;
  /** Nyereséges hétzárások (magasabb egyenleg, mint a hét elején). */
  profitWeeks: number;
  jackStarts: number;
  employeeStarts: number;
  /** Hét, amelyen két különböző ló fejezett be hivatalos versenyt. */
  twoHorseCompWeeks: number;
  employeeTrainJackCompWeeks: number;
  employeeTrainJackIdleWeeks: number;
  /** Hét legalább egy pihenő lóval, illetve legalább 80% átlagos erőnléttel. */
  restingWeeks: number;
  fitness80Weeks: number;
  /** Versenyszám → utolsó indulás hete (különböző versenyszámok számlálásához). */
  disciplineLastStartWeek: Record<string, number>;
  /** Lóazonosító → utolsó indulás hete (különböző induló lovakhoz). */
  horseLastStartWeek: Record<string, number>;
}
export interface LedgerEntry { label: string; amount: number; when: string }
export interface ResultEntry {
  when: string; competition: string; discipline: string;
  horseName: string; riderName: string; place: number; field: number; prize: number; feedback: string;
}
export type BuildingKey = "stable" | "bunkhouse" | "bigpen" | "smallpen1" | "smallpen2" | "regen" | "breeding" | "lovarda" | "house";
export interface PenConfig {
  mode: TrainingMode;
  /** Képességedzésnél a célzott alapképesség. */
  ability: AbilityKey;
  /** Szakági edzésnél a gyakorolt versenyszám. */
  discipline: string;
  intensity: 1 | 2 | 3;
}
export interface AutoRestSettings {
  enabled: boolean;
  /** Erőnlét (%): e szint elérésekor/alatta a ló automatikusan pihenni megy. */
  restThreshold: number;
  /** Erőnlét (%): e szint elérésekor a ló folytatja eredeti feladatát.
   *  Mindig magasabb a pihenési küszöbnél. */
  resumeThreshold: number;
}
export interface RivalRanch {
  id: string; name: string; emblem: string;
  specialization: string[]; // szakágkulcsok
  horses: Horse[]; riders: Staff[];
}
export interface FarmTrophy {
  id: string; cycle: number; // 48 hetes naptári ciklus sorszáma (nem évszám)
  title: string; discipline: string; tier: number; place: number;
  horseName: string; riderName: string; when: string;
}
export interface SaleOffer {
  id: string; buyer: string; amount: number;
  arrivesAbsWeek: number; notified: boolean; rejected: boolean;
}
export interface SaleListing {
  id: string; horseId: string; listedAbsWeek: number; offers: SaleOffer[];
}
export interface Candidate extends Staff {
  signingFee: number; weeksLeft: number;
  source: "ad" | "application"; isNew?: boolean;
}
export interface RandomEvent {
  id: string; kind: string; title: string; body: string; icon: string;
  /** Eseményszakág kulcsa (lovasíjászat, vándorcirkusz, rendőrségi vizsga…),
   *  ha az esemény a csak eseményként tartott lovas dolgok egyike. */
  discipline?: string;
  needsHorse: boolean; needsStaff: boolean;
  horseId: string | null; staffId: string | null;
  completeLabel: string; skipLabel: string;
  money: number; reputation: number; fatigueCost: number; xp: number;
  createdAbsWeek: number;
}
export interface GameState {
  version: number;
  /** A kampány és az előre definiált főszereplő (nincs karakteralkotás). */
  campaignId: string;
  player: PlayerProfile | null;
  /** Automatikus pihenés beállításai és a jelenleg pihenő lovak.
   *  A pihenő ló eredeti beosztása a horseTasks-ban megmarad, a helye
   *  fenntartva marad, amíg a játékos kézzel meg nem változtatja. */
  autoRest: AutoRestSettings;
  restingHorseIds: string[];
  /** Az utoljára elszámolt hét azonosítója: a heti elszámolás pontosan
   *  egyszer fut le, gyorsítás/szünet/betöltés sem okozhat duplázást. */
  settledWeek: number;
  rngState: number;
  money: number; reputation: number;
  month: number; week: number; absWeek: number;
  horses: Horse[]; staff: Staff[];
  buildings: Record<BuildingKey, number>;
  pens: Record<"bigpen" | "smallpen1" | "smallpen2", PenConfig>;
  horseTasks: TaskAssignment[]; staffTasks: TaskAssignment[];
  entries: Entry[];
  competitions: Competition[];
  plannedEvents: PlannedEvent[];
  marketHorses: (Horse & { price: number; weeksLeft: number })[];
  candidates: Candidate[];
  buyerAds: BuyerAd[];
  rivals: RivalRanch[];
  farmTrophies: FarmTrophy[];
  /** Hivatalos győzelmek szakáganként és presztízsszintenként, kulcs:
   *  „<szakág>:<szint>”. A rangosabb szint nevezéséhez szakáganként külön
   *  kell legalább egy győzelem az eggyel alacsonyabb szinten. */
  disciplineTierWins: Record<string, number>;
  saleListings: SaleListing[];
  jobAdActive: boolean;
  randomEvent: RandomEvent | null;
  /** Régi mentések kompatibilitása miatt marad; levelek már nincsenek. */
  letters: Letter[];
  storyIndex: number; completedQuests: string[];
  story: StoryState;
  disciplineKnowledge: Record<string, number>;
  ledger: LedgerEntry[]; resultsLog: ResultEntry[];
  news: { when: string; text: string }[];
  discount: number; speed: number;
  bestPrize: number; totalWins: number; totalStarts: number; totalEntries: number;
  podiums: number; tier3Wins: number;
}

// ── Épületek ─────────────────────────────────────────────────────────────────
export const BUILDINGS: Record<BuildingKey, { label: string; desc: string; maxLevel: number; baseCost: number }> = {
  stable: { label: "Főistálló", desc: "Lóférőhelyek bővítése (legfeljebb 20 ló).", maxLevel: 6, baseCost: 2600 },
  bunkhouse: { label: "Cowboybarakk", desc: "Előbb meg kell építeni; utána személyzeti férőhelyek (legfeljebb 10 alkalmazott). A tulajdonos nem foglal helyet.", maxLevel: 6, baseCost: 2000 },
  bigpen: { label: "Nagy körkarám", desc: "Szintenként 1 alkalmazotti és 2 lóhely (legfeljebb 5 ember, 10 ló); szintenként +8% edzésfejlődés.", maxLevel: 5, baseCost: 1800 },
  smallpen1: { label: "Kis körkarám I.", desc: "Megépítés után szintenként 1 alkalmazotti és 2 lóhely (legfeljebb 3 ember, 6 ló), saját edzésprogrammal.", maxLevel: 3, baseCost: 3200 },
  smallpen2: { label: "Kis körkarám II.", desc: "Megépítés után szintenként 1 alkalmazotti és 2 lóhely (legfeljebb 3 ember, 6 ló), saját edzésprogrammal.", maxLevel: 3, baseCost: 4200 },
  regen: { label: "Regenerációs istálló", desc: "Előbb meg kell építeni; öt szinten 1 ember + 2 ló, 2 + 3, 2 + 4, 3 + 5, majd 3 + 6 fér el benne. Ember nélkül is használható, de egy felügyelő legfeljebb két ló regenerációját gyorsítja az állatkezelésével.", maxLevel: 5, baseCost: 2600 },
  breeding: { label: "Tenyészistálló", desc: "Előbb meg kell építeni; összesen három szintje van: szintenként egy munkás és egy tenyészpár (kanca + mén) fér el benne. Lovat csak munkással ellátott párhelyre lehet beosztani.", maxLevel: 3, baseCost: 3200 },
  lovarda: { label: "Lovarda", desc: "Vendégek lovagoltatása rendszeres bevételért. Megépítés után szintenként 1 alkalmazotti és 2 lóhely (legfeljebb 3 ember, 6 ló).", maxLevel: 3, baseCost: 3000 },
  house: { label: "Tulajdonosi ház", desc: "A farm központja és épületáttekintője; szintenként 6% kedvezmény minden építkezésre és fejlesztésre.", maxLevel: 5, baseCost: 1600 },
};
/** A 0. szint a még meg nem épített állapot (ahol értelmezhető). */
export const stableCapacity = (lvl: number) => [0, 4, 7, 10, 13, 16, 20][lvl] ?? 20;
export const bunkCapacity = (lvl: number) => [0, 2, 3, 5, 7, 8, 10][lvl] ?? 10;
/** Regenerációs istálló, öt szint a felhasználó képe szerint:
 *  1.: 1 ember + 2 ló, 2.: 2 ember + 3 ló (2+1 és 1+1 csoport),
 *  3.: 2 ember + 4 ló (két teljes csoport), 4.: 3 ember + 5 ló
 *  (2+1, 2+1, 1+1), 5.: 3 ember + 6 ló (három teljes csoport).
 *  Egy emberhez legfeljebb két ló tartozik; a ló felügyelő nélkül is
 *  beosztható, csak lassabban regenerálódik. */
export const regenCapacity = (lvl: number) => [0, 2, 3, 4, 5, 6][lvl] ?? 6;
export const regenSupervisorSlots = (lvl: number) =>
  [0, 1, 2, 2, 3, 3][lvl] ?? 3;
/** Tenyészistálló: összesen három szint, szintenként egy munkás és egy
 *  tenyészpár (kanca + mén) csoportonként. */
export const breedingPairs = (lvl: number) => clamp(lvl, 0, 3);
export const regenFatigueFor = (state: GameState, staff: Staff | null) =>
  Math.round(CONFIG.regenBaseFatigue - Math.max(0, state.buildings.regen - 1) * 3 - (staff ? staff.skills.handling * 1.4 : 0));
export const breedingFeeFor = (state: GameState) =>
  Math.round(CONFIG.breedingFee * (1 - Math.max(0, state.buildings.breeding - 1) * 0.1));
export const upgradeCost = (state: GameState, key: BuildingKey) => {
  const lvl = state.buildings[key];
  // 0. szintről a megépítés ára az alapár; 1. szintről felfelé szintenként
  // drágul (az 1→2. szint ára az alapár 1,75-szöröse).
  const base = BUILDINGS[key].baseCost * Math.pow(1.75, lvl);
  const houseDiscount = key === "house" ? 0 : Math.max(0, state.buildings.house - 1) * 0.06;
  return Math.round(base * (1 - houseDiscount) * (1 - state.discount));
};
export function buildingSlots(state: GameState, building: AssignBuilding): { horseSlots: number; staffSlots: number; built: boolean } {
  const lvl = state.buildings[building];
  switch (building) {
    // Körkarámok és lovarda: minden alkalmazotti helyhez pontosan két
    // meghatározott lóhely tartozik (a csoport sorszáma: floor(slot/2)).
    case "bigpen": return { horseSlots: lvl * 2, staffSlots: lvl, built: lvl >= 1 };
    case "smallpen1":
    case "smallpen2":
    case "lovarda": return { horseSlots: lvl * 2, staffSlots: lvl, built: lvl >= 1 };
    // Regeneráció: a lóhelyek kettes csoportokban tartoznak egy-egy
    // felügyelőhöz (legfeljebb 2 ló/ember), de felügyelő nélkül is
    // használhatók. Tenyésztés: minden párhoz (kanca + mén) saját
    // felügyelő tartozik.
    case "regen": return { horseSlots: regenCapacity(lvl), staffSlots: regenSupervisorSlots(lvl), built: lvl >= 1 };
    case "breeding": return { horseSlots: breedingPairs(lvl) * 2, staffSlots: breedingPairs(lvl), built: lvl >= 1 };
  }
}
/** Csoportos beosztású épület-e (ember + hozzá tartozó két lóhely)? */
export const isGroupedBuilding = (building: AssignBuilding) =>
  building === "bigpen" || building === "smallpen1" || building === "smallpen2" || building === "lovarda";
export const ASSIGN_BUILDING_LABELS: Record<AssignBuilding, string> = {
  bigpen: "Nagy körkarám", smallpen1: "Kis körkarám I.", smallpen2: "Kis körkarám II.",
  regen: "Regenerációs istálló", breeding: "Tenyészistálló", lovarda: "Lovarda",
};
/** Alkalmazotti férőhely: a tulajdonos nem foglal helyet a barakkban. */
export const employeeCount = (state: GameState) => state.staff.filter((p) => !p.isPlayer).length;
export const hasBunkRoom = (state: GameState) =>
  state.buildings.bunkhouse >= 1 && employeeCount(state) < bunkCapacity(state.buildings.bunkhouse);

// ── Hírnév ───────────────────────────────────────────────────────────────────
// A presztízsszintek hírnévküszöbei szándékosan magasak: megyei 25, állami
// 80, regionális 150, országos 400 pont. A hírnév önmagában azonban nem
// elég: minden szakágban külön kell legalább egy győzelem az eggyel
// alacsonyabb szinten is (lásd disciplineTierWins és
// competitionWinRequirementMet). A farm 12 pontról indul, egy helyi
// győzelem 4, dobogó 2–3 pontot ad, rangosabb szinten a pontok a
// presztízsszinttel szorzódnak.
export const REPUTATION_LEVELS = [
  { level: 1, label: "Ismeretlen farm", threshold: 0 },
  { level: 2, label: "Helyben ismert farm", threshold: 25 },
  { level: 3, label: "Elismert farm", threshold: 80 },
  { level: 4, label: "Országosan ismert farm", threshold: 150 },
  { level: 5, label: "Legendás farm", threshold: 400 },
];
/** Hivatalos versenyen helyezésért járó alaphírnév; a presztízsszint szorozza. */
export const REPUTATION_GAIN_BY_PLACE = [4, 3, 2, 1];
export const reputationGainForPlace = (place: number, tier: number): number =>
  (REPUTATION_GAIN_BY_PLACE[place - 1] ?? 0) * tier;
export const reputationLevel = (rep: number) =>
  [...REPUTATION_LEVELS].reverse().find((l) => rep >= l.threshold) ?? (REPUTATION_LEVELS[0] as (typeof REPUTATION_LEVELS)[number]);
export const nextReputationLevel = (rep: number) =>
  REPUTATION_LEVELS.find((l) => rep < l.threshold) ?? null;

// ── Hivatalos versenyek öt presztízsszintje ──────────────────────────────────
// I. Helyi (Local), II. Megyei (County), III. Állami (State),
// IV. Regionális bajnokság (Regional — több szomszédos állam közös versenye),
// V. Országos bajnokság (National). A presztízs befolyásolja az elérhetőséget
// (szükséges farmhírnév), a riválisok lovainak erősségét, a megszerezhető
// hírnevet és a trófea típusát. Magasabb hírnévszinten az alacsonyabb
// kategóriák is elérhetők maradnak.
export const PRESTIGE_LEVELS: {
  tier: PrestigeTier; roman: string; label: string; english: string;
  trophyLabel: string; trophyDesc: string;
}[] = [
  { tier: 1, roman: "I", label: "Helyi verseny", english: "Local",
    trophyLabel: "Kék díjszalag", trophyDesc: "Kék díjszalag, rozettával" },
  { tier: 2, roman: "II", label: "Megyei verseny", english: "County",
    trophyLabel: "Bronz lófejes plakett", trophyDesc: "Bronz lófejes emlékplakett fa alapon" },
  { tier: 3, roman: "III", label: "Állami verseny", english: "State",
    trophyLabel: "Bronzserleg", trophyDesc: "Bronzserleg" },
  { tier: 4, roman: "IV", label: "Regionális bajnokság", english: "Regional",
    trophyLabel: "Díszes ezüstserleg", trophyDesc: "Díszes ezüstserleg" },
  { tier: 5, roman: "V", label: "Országos bajnokság", english: "National",
    trophyLabel: "Arany lószobor", trophyDesc: "Arany lószobor márványtalapzaton" },
];
export const prestigeDef = (tier: number) =>
  PRESTIGE_LEVELS.find((p) => p.tier === tier) ?? (PRESTIGE_LEVELS[0] as (typeof PRESTIGE_LEVELS)[number]);
export const prestigeLabel = (tier: number) => {
  const def = prestigeDef(tier);
  return `${def.roman}. ${def.label} (${def.english})`;
};

// ── Versenyek elérhetősége: hírnév ÉS szakágankénti győzelem ────────────────
// A rangosabb versenyekhez két feltétel kell egyszerre:
//  1. elég hírnév (megyei 25, állami 80, regionális 150, országos 400 pont;
//     egyes szakágaknak saját minimum hírnévszintjük is van), ÉS
//  2. legalább egy győzelem az eggyel alacsonyabb kategóriában, minden
//     versenyszámban külön számolva: megyei galopp csak megnyert helyi
//     galopp után nevezhető, állami galopphoz megyei galoppgyőzelem kell,
//     és így tovább. Másik szakág győzelme nem nyitja meg a szintet.
// Hetente kevés verseny van, számuk és rangjuk a hírnévvel nő, az
// alacsonyabb kategóriák megmaradnak.
export const maxCompetitionTierForReputation = (rep: number): PrestigeTier =>
  Math.min(5, reputationLevel(rep).level) as PrestigeTier;

/** A győzelmi nyilvántartás kulcsa egy szakág–szint párhoz. */
export const disciplineTierWinKey = (discipline: string, tier: number): string =>
  `${discipline}:${tier}`;
/** Hány hivatalos győzelme van a farmnak az adott szakágban és szinten. */
export function disciplineTierWinCount(state: GameState, discipline: string, tier: number): number {
  return state.disciplineTierWins?.[disciplineTierWinKey(discipline, tier)] ?? 0;
}
/** Van-e győzelem az adott szakágban legalább a megadott szinten. Régi
 *  mentésben előfordulhat, hogy valaki a győzelmi feltétel bevezetése
 *  előtt rangosabb szinten nyert anélkül, hogy az alacsonyabb szinten
 *  győzött volna — az ilyen győzelem az alacsonyabb szintek feltételét
 *  is teljesíti, nem kell visszafelé pótolni. */
export function hasDisciplineWinAtOrAboveTier(
  state: GameState, discipline: string, tier: number,
): boolean {
  for (let t = Math.max(1, tier); t <= 5; t++) {
    if (disciplineTierWinCount(state, discipline, t) > 0) return true;
  }
  return false;
}
/** Teljesül-e a győzelmi feltétel az adott szintű versenyhez a szakágban:
 *  helyi versenyhez nem kell győzelem, rangosabbhoz legalább egy győzelem
 *  az eggyel alacsonyabb kategóriában, ugyanabban a versenyszámban. */
export function competitionWinRequirementMet(
  state: GameState, tier: number, discipline: string,
): boolean {
  return tier <= 1 || hasDisciplineWinAtOrAboveTier(state, discipline, tier - 1);
}
/** A győzelmek alapján elérhető legmagasabb szint egy szakágban (hírnév
 *  nélkül számolva): győzelem nélkül helyi, helyi győzelemmel megyei stb. */
export function highestTierUnlockedByWins(state: GameState, discipline: string): PrestigeTier {
  for (let tier = 5; tier >= 2; tier--) {
    if (competitionWinRequirementMet(state, tier, discipline)) return tier as PrestigeTier;
  }
  return 1;
}

// ── Történeti zárolások ──────────────────────────────────────────────────────
// Bizonyos fejlesztések és lehetőségek a történet előrehaladásához kötöttek,
// hogy a küldetések akkor se váljanak megoldhatatlanná, ha a játékos előbb
// versenyezne vagy építkezne, és csak később haladna a történetben. Egy
// lehetőség akkor nyílik meg, amikor a hozzá tartozó fejezet küldetését a
// játékos ténylegesen felvette (a párbeszéd lezárult), vagy már túl van rajta.
export function storyObjectiveActive(state: GameState, chapterNumber: number): boolean {
  const story = state.story;
  if (!story || story.finished) return true;
  if (story.chapterIndex > chapterNumber) return true;
  if (story.chapterIndex < chapterNumber) return false;
  const chapter = STORY_CHAPTERS[story.chapterIndex];
  return Boolean(chapter && story.objectiveBaselineChapterId === chapter.id);
}
/** A történet alapján jelenleg elérhető legmagasabb versenyszint (0 = még
 *  egy sem). A történet csak azt szabályozza, mikortól lehet egyáltalán
 *  hivatalos versenyre nevezni: az 5. fejezettől a presztízsszinteket a
 *  farm hírneve és a szakágankénti győzelmi feltétel szabályozza, külön
 *  történeti plafon nincs. */
export function storyCompetitionTierCap(state: GameState): number {
  return storyObjectiveActive(state, 5) ? 5 : 0;
}
/** Épület megépítésének történeti zárolása (csak az első szintre vonatkozik;
 *  a már megépített épület fejlesztése és használata nem zárolt). */
const BUILDING_STORY_LOCKS: Partial<Record<BuildingKey, number>> = {
  bunkhouse: 10, lovarda: 13, breeding: 14,
  smallpen1: 15, smallpen2: 15, regen: 23,
};
export type StoryLockKind =
  | "buyHorse" | "sellHorse" | "hire" | "jobAd" | "competition"
  | { building: BuildingKey };
/** Zárolási üzenet, vagy null, ha a lehetőség a történet szerint elérhető. */
export function storyLockMessage(state: GameState, kind: StoryLockKind): string | null {
  const locked = (chapter: number, what: string) =>
    storyObjectiveActive(state, chapter)
      ? null
      : `${what} a történet ${chapter}. fejezetétől érhető el — előbb haladj a küldetésekkel.`;
  if (typeof kind === "object") {
    const chapter = BUILDING_STORY_LOCKS[kind.building];
    if (chapter === undefined || state.buildings[kind.building] >= 1) return null;
    return locked(chapter, `A(z) ${BUILDINGS[kind.building].label} megépítése`);
  }
  switch (kind) {
    case "buyHorse": return locked(9, "Ló vásárlása az újságból");
    case "sellHorse": return locked(9, "Ló eladása");
    case "hire": return locked(11, "Alkalmazott felvétele");
    case "jobAd": return locked(11, "Álláshirdetés feladása");
    case "competition": return locked(5, "Hivatalos versenynevezés");
  }
}
/**
 * Az adott héten járó versenyhelyek presztízsszintjei, hírnévszint szerint.
 * A kínálat a hírnévvel csak bővül, soha nem cserélődik le: minden szint
 * egy új, rangosabb versenyhelyet ad hozzá, az alacsonyabb kategóriák
 * darabszáma változatlan marad (a két helyi verseny legendás farmként is
 * megmarad). Egy rangosabb hely csak olyan szakágban jelenhet meg tényleges
 * versenyként, ahol a győzelmi feltétel is teljesül; ha ilyen szakág még
 * nincs, a helyet az eggyel alacsonyabb szintű, még meg nem nyert szakágú
 * verseny tölti ki, hogy a játékos megszerezhesse a hiányzó győzelmet.
 */
export function weeklyCompetitionTiers(rep: number, storyTierCap = 5): PrestigeTier[] {
  const tiers = (() => {
    switch (reputationLevel(rep).level) {
      case 1: return [1, 1] as PrestigeTier[];
      case 2: return [2, 1, 1] as PrestigeTier[];
      case 3: return [3, 2, 1, 1] as PrestigeTier[];
      case 4: return [4, 3, 2, 1, 1] as PrestigeTier[];
      default: return [5, 4, 3, 2, 1, 1] as PrestigeTier[];
    }
  })();
  // Az 5. fejezet előtt még nincs hivatalos verseny (storyTierCap = 0);
  // utána a helyek számát és rangját a hírnév határozza meg.
  return tiers.filter((tier) => tier <= storyTierCap);
}
export const weeklyCompetitionCount = (rep: number) => weeklyCompetitionTiers(rep).length;
/** Csak a hírnévfeltétel teljesül-e (a győzelmi feltétel nélkül). */
export function competitionUnlockedForReputation(rep: number, tier: number, discipline: string): boolean {
  return isOfficialDiscipline(discipline)
    && tier <= maxCompetitionTierForReputation(rep)
    && disciplineDef(discipline).minRepLevel <= reputationLevel(rep).level;
}
/** Hírnév és szakágankénti győzelmi feltétel együtt (történet nélkül). */
export function competitionUnlockedForState(
  state: GameState, tier: number, discipline: string,
): boolean {
  return competitionUnlockedForReputation(state.reputation, tier, discipline)
    && competitionWinRequirementMet(state, tier, discipline);
}
export const competitionUnlocked = (state: GameState, comp: Competition): boolean =>
  comp.tier <= storyCompetitionTierCap(state)
  && competitionUnlockedForState(state, comp.tier, comp.discipline);
/** Melyik hírnévszint kell egy versenyhez (szint és szakág alapján). */
export const competitionRequiredRepLevel = (tier: number, discipline: string): number =>
  Math.max(tier, disciplineDef(discipline).minRepLevel);
/** A szakágban jelenleg elérhető legmagasabb presztízsszint a hírnév és a
 *  győzelmi feltétel alapján (0, ha a szakág hírnévszintje még nem elég;
 *  a történeti zárolást nem nézi). */
export function highestUnlockedCompetitionTier(state: GameState, discipline: string): number {
  for (let tier = 5; tier >= 1; tier--) {
    if (competitionUnlockedForState(state, tier, discipline)) return tier;
  }
  return 0;
}

// ── Alkalmazotti gazdaság ────────────────────────────────────────────────────
// Progresszív fizetés: minden képességpont egyre drágább, így a sokoldalú
// csillagalkalmazott rendkívül drága — a specializáció éri meg.
export const SKILL_SALARY_TABLE = [0, 2, 5, 9, 14, 20, 28, 38, 52, 70]; // 1..10 szint ára
export const staffSalary = (skills: Record<StaffSkill, number>) =>
  Math.round(60 + 1.6 * SKILL_KEYS.reduce((s, k) => s + (SKILL_SALARY_TABLE[skills[k] - 1] ?? 0), 0));
/** Egy képesség egy szinttel növelése pontosan egy képességpontba kerül. */
export const skillPointCost = (current: number) => (current >= 10 ? Number.POSITIVE_INFINITY : 1);
/** A következő képességponthoz szükséges XP fokozatosan nő. */
export const xpForLevel = (level: number) =>
  Math.round(CONFIG.xpBase * Math.pow(CONFIG.xpGrowth, Math.max(0, level - 1)));
export const salaryForStaff = (person: Staff) => person.isPlayer ? 0 : staffSalary(person.skills);
export const weeklyCosts = (state: GameState) => ({
  salaries: state.staff.reduce((s, p) => s + salaryForStaff(p), 0),
  upkeep: state.horses.length * CONFIG.horseUpkeepPerWeek,
});

/** Heti pénzügyi előrejelzés a jelenlegi beosztások alapján: fix kiadások
 *  (fizetések, ellátás), fix bevétel (lovardai vendéglovagoltatás) és a
 *  várható haszon/veszteség. Versenydíj, történeti jutalom és lóeladás nem
 *  fix tétel, ezért nem szerepel benne. */
export interface WeeklyForecast {
  salaries: number;
  salaryRows: { name: string; amount: number }[];
  upkeep: number;
  horseCount: number;
  upkeepPerHorse: number;
  lovardaIncome: number;
  lovardaHorseCount: number;
  totalExpenses: number;
  totalIncome: number;
  net: number;
  projectedMoney: number;
}
export function weeklyForecast(state: GameState): WeeklyForecast {
  const costs = weeklyCosts(state);
  let lovardaIncome = 0;
  let lovardaHorseCount = 0;
  if (state.buildings.lovarda >= 1) {
    for (const task of state.horseTasks.filter((t) => t.building === "lovarda")) {
      const horse = state.horses.find((h) => h.id === task.subjectId);
      if (!horse || state.restingHorseIds.includes(horse.id)) continue;
      const staffId = occupantStaff(state, "lovarda", groupStaffSlot(task.slot));
      const staff = state.staff.find((s) => s.id === staffId);
      if (!staff) continue;
      lovardaIncome += lovardaIncomeFor(horse, staff);
      lovardaHorseCount += 1;
    }
  }
  const totalExpenses = costs.salaries + costs.upkeep;
  const totalIncome = lovardaIncome;
  const net = totalIncome - totalExpenses;
  return {
    salaries: costs.salaries,
    salaryRows: state.staff
      .filter((p) => !p.isPlayer)
      .map((p) => ({ name: p.name, amount: salaryForStaff(p) })),
    upkeep: costs.upkeep,
    horseCount: state.horses.length,
    upkeepPerHorse: CONFIG.horseUpkeepPerWeek,
    lovardaIncome,
    lovardaHorseCount,
    totalExpenses,
    totalIncome,
    net,
    projectedMoney: state.money + net,
  };
}

// ── Lóismeret, becslés és potenciál-megismerés ───────────────────────────────
export const bestKnowledge = (state: GameState) =>
  state.staff.reduce((max, s) => Math.max(max, s.skills.knowledge), 0);
export type Estimate =
  | { kind: "category"; label: "Gyenge" | "Közepes" | "Kiváló"; tier: 0 | 1 | 2 }
  | { kind: "stars"; stars: number }
  | { kind: "scale"; value: number };
export function estimateAbility(value: number, knowledge: number): Estimate {
  if (knowledge >= 8) return { kind: "scale", value: clamp(Math.ceil(value / 10), 1, 10) };
  if (knowledge >= 4) {
    // Öt állapot: a legkisebb érték is egy csillag, nulla csillag nincs.
    const stars = value <= 20 ? 1 : value <= 40 ? 2 : value <= 60 ? 3 : value <= 80 ? 4 : 5;
    return { kind: "stars", stars };
  }
  if (value <= 33) return { kind: "category", label: "Gyenge", tier: 0 };
  if (value <= 66) return { kind: "category", label: "Közepes", tier: 1 };
  return { kind: "category", label: "Kiváló", tier: 2 };
}

/** Ismeretlen ló ismert potenciálsávja: minimum = aktuális érték, maximum = 100. */
export function unknownPotentialKnowledge(abilities: Record<AbilityKey, number>): {
  knownPotentialMin: Record<AbilityKey, number>;
  knownPotentialMax: Record<AbilityKey, number>;
} {
  const knownPotentialMin = {} as Record<AbilityKey, number>;
  const knownPotentialMax = {} as Record<AbilityKey, number>;
  for (const key of ABILITY_KEYS) {
    knownPotentialMin[key] = clamp(abilities[key] ?? 1, 1, 100);
    knownPotentialMax[key] = 100;
  }
  return { knownPotentialMin, knownPotentialMax };
}

/** A potenciálsáv rendbetétele régi mentéshez és minden értékváltozáshoz.
 *  A sáv mindig tartalmazza a tényleges potenciált, és az ismert minimum
 *  legalább az aktuális érték: ha a ló fejlődik, azt a ranch is tudja. */
export function normalizePotentialKnowledge(horse: Horse): Horse {
  const fallback = unknownPotentialKnowledge(horse.abilities);
  horse.knownPotentialMin = { ...fallback.knownPotentialMin, ...(horse.knownPotentialMin ?? {}) };
  horse.knownPotentialMax = { ...fallback.knownPotentialMax, ...(horse.knownPotentialMax ?? {}) };
  for (const key of ABILITY_KEYS) {
    const current = clamp(horse.abilities[key] ?? 1, 1, 100);
    const potential = clamp(horse.potential[key] ?? current, 1, 100);
    const rawMin = Number.isFinite(horse.knownPotentialMin[key])
      ? horse.knownPotentialMin[key] : current;
    const rawMax = Number.isFinite(horse.knownPotentialMax[key])
      ? horse.knownPotentialMax[key] : 100;
    horse.knownPotentialMin[key] = clamp(Math.max(rawMin, current), 1, potential);
    horse.knownPotentialMax[key] = clamp(Math.max(rawMax, potential), potential, 100);
  }
  return horse;
}

/** Megismerési szorzó a lóhoz beosztott ember lóismerete alapján. */
export const potentialDiscoveryMultiplier = (knowledge: number): number =>
  CONFIG.potentialDiscovery.knowledgeBase
  + CONFIG.potentialDiscovery.knowledgePerLevel * clamp(knowledge, 0, 10);

/** Képességedzés másodlagos képességei (15–15% megismerési pont). */
export const SECONDARY_ABILITIES: Record<AbilityKey, [AbilityKey, AbilityKey]> = {
  speed: ["acceleration", "stamina"],
  acceleration: ["speed", "strength"],
  stamina: ["speed", "discipline"],
  strength: ["stamina", "courage"],
  agility: ["acceleration", "discipline"],
  discipline: ["agility", "courage"],
  courage: ["agility", "strength"],
};

const emptyDiscoveryWeights = (): Record<AbilityKey, number> => {
  const weights = {} as Record<AbilityKey, number>;
  for (const key of ABILITY_KEYS) weights[key] = 0;
  return weights;
};

/** Verseny és szakági edzés elosztása: 70% a szakág súlyai szerint,
 *  30% egyenletesen mind a hét képesség között. */
export function disciplineDiscoveryWeights(discipline: string): Record<AbilityKey, number> {
  const def = disciplineDef(discipline);
  const weights = emptyDiscoveryWeights();
  ABILITY_KEYS.forEach((key, index) => {
    weights[key] = 0.7 * ((def.horseWeights[index] ?? 0) / 100) + 0.3 / ABILITY_KEYS.length;
  });
  return weights;
}

/** Képességedzés elosztása: 70% az edzett, 15–15% a két másodlagos képesség. */
export function abilityTrainingDiscoveryWeights(ability: AbilityKey): Record<AbilityKey, number> {
  const weights = emptyDiscoveryWeights();
  weights[ability] = 0.7;
  for (const secondary of SECONDARY_ABILITIES[ability]) weights[secondary] += 0.15;
  return weights;
}

/** Regeneráció elosztása: állóképesség 50%, fegyelem 30%, bátorság 20%. */
export function regenerationDiscoveryWeights(): Record<AbilityKey, number> {
  const weights = emptyDiscoveryWeights();
  weights.stamina = 0.5;
  weights.discipline = 0.3;
  weights.courage = 0.2;
  return weights;
}

/** Megismerési pontok jóváírása. Egy pont egy képességponttal szűkíti az ismert
 *  sáv szélességét: fele-fele arányban emeli a minimumot és csökkenti a
 *  maximumot; ha az egyik oldal elérte a tényleges potenciált, a maradék
 *  a másik oldalt szűkíti. A sáv soha nem lép túl a tényleges potenciálon. */
export function applyPotentialDiscovery(
  horse: Horse,
  weights: Partial<Record<AbilityKey, number>>,
  basePoints: number,
  knowledge: number,
): number {
  normalizePotentialKnowledge(horse);
  const totalPoints = Math.max(0, basePoints) * potentialDiscoveryMultiplier(knowledge);
  let narrowed = 0;
  for (const key of ABILITY_KEYS) {
    const points = totalPoints * Math.max(0, weights[key] ?? 0);
    if (points <= 0) continue;
    const potential = horse.potential[key];
    const min = horse.knownPotentialMin[key];
    const max = horse.knownPotentialMax[key];
    const applied = Math.min(points, max - min);
    if (applied <= 0) continue;
    let raise = Math.min(applied / 2, potential - min);
    let lower = Math.min(applied - raise, max - potential);
    let leftover = applied - raise - lower;
    if (leftover > 0) {
      const extraRaise = Math.min(leftover, potential - (min + raise));
      raise += extraRaise;
      leftover -= extraRaise;
    }
    if (leftover > 0) {
      const extraLower = Math.min(leftover, (max - lower) - potential);
      lower += extraLower;
      leftover -= extraLower;
    }
    horse.knownPotentialMin[key] = min + raise;
    horse.knownPotentialMax[key] = max - lower;
    if (Math.abs(horse.knownPotentialMin[key] - potential) < 1e-9) {
      horse.knownPotentialMin[key] = potential;
    }
    if (Math.abs(horse.knownPotentialMax[key] - potential) < 1e-9) {
      horse.knownPotentialMax[key] = potential;
    }
    narrowed += applied - leftover;
  }
  return narrowed;
}

/** Szöveges szakértői vélemény kizárólag az ismert potenciálsáv alapján —
 *  a tényleges potenciált nem árulja el a sávon túl. */
export function expertHint(horse: Horse, knowledge: number): string | null {
  if (knowledge < 4) return null;
  normalizePotentialKnowledge(horse);
  const rows = ABILITY_KEYS.map((k) => ({
    k,
    guaranteed: horse.knownPotentialMin[k] - horse.abilities[k],
    possible: horse.knownPotentialMax[k] - horse.abilities[k],
    width: horse.knownPotentialMax[k] - horse.knownPotentialMin[k],
    knownMin: horse.knownPotentialMin[k],
  }));
  const guaranteed = [...rows].sort((a, b) => b.guaranteed - a.guaranteed)[0];
  if (guaranteed && guaranteed.guaranteed > 12) {
    return `„${horse.name} ${abilityLabel(guaranteed.k).toLowerCase()} terén biztosan még fejlődhet — érdemes rá edzeni.”`;
  }
  const capped = rows.filter((row) => row.possible < 6);
  if (capped.length >= 4) {
    return `„${horse.name} több képességben már közel jár az ismert határaihoz; a versenyforma fenntartása a cél.”`;
  }
  const strong = [...rows].sort((a, b) => b.knownMin - a.knownMin)[0];
  if (strong && strong.knownMin > 80) {
    return `„${abilityLabel(strong.k)} terén már most is kiváló potenciált ismerünk ${horse.name} esetében.”`;
  }
  const uncertain = [...rows].sort((a, b) => b.width - a.width)[0];
  if (uncertain && uncertain.width > 35) {
    return `„${horse.name} ${abilityLabel(uncertain.k).toLowerCase()} potenciálját még nem ismerjük pontosan; edzésen és versenyen derül ki.”`;
  }
  return `„${horse.name} ismert potenciálja kiegyensúlyozott, nincsenek kiugró határai.”`;
}
/** Erőnlét = 100 − fáradtság. A fáradtság az elsődleges adatforrás,
 *  az erőnlétet mindig ebből számoljuk (portré zöld karikája). */
/** Egy lovardai ló heti bevétele: alap + fegyelem/bátorság + állatkezelés. */
export function lovardaIncomeFor(horse: Horse, staff: Staff): number {
  const temperament = (horse.abilities.discipline + horse.abilities.courage) / 2;
  return Math.round(
    CONFIG.lovardaBaseIncome + temperament * CONFIG.lovardaTemperamentIncome
    + staff.skills.handling * 2,
  );
}

export const fitnessOf = (horse: Pick<Horse, "fatigue">) => clamp(100 - horse.fatigue, 0, 100);
export const fatigueLabel = (fatigue: number) =>
  fatigue < 25 ? "kipihent" : fatigue < 50 ? "enyhén fáradt" : fatigue < 75 ? "fáradt" : "kimerült";
export const fatigueColor = (fatigue: number) =>
  fatigue < 25 ? "#5c8a3c" : fatigue < 50 ? "#c9a227" : fatigue < 75 ? "#d2691e" : "#b03a2e";

// ── Szakági kiképzettség ─────────────────────────────────────────────────────
export const DISCIPLINE_LEVELS = ["Kiképzetlen", "Kezdő", "Gyakorlott", "Versenykész", "Mesteri"];
export const DISCIPLINE_XP_THRESHOLDS = [0, 10, 32, 70, 125];
export const disciplineLevel = (xp: number) => {
  let lvl = 0;
  DISCIPLINE_XP_THRESHOLDS.forEach((t, i) => { if (xp >= t) lvl = i; });
  return lvl;
};

// ── Generálás ────────────────────────────────────────────────────────────────
const HORSE_NAMES = [
  "Rusty", "Dakota", "Willow", "Bandit", "Clover", "Duke", "Sierra", "Colt",
  "Juniper", "Maverick", "Pepper", "Rio", "Sadie", "Tex", "Copper", "Hazel",
  "Blaze", "Dusty", "Fern", "Hank", "Ivy", "Jesse", "Koda", "Luna",
  "Maple", "Nash", "Opal", "Pinto", "Quinn", "Ranger", "Storm", "Tumble",
  "Violet", "Wade", "Yuma", "Zelda", "Amber", "Bronco", "Cactus", "Delta",
  "Ember", "Flint", "Garnet", "Harbor", "Indigo", "Jasper", "Keaton", "Lark",
];
// Alkalmazottnevek nemek szerint: férfi nem kap női nevet, nő nem kap
// férfinevet, és a portré is mindig a név neméhez illeszkedik. A
// portréindexek: 0–15 férfi (0 = Jack Mercer), 16–31 nő — két külön
// 4×4-es portrélap (staff-men.webp / staff-women.webp), kis méretben is
// olvasható, egyszerű rajzfilmes arcokkal.
export const MALE_STAFF_NAMES = [
  "Samuel Whitaker", "Cole Bennett", "Hank Sorensen", "Tomás Rivera",
  "Wyatt Boone", "Felix Marsh", "Otis Freeman", "Ruben Ortiz",
  "Chase Merritt", "Silas Grant", "Ben Okafor", "Caleb Brooks",
  "Noah Delgado", "Elias Ford", "Marcus Reid", "Jonah Pierce",
  "Gabriel Santos", "Henry Lawson", "Walter Boone", "Arthur Quinn",
  "Daniel Mercer", "Lucas Hart", "Nathan Cole", "Owen Barrett",
  "Isaac Moreno", "Adam Kline", "Peter Novak", "George Ellis",
  "Frank Delgado", "Victor Ramos", "Hugo Lindqvist", "Emil Kovacs",
  "Aaron Price", "Simon Ward", "Tobias Reed", "Martin Hale",
];
export const FEMALE_STAFF_NAMES = [
  "Ella Hart", "June Calloway", "Rosa Delgado", "Marta Kline",
  "Priya Nair", "Bethany Cole", "Grace Holloway", "Nora Quintana",
  "Clara Vance", "Ida Lindqvist", "Alma Reyes", "Vera Kowalski",
  "Lucia Ferrero", "Abigail Reed", "Hannah Brooks", "Mabel Thornton",
  "Sadie Lawson", "Ruby Castillo", "Opal Freeman", "Pearl Dawson",
  "Flora Bennett", "Daisy Monroe", "Hazel Quinn", "Ivy Sandoval",
  "Lena Fischer", "Mira Patel", "Sofia Marino", "Tessa Ward",
  "Willa Grant", "Agnes Doyle", "Beatrice Lane", "Celia Ortiz",
  "Dora Lindqvist", "Edith Marsh", "Faye Holloway", "Georgia Price",
];
/** Keresztnév → nem a névlistákból és a történet szereplőiből. */
const FIRST_NAME_GENDER: Record<string, PlayerGender> = {};
for (const name of MALE_STAFF_NAMES) FIRST_NAME_GENDER[name.split(" ")[0] as string] = "férfi";
for (const name of FEMALE_STAFF_NAMES) FIRST_NAME_GENDER[name.split(" ")[0] as string] = "nő";
Object.assign(FIRST_NAME_GENDER, {
  Jack: "férfi", Walter: "férfi", Walt: "férfi", Earl: "férfi",
  Thomas: "férfi", Victor: "férfi", Richard: "férfi", Mike: "férfi",
  William: "férfi", Sam: "férfi", Derek: "férfi", Henry: "férfi",
  Evelyn: "nő", Sarah: "nő", Ruth: "nő", Lucy: "nő",
});
export const genderForName = (name: string): PlayerGender | null =>
  FIRST_NAME_GENDER[name.trim().split(" ")[0] ?? ""] ?? null;
/** Portréindex-tartomány nemenként (0 = Jack, őt más nem kaphatja). */
export const portraitRangeForGender = (gender: PlayerGender): number[] =>
  gender === "férfi"
    ? Array.from({ length: 15 }, (_, i) => i + 1)
    : Array.from({ length: 16 }, (_, i) => i + 16);
export const genderForPortrait = (portrait: number): PlayerGender =>
  portrait >= 16 ? "nő" : "férfi";
/** Régi (3×3-as lap) portréindexek neme a v9 előtti mentésekhez. */
const LEGACY_PORTRAIT_GENDER: PlayerGender[] = [
  "nő", "férfi", "férfi", "férfi", "nő", "nő", "férfi", "nő", "férfi",
];
export const TOWN_NAMES = ["Cedar Flats", "Miller's Crossing", "Dry Creek", "Fort Laramie", "Red Mesa", "Willow Bend", "Coyote Wells", "Prairie Junction"];

/** Tehetségkeret-kategóriák: a rejtett maximumok összege nem lépheti túl. */
export const TALENT_BUDGETS = [
  { label: "Gyenge", min: 280, max: 350, chance: 0.15 },
  { label: "Átlagos", min: 351, max: 420, chance: 0.6 },
  { label: "Tehetséges", min: 421, max: 490, chance: 0.22 },
  { label: "Kivételes", min: 491, max: 550, chance: 0.0295 },
  { label: "Legendás", min: 551, max: 700, chance: 0.0005 },
];
export function rollTalentBudget(qualityShift = 0): number {
  let roll = rand01() - qualityShift;
  for (const b of TALENT_BUDGETS) {
    if (roll < b.chance) return randInt(b.min, b.max);
    roll -= b.chance;
  }
  return randInt(351, 420);
}
/** A keret feletti többletet súlyozottan vonjuk le, a specializációt őrizve. */
export function capPotentialToBudget(potential: Record<AbilityKey, number>, budget: number) {
  let total = ABILITY_KEYS.reduce((s, k) => s + potential[k], 0);
  let guard = 0;
  while (total > budget && guard++ < 2000) {
    // A legmagasabb értékek adják le a többletet, véletlen súlyozással.
    const sorted = [...ABILITY_KEYS].sort((a, b) => potential[b] - potential[a]);
    const candidates = sorted.slice(0, 3).filter((k) => potential[k] > 12);
    if (candidates.length === 0) break;
    const key = pick(candidates);
    potential[key] -= 1;
    total -= 1;
  }
}
function generatePotential(breed: BreedKey, quality = 0): Record<AbilityKey, number> {
  const breedDef = BREEDS.find((b) => b.key === breed) ?? (BREEDS[0] as (typeof BREEDS)[number]);
  const shuffled = shuffle(ABILITY_KEYS);
  const potential = {} as Record<AbilityKey, number>;
  shuffled.forEach((key, i) => {
    const bias = breedDef.bias[ABILITY_KEYS.indexOf(key)] ?? 0;
    if (i < 2) potential[key] = randInt(64, 90) + bias;
    else if (i < 4) potential[key] = randInt(20, 44) + bias;
    else potential[key] = randInt(40, 64) + bias;
  });
  for (const k of ABILITY_KEYS) potential[k] = clamp(potential[k], 8, 98);
  capPotentialToBudget(potential, rollTalentBudget(quality * 0.02));
  return potential;
}
export function generateHorse(name?: string, quality = 0, takenNames: string[] = []): Horse {
  const breed = pick(BREEDS).key;
  const potential = generatePotential(breed, quality);
  const abilities = {} as Record<AbilityKey, number>;
  for (const k of ABILITY_KEYS) abilities[k] = Math.round(potential[k] * rand(0.42, 0.78));
  const portrait = randInt(0, 8);
  const disciplineXp: Record<string, number> = {};
  for (const d of DISCIPLINE_KEYS) disciplineXp[d] = 0;
  for (const d of shuffle(DISCIPLINES.filter((x) => x.category === "regular")).slice(0, 2)) {
    disciplineXp[d.key] = randInt(4, 20);
  }
  const freeNames = HORSE_NAMES.filter((n) => !takenNames.includes(n));
  return {
    id: uid(),
    name: name ?? pick(freeNames.length ? freeNames : HORSE_NAMES),
    breed,
    sex: pick(["kanca", "mén", "herélt", "kanca", "mén"] as Sex[]),
    portrait,
    coat: COATS[portrait] ?? "Pej",
    marking: MARKINGS[portrait] ?? "jegy nélkül",
    abilities, potential,
    ...unknownPotentialKnowledge(abilities),
    fatigue: randInt(0, 28),
    disciplineXp,
    results: [], starts: 0, wins: 0, prizeMoney: 0, trophies: [],
    pregnantWeeksLeft: null, raisingWeeks: 0, breedCooldownWeeks: 0, listed: false,
  };
}
/** Piaci érték: az aktuális képességekből és eredményekből — a rejtett
 *  potenciált szándékosan alig tükrözi, így olcsó tehetség is kifogható. */
export function marketValue(h: Horse): number {
  const avgCurrent = ABILITY_KEYS.reduce((s, k) => s + h.abilities[k], 0) / 7;
  const bestXp = Math.max(0, ...Object.values(h.disciplineXp));
  const breedDef = BREEDS.find((b) => b.key === h.breed);
  const value = (avgCurrent * 58 + bestXp * 9 + h.wins * 260 + h.prizeMoney * 0.04) * (breedDef?.prestige ?? 1);
  return Math.round(value / 10) * 10;
}
/** Azonnali eladás: a teljes piaci érték kb. 50%-a. */
export const instantSellPrice = (h: Horse) =>
  Math.round(marketValue(h) * CONFIG.instantSellRate / 10) * 10;
export const sellPrice = instantSellPrice;

/** Új ember generálása: a név és a portré neme mindig egyezik, a portré
 *  lehetőség szerint nem ismétlődik a már használtak között. A lovas
 *  szakági jártasságot is kap a 18 edzhető szakágban (két szakágban
 *  kezdő szinten), eseményszakágakban soha. */
export function generateStaff(
  name?: string, quality = 0, takenNames: string[] = [], takenPortraits: number[] = [],
): Staff {
  const skills = {} as Record<StaffSkill, number>;
  shuffle(SKILL_KEYS).forEach((key, i) => {
    if (i < 2) skills[key] = randInt(5, 7);
    else if (i < 4) skills[key] = randInt(2, 3);
    else skills[key] = randInt(3, 5);
    skills[key] = clamp(skills[key] + quality, 1, 10);
  });
  const gender: PlayerGender = (name ? genderForName(name) : null)
    ?? (rand01() < 0.5 ? "férfi" : "nő");
  const pool = gender === "férfi" ? MALE_STAFF_NAMES : FEMALE_STAFF_NAMES;
  const freeNames = pool.filter((n) => !takenNames.includes(n));
  const portraits = portraitRangeForGender(gender);
  const freePortraits = portraits.filter((idx) => !takenPortraits.includes(idx));
  const disciplineXp: Record<string, number> = {};
  for (const key of TRAINABLE_DISCIPLINE_KEYS) disciplineXp[key] = 0;
  for (const disc of shuffle(TRAINABLE_DISCIPLINES).slice(0, 2)) {
    disciplineXp[disc.key] = randInt(4, 20) + Math.max(0, quality) * 4;
  }
  return {
    id: uid(),
    name: name ?? pick(freeNames.length ? freeNames : pool),
    portrait: pick(freePortraits.length ? freePortraits : portraits),
    gender,
    disciplineXp,
    skills, xp: 0, level: 1, skillPoints: 0,
    results: [], starts: 0, wins: 0, unavailableWeeks: 0,
  };
}
/** Hiányzó/érvénytelen szakági jártasság pótlása (régi mentés, új mező):
 *  csak a 18 edzhető szakág kulcsai maradnak, a többi törlődik. */
export function normalizeDisciplineXp(
  xp: Record<string, number> | undefined,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of TRAINABLE_DISCIPLINE_KEYS) {
    result[key] = clamp(Math.round((xp?.[key] ?? 0) * 10) / 10, 0, 160);
  }
  return result;
}

// ── Beosztás- és nevezésellenőrzés (központi szabályrendszer) ───────────────
// Egy ló és egy ember egy héten maximum egy normál feladatot végezhet:
// edzés, lovardai munka, regeneráció, tenyésztés vagy hivatalos verseny.
// Érvényes új helyre húzva az ütköző korábbi beosztás megszűnik; érvénytelen
// áthelyezés nem törli a korábbit. A véletlenszerű események kivételek.
export const horseTaskOf = (state: GameState, horseId: string) =>
  state.horseTasks.find((t) => t.subjectId === horseId) ?? null;
export const staffTaskOf = (state: GameState, staffId: string) =>
  state.staffTasks.find((t) => t.subjectId === staffId) ?? null;
export const entryOfHorse = (state: GameState, horseId: string) =>
  state.entries.find((e) => e.horseId === horseId) ?? null;
export const entryOfStaff = (state: GameState, staffId: string) =>
  state.entries.find((e) => e.staffId === staffId) ?? null;
export const occupantHorse = (state: GameState, building: AssignBuilding, slot: number) =>
  state.horseTasks.find((t) => t.building === building && t.slot === slot)?.subjectId ?? null;
export const occupantStaff = (state: GameState, building: AssignBuilding, slot: number) =>
  state.staffTasks.find((t) => t.building === building && t.slot === slot)?.subjectId ?? null;
/** A leendő csikók számára lefoglalt főistállóbeli férőhelyek száma:
 *  minden aktív vemhességhez egy foglalás tartozik (a vemhes kanca saját
 *  férőhelyén felül). A foglalás a vemhességgel együtt mentődik, elléskor
 *  ténylegesen foglalt lóférőhellyé válik. */
export const reservedFoalPlaces = (state: GameState) =>
  state.horses.filter((h) => h.pregnantWeeksLeft !== null).length;
export const reservedPlaces = reservedFoalPlaces;
/** Szabad (nem foglalt és nem lefoglalt) főistállóbeli férőhelyek. */
export const freeStablePlaces = (state: GameState) =>
  stableCapacity(state.buildings.stable) - state.horses.length - reservedFoalPlaces(state);

// ── Automatikus pihenés ──────────────────────────────────────────────────────
// Ismétlődő munkát (képesség-/szakági edzés, lovardai munka, tenyésztési
// kísérlet) végző ló erőnléte a beállított küszöb alá esve automatikusan
// pihenni megy a főistállóba: eredeti beosztása és helye megmarad, de nem
// dolgozik és nem termel jutalmat, normál ütemben regenerálódik. A
// visszatérési küszöb elérésekor folytatja eredeti feladatát, ha annak
// feltételei továbbra is teljesülnek; különben szabaddá válik. Nem foglal
// regenerációs istállóbeli helyet, nem töröl versenynevezést és nem mozgat
// vemhes kancát. A játékos kézzel bármikor felülírhatja.
export const AUTO_REST_BUILDINGS: AssignBuilding[] = [
  "bigpen", "smallpen1", "smallpen2", "lovarda", "breeding",
];
export const isAutoResting = (state: GameState, horseId: string) =>
  state.restingHorseIds.includes(horseId);
/** Beállítás módosítása: a visszatérési küszöb mindig magasabb a pihenésinél. */
export function setAutoRestSettings(
  state: GameState, partial: Partial<AutoRestSettings>,
): AutoRestSettings {
  const next = { ...state.autoRest, ...partial };
  next.restThreshold = clamp(Math.round(next.restThreshold), 0, 95);
  next.resumeThreshold = clamp(Math.round(next.resumeThreshold), 5, 100);
  if (next.resumeThreshold <= next.restThreshold) {
    if (partial.resumeThreshold !== undefined && partial.restThreshold === undefined) {
      next.restThreshold = Math.max(0, next.resumeThreshold - 5);
    } else {
      next.resumeThreshold = Math.min(100, next.restThreshold + 5);
      if (next.resumeThreshold <= next.restThreshold) {
        next.restThreshold = next.resumeThreshold - 5;
      }
    }
  }
  state.autoRest = next;
  if (!next.enabled) state.restingHorseIds = [];
  return next;
}
/** Pihenésbe küldés és visszatérés kiértékelése (hétváltáskor és azonnali
 *  erőnlét-változás után). A kézi felülbírálás egy hétig érvényes. */
export function evaluateAutoRest(state: GameState, lines: string[] = [], phase: "start" | "end" = "end") {
  if (!state.autoRest.enabled) { state.restingHorseIds = []; return; }
  const { restThreshold, resumeThreshold } = state.autoRest;
  // Visszatérés: kipihent ló folytatja, érvénytelenné vált feladat esetén szabad.
  for (const horseId of [...state.restingHorseIds]) {
    const horse = state.horses.find((h) => h.id === horseId);
    const task = horse ? horseTaskOf(state, horseId) : null;
    if (!horse || !task || !AUTO_REST_BUILDINGS.includes(task.building)
      || horse.pregnantWeeksLeft !== null) {
      state.restingHorseIds = state.restingHorseIds.filter((id) => id !== horseId);
      continue;
    }
    if (fitnessOf(horse) >= resumeThreshold) {
      state.restingHorseIds = state.restingHorseIds.filter((id) => id !== horseId);
      if (isGroupedBuilding(task.building) && !horseSlotActive(state, task.building, task.slot)) {
        clearHorseTask(state, horseId, true);
        lines.push(`${horse.name} kipihente magát, de az eredeti beosztása érvénytelenné vált (nincs oktató), ezért szabaddá vált.`);
      } else {
        lines.push(`${horse.name} erőnléte elérte a ${resumeThreshold}%-ot — automatikusan folytatja eredeti feladatát (${ASSIGN_BUILDING_LABELS[task.building]}).`);
      }
    }
  }
  // Pihenésbe küldés a küszöb elérésekor/alatta.
  const overridden = new Set(
    state.horses.filter((h) => h.autoRestOverride).map((h) => h.id),
  );
  for (const horse of state.horses) {
    if (horse.pregnantWeeksLeft !== null || isAutoResting(state, horse.id)) continue;
    if (overridden.has(horse.id)) continue;
    const task = horseTaskOf(state, horse.id);
    if (!task || !AUTO_REST_BUILDINGS.includes(task.building)) continue;
    if (fitnessOf(horse) <= restThreshold) {
      state.restingHorseIds.push(horse.id);
      lines.push(`${horse.name} erőnléte ${Math.round(fitnessOf(horse))}% — automatikusan pihenni ment a főistállóba. A helye fenntartva marad, ${resumeThreshold}% erőnlétnél folytatja a feladatát.`);
    }
  }
  // A kézi felülbírálás a hét elszámolása után lejár (vagy ha a ló közben
  // a küszöb fölé pihente magát, azonnal).
  for (const horse of state.horses) {
    if (!horse.autoRestOverride) continue;
    if (phase === "end" || fitnessOf(horse) > restThreshold) {
      horse.autoRestOverride = false;
    }
  }
}
/** A lóhelyhez tartozó alkalmazotti hely sorszáma csoportos épületben.
 *  Minden beosztási épületben egy emberhez legfeljebb két ló tartozik:
 *  a 0–1. lóhely az 1., a 2–3. a 2., a 4–5. a 3. emberhelyhez tartozik. */
export const groupStaffSlot = (horseSlot: number) => Math.floor(horseSlot / 2);
/** Aktív-e a lóhely (van-e ember a hozzá tartozó helyen)? Körkarámban,
 *  lovardában és a tenyészistállóban ember nélkül a lóhely inaktív:
 *  tenyésztendő lovat csak akkor lehet beosztani, ha a párhelyen már ott
 *  a munkás (alkalmazott vagy a tulajdonos). A regenerációs istállóban a
 *  ló felügyelő nélkül is pihenhet. */
export function horseSlotActive(state: GameState, building: AssignBuilding, slot: number): boolean {
  if (building === "regen") return true;
  return occupantStaff(state, building, groupStaffSlot(slot)) !== null;
}
/** A lóhely csoportjához beosztott ember, vagy null, ha a csoportnak nincs
 *  felügyelője. A regeneráció gyorsulása és a megismerési pontok csak a
 *  saját csoport felügyelőjétől járnak, legfeljebb két lónak. */
export function groupStaff(state: GameState, building: AssignBuilding, horseSlot: number): Staff | null {
  const staffId = occupantStaff(state, building, groupStaffSlot(horseSlot));
  return state.staff.find((s) => s.id === staffId) ?? null;
}

export function horseTaskLabel(state: GameState, horse: Horse): string {
  const task = horseTaskOf(state, horse.id);
  const entry = entryOfHorse(state, horse.id);
  const comp = entry ? state.competitions.find((c) => c.id === entry.competitionId) : null;
  const parts: string[] = [];
  if (horse.pregnantWeeksLeft !== null) parts.push(`vemhes, a tenyészistállóban (ellés kb. ${horse.pregnantWeeksLeft} hét múlva)`);
  else if (horse.raisingWeeks > 0) parts.push("felnevelés alatt");
  if (task && horse.pregnantWeeksLeft === null) {
    let label: string;
    if (task.building === "regen") {
      const supervisor = groupStaff(state, "regen", task.slot);
      label = supervisor
        ? `regeneráció (${supervisor.name} felügyeletével)`
        : "regeneráció (felügyelő nélkül)";
    }
    else if (task.building === "breeding") label = "tenyésztés";
    else if (task.building === "lovarda") label = "lovardai munka (vendéglovagoltatás)";
    else {
      const pen = state.pens[task.building];
      label = pen.mode === "ability"
        ? `képességedzés (${abilityLabel(pen.ability)})`
        : `szakági edzés (${disciplineLabel(pen.discipline)})`;
    }
    parts.push(isAutoResting(state, horse.id)
      ? `automatikus pihenés a főistállóban (eredeti beosztás: ${label}; ${state.autoRest.resumeThreshold}% erőnlétnél folytatja)`
      : label);
  }
  if (comp) parts.push(`nevezve: ${disciplineLabel(comp.discipline)}`);
  return parts.length ? parts.join(" · ") : "pihenés (automatikus regeneráció)";
}
export function staffTaskLabel(state: GameState, person: Staff): string {
  if (person.unavailableWeeks > 0) return "ezen a héten nem elérhető";
  const task = staffTaskOf(state, person.id);
  const entry = entryOfStaff(state, person.id);
  const comp = entry ? state.competitions.find((c) => c.id === entry.competitionId) : null;
  if (comp && entry?.horseId) {
    const horse = state.horses.find((h) => h.id === entry.horseId);
    return `versenyzik ${horse?.name ?? ""} lovasaként (${disciplineLabel(comp.discipline)})`;
  }
  if (comp) return `nevezve lovasként (${disciplineLabel(comp.discipline)})`;
  if (task) {
    return task.building === "lovarda"
      ? "lovardai munka felügyelete"
      : `${ASSIGN_BUILDING_LABELS[task.building]} felügyelete`;
  }
  return "szabad";
}

/** Visszaadja a hibaüzenetet, vagy null-t, ha a beosztás érvényes. */
export function validateHorseAssignment(
  state: GameState, building: AssignBuilding, slot: number, horseId: string,
): string | null {
  const horse = state.horses.find((h) => h.id === horseId);
  if (!horse) return "Ez a ló nincs a birtokon.";
  const slots = buildingSlots(state, building);
  if (!slots.built) return `${ASSIGN_BUILDING_LABELS[building]} még nincs megépítve — a tulajdonosi ház épületáttekintőjében építheted meg.`;
  if (slot < 0 || slot >= slots.horseSlots) return "Ez a hely nem létezik ebben az épületben (a fejlesztési szint határozza meg a férőhelyet).";
  const current = horseTaskOf(state, horseId);
  if (current && current.building === building && current.slot === slot) return null;
  // A vemhes kanca az ellésig a tenyészistállóban marad, nem helyezhető át.
  if (horse.pregnantWeeksLeft !== null) {
    return `${horse.name} vemhes, és az ellésig a tenyészistállóban marad — nem helyezhető át más feladatra.`;
  }
  const occupant = occupantHorse(state, building, slot);
  if (occupant && occupant !== horseId) {
    const other = state.horses.find((h) => h.id === occupant);
    return other && other.pregnantWeeksLeft !== null
      ? `Ezt a helyet a vemhes ${other.name} foglalja az ellésig.`
      : `Ez a hely már foglalt (${other?.name ?? "másik ló"}). Előbb vedd ki onnan.`;
  }
  if (!horseSlotActive(state, building, slot)) {
    return building === "breeding"
      ? "Ehhez a tenyészpárhoz előbb munkást kell beosztani (alkalmazottat vagy magadat) — munkás nélkül lovat sem lehet ide tenni."
      : `Ez a lóhely inaktív: előbb egy embert kell beosztani a hozzá tartozó helyre a(z) ${ASSIGN_BUILDING_LABELS[building]} épületben. Egy ember pontosan két lóhelyet aktivál.`;
  }
  if (building === "breeding") {
    if (horse.sex === "herélt") return "Herélt ló nem használható tenyésztésre.";
    if (slot % 2 === 0 && horse.sex !== "kanca") return "A tenyészpár első helye a kancáé.";
    if (slot % 2 === 1 && horse.sex !== "mén") return "A tenyészpár második helye a méné.";
    if (slot % 2 === 1) {
      const mareId = occupantHorse(state, "breeding", slot - 1);
      const mare = state.horses.find((h) => h.id === mareId);
      if (mare && mare.pregnantWeeksLeft !== null) {
        return `Ebben a párhelyben a vemhes ${mare.name} van — a hely az ellésig nem használható új párosításra.`;
      }
    }
    if (horse.raisingWeeks > 0) return `${horse.name} még felnevelés alatt áll.`;
    if (horse.breedCooldownWeeks > 0) return `${horse.name} még ${horse.breedCooldownWeeks} hét tenyésztési lehűlésen van.`;
    // Férőhelyhiány a beosztást nem tiltja, de sikeres fogantatás csak akkor
    // történhet, ha a leendő csikónak lefoglalható hely van (lásd resolveWeek).
  }
  if (building === "bigpen" || building === "smallpen1" || building === "smallpen2") {
    if (horse.raisingWeeks > 0) return `${horse.name} még felnevelés alatt áll, nem edzhető.`;
  }
  if (building === "lovarda" && horse.raisingWeeks > 0) {
    return `${horse.name} még felnevelés alatt áll, nem dolgozhat a lovardában.`;
  }
  return null;
}
/** Beosztás végrehajtása: az ütköző korábbi feladat és nevezés megszűnik. */
export function assignHorse(state: GameState, building: AssignBuilding, slot: number, horseId: string): string | null {
  const error = validateHorseAssignment(state, building, slot, horseId);
  if (error) return error;
  const horse = state.horses.find((h) => h.id === horseId);
  const current = horseTaskOf(state, horseId);
  if (current && current.building === building && current.slot === slot) {
    // Pihenő ló saját helyére húzása kézi felülbírálás: azonnal munkába áll.
    if (horse && isAutoResting(state, horseId)) {
      state.restingHorseIds = state.restingHorseIds.filter((id) => id !== horseId);
      horse.autoRestOverride = true;
    }
    return null;
  }
  state.horseTasks = state.horseTasks.filter((t) => t.subjectId !== horseId);
  state.restingHorseIds = state.restingHorseIds.filter((id) => id !== horseId);
  removeEntryHorse(state, horseId);
  state.horseTasks.push({ subjectId: horseId, building, slot });
  // Kézi beosztás a pihenési küszöb alatt felülbírálja az automatikus pihenést.
  if (horse) {
    horse.autoRestOverride = state.autoRest.enabled
      && AUTO_REST_BUILDINGS.includes(building)
      && fitnessOf(horse) <= state.autoRest.restThreshold;
  }
  return null;
}
export function clearHorseTask(state: GameState, horseId: string, force = false) {
  const horse = state.horses.find((h) => h.id === horseId);
  const task = horseTaskOf(state, horseId);
  // A vemhes kanca helye az ellésig nem szabadítható fel kézzel.
  if (!force && horse?.pregnantWeeksLeft !== null && task?.building === "breeding") return;
  state.horseTasks = state.horseTasks.filter((t) => t.subjectId !== horseId);
  state.restingHorseIds = state.restingHorseIds.filter((id) => id !== horseId);
  if (horse) horse.autoRestOverride = false;
}
export function validateStaffAssignment(
  state: GameState, building: AssignBuilding, slot: number, staffId: string,
): string | null {
  const person = state.staff.find((s) => s.id === staffId);
  if (!person) return "Ez az alkalmazott nincs a birtokon.";
  if (person.unavailableWeeks > 0) return `${person.name} ezen a héten nem osztható be.`;
  const slots = buildingSlots(state, building);
  if (!slots.built) return `${ASSIGN_BUILDING_LABELS[building]} még nincs megépítve — a tulajdonosi ház épületáttekintőjében építheted meg.`;
  if (slot < 0 || slot >= slots.staffSlots) return "Ez a hely nem létezik ebben az épületben (a fejlesztési szint határozza meg a férőhelyet).";
  const occupant = occupantStaff(state, building, slot);
  if (occupant && occupant !== staffId) {
    const other = state.staff.find((s) => s.id === occupant);
    return `Ez a hely már foglalt (${other?.name ?? "másik alkalmazott"}).`;
  }
  return null;
}
export function assignStaff(state: GameState, building: AssignBuilding, slot: number, staffId: string): string | null {
  const error = validateStaffAssignment(state, building, slot, staffId);
  if (error) return error;
  const current = staffTaskOf(state, staffId);
  if (current && current.building === building && current.slot === slot) return null;
  clearStaffTask(state, staffId);
  removeEntryStaff(state, staffId);
  state.staffTasks.push({ subjectId: staffId, building, slot });
  return null;
}
/** Ember levétele: körkarámban és lovardában a hozzá tartozó két lóhely
 *  deaktiválódik, a lovak felszabadulnak. A tenyészistállóban munkás
 *  nélkül a pár sem maradhat: a lovak felszabadulnak — kivéve a vemhes
 *  kancát, aki a fogantatás után munkás nélkül is az ellésig marad
 *  (a mén és a munkás ilyenkor már felszabadult). A regenerációs
 *  istállóban a lovak felügyelő nélkül is maradnak, csak lassabban
 *  regenerálódnak. */
export function clearStaffTask(state: GameState, staffId: string) {
  const task = staffTaskOf(state, staffId);
  state.staffTasks = state.staffTasks.filter((t) => t.subjectId !== staffId);
  if (task && task.building === "breeding") {
    const horseSlots = [task.slot * 2, task.slot * 2 + 1];
    const freed = state.horseTasks
      .filter((t) => t.building === "breeding" && horseSlots.includes(t.slot))
      .filter((t) => state.horses.find((h) => h.id === t.subjectId)?.pregnantWeeksLeft === null
        || state.horses.find((h) => h.id === t.subjectId)?.pregnantWeeksLeft === undefined)
      .map((t) => t.subjectId);
    state.horseTasks = state.horseTasks.filter(
      (t) => !(t.building === "breeding" && horseSlots.includes(t.slot) && freed.includes(t.subjectId)),
    );
    state.restingHorseIds = state.restingHorseIds.filter((id) => !freed.includes(id));
  }
  if (task && isGroupedBuilding(task.building)) {
    const horseSlots = [task.slot * 2, task.slot * 2 + 1];
    const freed = state.horseTasks
      .filter((t) => t.building === task.building && horseSlots.includes(t.slot))
      .map((t) => t.subjectId);
    state.horseTasks = state.horseTasks.filter(
      (t) => !(t.building === task.building && horseSlots.includes(t.slot)),
    );
    // Az oktató nélküli pihenő ló eredeti feladata érvénytelenné válik: szabad.
    state.restingHorseIds = state.restingHorseIds.filter((id) => !freed.includes(id));
  }
}

// ── Tenyésztés állapota ──────────────────────────────────────────────────────
/** Egy tenyésztési kísérlethez kanca, mén és a pár saját felügyelője
 *  (alkalmazott vagy a játékos) kell — egy ember legfeljebb egy párhoz,
 *  azaz két lóhoz tartozhat. Hiányzó résztvevő esetén az adott pár még
 *  nem aktív; a többi pár ettől függetlenül működhet. */
export function breedingStatus(state: GameState): {
  active: boolean; missing: string[]; staffId: string | null;
  completePairs: number; pregnantPairs: number;
} {
  const pairs = breedingPairs(state.buildings.breeding);
  let completePairs = 0;
  let activePairs = 0;
  let pregnantPairs = 0;
  let anyMare = false;
  let anyStallion = false;
  let anyStaffId: string | null = null;
  let completePairWithoutStaff = false;
  let startedPairWithoutStaff = false;
  for (let pair = 0; pair < pairs; pair++) {
    const mareId = occupantHorse(state, "breeding", pair * 2);
    const stallionId = occupantHorse(state, "breeding", pair * 2 + 1);
    const pairStaffId = occupantStaff(state, "breeding", pair);
    if (pairStaffId && !anyStaffId) anyStaffId = pairStaffId;
    const mare = state.horses.find((h) => h.id === mareId);
    if (mare?.pregnantWeeksLeft !== null && mare?.pregnantWeeksLeft !== undefined) {
      pregnantPairs += 1;
      continue;
    }
    if (mareId) anyMare = true;
    if (stallionId) anyStallion = true;
    if ((mareId || stallionId) && !pairStaffId) startedPairWithoutStaff = true;
    if (mareId && stallionId
      && !isAutoResting(state, mareId) && !isAutoResting(state, stallionId)) {
      completePairs += 1;
      if (!CONFIG.breedingStaffRequired || pairStaffId) activePairs += 1;
      else completePairWithoutStaff = true;
    }
  }
  const missing: string[] = [];
  if (pairs === 0) missing.push("megépített tenyészistálló");
  else {
    if (!anyMare && pregnantPairs === 0) missing.push("kanca");
    if (!anyStallion && completePairs === 0 && pregnantPairs < pairs) missing.push("mén");
    if (CONFIG.breedingStaffRequired
      && (completePairWithoutStaff || (activePairs === 0 && startedPairWithoutStaff))) {
      missing.push("felügyelő");
    }
  }
  return {
    active: activePairs > 0,
    missing, staffId: anyStaffId, completePairs, pregnantPairs,
  };
}

// ── Versenynevezés (díjfoglalással, heti kizárólagossággal) ─────────────────
function refundEntryIfPaid(state: GameState, entry: Entry) {
  if (!entry.feePaid) return;
  const comp = state.competitions.find((c) => c.id === entry.competitionId);
  if (comp) {
    state.money += comp.entryFee;
    state.ledger.unshift({ label: `Nevezési díj visszafizetése: ${comp.name}`, amount: comp.entryFee, when: dateLabel(state) });
  }
  entry.feePaid = false;
}
function maybeChargeEntry(state: GameState, entry: Entry): string | null {
  if (entry.feePaid || !entry.horseId || !entry.staffId) return null;
  const comp = state.competitions.find((c) => c.id === entry.competitionId);
  if (!comp) return "Ez a verseny már nem elérhető.";
  // A nevezési díj hitelre is levonható: mínuszban lévő kasszával is
  // összeállhat a ló–lovas páros, különben a farm nem tudna versenydíjból
  // bevételhez jutni és visszafizetni a tartozást.
  state.money -= comp.entryFee;
  state.ledger.unshift({ label: `Nevezési díj: ${comp.name}`, amount: -comp.entryFee, when: dateLabel(state) });
  entry.feePaid = true;
  state.totalEntries += 1;
  return null;
}
export function removeEntryHorse(state: GameState, horseId: string) {
  const entry = entryOfHorse(state, horseId);
  if (!entry) return;
  refundEntryIfPaid(state, entry);
  entry.horseId = null;
  cleanupEntries(state);
}
export function removeEntryStaff(state: GameState, staffId: string) {
  const entry = entryOfStaff(state, staffId);
  if (!entry) return;
  refundEntryIfPaid(state, entry);
  entry.staffId = null;
  cleanupEntries(state);
}
function cleanupEntries(state: GameState) {
  state.entries = state.entries.filter((e) => e.horseId || e.staffId);
}
function entrySlot(state: GameState, competitionId: string, slot: number): Entry {
  let entry = state.entries.find((e) => e.competitionId === competitionId && e.slot === slot);
  if (!entry) {
    entry = { competitionId, slot, horseId: null, staffId: null, feePaid: false };
    state.entries.push(entry);
  }
  return entry;
}
export function lockedCompetitionMessage(state: GameState, comp: Competition): string | null {
  if (competitionUnlocked(state, comp)) return null;
  if (storyCompetitionTierCap(state) === 0) {
    return "Hivatalos versenyre a történet 5. fejezetétől lehet nevezni — előbb haladj a küldetésekkel.";
  }
  const parts: string[] = [];
  if (!competitionUnlockedForReputation(state.reputation, comp.tier, comp.discipline)) {
    const required = REPUTATION_LEVELS.find(
      (l) => l.level === competitionRequiredRepLevel(comp.tier, comp.discipline),
    );
    const missing = Math.max(0, (required?.threshold ?? 0) - state.reputation);
    parts.push(
      `${required?.threshold ?? "?"} hírnévpont kell (${required?.label ?? "magasabb hírnévszint"}); ` +
      `jelenleg ${state.reputation} pontod van, még ${missing} hiányzik`,
    );
  }
  if (!competitionWinRequirementMet(state, comp.tier, comp.discipline)) {
    const lower = prestigeDef(comp.tier - 1);
    parts.push(
      `legalább egy győzelem kell ${lower.label.toLowerCase()} ` +
      `${disciplineLabel(comp.discipline)} versenyen — a győzelmi feltétel ` +
      `minden versenyszámban külön számít, másik szakág győzelme nem nyitja meg`,
    );
  }
  const reputationNote = parts.length === 1
    && competitionUnlockedForReputation(state.reputation, comp.tier, comp.discipline)
    ? ` A hírneved már elég hozzá (${state.reputation} pont).`
    : "";
  return `Ehhez a versenyhez ${parts.join(", és ")}.${reputationNote}`;
}
export function placeEntryHorse(state: GameState, competitionId: string, slot: number, horseId: string): string | null {
  const horse = state.horses.find((h) => h.id === horseId);
  const comp = state.competitions.find((c) => c.id === competitionId);
  if (!horse || !comp) return "A nevezés nem hajtható végre.";
  const locked = lockedCompetitionMessage(state, comp);
  if (locked) return locked;
  if (slot < 0 || slot >= CONFIG.maxEntriesPerCompetition) return "Egy versenyre legfeljebb három páros nevezhető.";
  if (horse.pregnantWeeksLeft !== null) return `Vemhes kanca nem versenyezhet — az ellésig a tenyészistállóban marad.`;
  if (horse.raisingWeeks > 0) return `${horse.name} még felnevelés alatt áll.`;
  const existing = entryOfHorse(state, horseId);
  if (existing && existing.competitionId === competitionId && existing.slot === slot) return null;
  const entry = entrySlot(state, competitionId, slot);
  const previousHorse = entry.horseId;
  const wasPaid = entry.feePaid;
  if (previousHorse && previousHorse !== horseId) refundEntryIfPaid(state, entry);
  // Érvényes áthelyezés: a korábbi nevezés megszűnik (díj visszafizetve).
  if (existing) removeEntryHorse(state, horseId);
  if (!state.entries.includes(entry)) state.entries.push(entry);
  entry.horseId = horseId;
  const error = maybeChargeEntry(state, entry);
  if (error) {
    // Érvénytelen áthelyezés nem törli a korábbi állapotot.
    entry.horseId = previousHorse;
    entry.feePaid = wasPaid && previousHorse ? wasPaid : entry.feePaid;
    if (existing && existing !== entry) {
      existing.horseId = horseId;
      if (!state.entries.includes(existing)) state.entries.push(existing);
    }
    cleanupEntries(state);
    return error;
  }
  // A nevezés teljes heti beosztás: az épületi feladat megszűnik.
  // (Az automatikus pihenés magától soha nem töröl nevezést; ez kézi döntés.)
  clearHorseTask(state, horseId);
  return null;
}
export function placeEntryStaff(state: GameState, competitionId: string, slot: number, staffId: string): string | null {
  const person = state.staff.find((s) => s.id === staffId);
  const comp = state.competitions.find((c) => c.id === competitionId);
  if (!person || !comp) return "A nevezés nem hajtható végre.";
  const locked = lockedCompetitionMessage(state, comp);
  if (locked) return locked;
  if (person.unavailableWeeks > 0) return `${person.name} ezen a héten nem elérhető.`;
  if (slot < 0 || slot >= CONFIG.maxEntriesPerCompetition) return "Egy versenyre legfeljebb három páros nevezhető.";
  const existing = entryOfStaff(state, staffId);
  if (existing && existing.competitionId === competitionId && existing.slot === slot) return null;
  const entry = entrySlot(state, competitionId, slot);
  const previousStaff = entry.staffId;
  if (previousStaff && previousStaff !== staffId) refundEntryIfPaid(state, entry);
  if (existing) removeEntryStaff(state, staffId);
  if (!state.entries.includes(entry)) state.entries.push(entry);
  entry.staffId = staffId;
  const error = maybeChargeEntry(state, entry);
  if (error) {
    entry.staffId = previousStaff;
    if (existing && existing !== entry) {
      existing.staffId = staffId;
      if (!state.entries.includes(existing)) state.entries.push(existing);
    }
    cleanupEntries(state);
    return error;
  }
  // A versenyzés teljes heti beosztás: az épületi feladat (és a hozzá
  // tartozó lovak beosztása) megszűnik.
  clearStaffTask(state, staffId);
  return null;
}
export function clearEntrySlot(state: GameState, competitionId: string, slot: number) {
  const entry = state.entries.find((e) => e.competitionId === competitionId && e.slot === slot);
  if (!entry) return;
  refundEntryIfPaid(state, entry);
  state.entries = state.entries.filter((e) => e !== entry);
}

/** Betöltéskori rendbetétel: csak érvényes, kizárólagos beosztások maradnak. */
export function normalizeAssignments(state: GameState) {
  const horseIds = new Set(state.horses.map((h) => h.id));
  const staffIds = new Set(state.staff.map((s) => s.id));
  // Duplikált helyek és ismeretlen szereplők kiszűrése.
  const seenHorse = new Set<string>();
  state.horseTasks = state.horseTasks.filter((t) => {
    const key = `${t.building}:${t.slot}`;
    if (!horseIds.has(t.subjectId) || seenHorse.has(key) || seenHorse.has(`h:${t.subjectId}`)) return false;
    seenHorse.add(key); seenHorse.add(`h:${t.subjectId}`);
    return true;
  });
  const seenStaff = new Set<string>();
  state.staffTasks = state.staffTasks.filter((t) => {
    const key = `${t.building}:${t.slot}`;
    if (!staffIds.has(t.subjectId) || seenStaff.has(key) || seenStaff.has(`s:${t.subjectId}`)) return false;
    seenStaff.add(key); seenStaff.add(`s:${t.subjectId}`);
    return true;
  });
  // Érvénytelen helyek (meg nem épített épület, inaktív csoportos lóhely).
  state.staffTasks = state.staffTasks.filter((t) =>
    validateStaffAssignment(state, t.building, t.slot, t.subjectId) === null);
  state.horseTasks = state.horseTasks.filter((t) => {
    const horse = state.horses.find((h) => h.id === t.subjectId);
    if (horse?.pregnantWeeksLeft !== null && t.building === "breeding") return true;
    return validateHorseAssignment(state, t.building, t.slot, t.subjectId) === null;
  });
  // Vemhes kanca mindig a tenyészistállóban foglal helyet.
  for (const horse of state.horses) {
    if (horse.pregnantWeeksLeft === null) continue;
    const task = horseTaskOf(state, horse.id);
    if (task?.building === "breeding"
      && task.slot < breedingPairs(state.buildings.breeding) * 2) continue;
    if (task?.building === "breeding") {
      // Régi, 4. szintű tenyészistálló vemhes kancája: az új, legfeljebb
      // három párhely egyikébe kerül át (szükség esetén nem vemhes kanca
      // helyét veszi át, az felszabadul).
      const pairs = breedingPairs(state.buildings.breeding);
      let placed = false;
      for (let pair = 0; pair < pairs && !placed; pair++) {
        if (!occupantHorse(state, "breeding", pair * 2)) {
          task.slot = pair * 2;
          placed = true;
        }
      }
      if (!placed && pairs > 0) {
        const evicted = occupantHorse(state, "breeding", 0);
        if (evicted && evicted !== horse.id) clearHorseTask(state, evicted, true);
        task.slot = 0;
      }
      continue;
    }
    if (task) clearHorseTask(state, horse.id, true);
    removeEntryHorse(state, horse.id);
    if (state.buildings.breeding >= 1) {
      const pairs = breedingPairs(state.buildings.breeding);
      for (let pair = 0; pair < pairs; pair++) {
        if (!occupantHorse(state, "breeding", pair * 2)) {
          state.horseTasks.push({ subjectId: horse.id, building: "breeding", slot: pair * 2 });
          break;
        }
      }
    }
  }
  // Kizárólagosság: nevezés mellett nem maradhat épületi feladat.
  for (const entry of [...state.entries]) {
    if (entry.horseId) clearHorseTask(state, entry.horseId, true);
    if (entry.staffId) clearStaffTask(state, entry.staffId);
  }
  cleanupEntries(state);
  // Csak érvényes, ismétlődő beosztással rendelkező, nem vemhes ló pihenhet
  // automatikusan; a helye ilyenkor fenntartva marad.
  state.restingHorseIds = [...new Set(state.restingHorseIds ?? [])].filter((horseId) => {
    const horse = state.horses.find((h) => h.id === horseId);
    const task = horseTaskOf(state, horseId);
    return Boolean(horse && task && AUTO_REST_BUILDINGS.includes(task.building)
      && horse.pregnantWeeksLeft === null && !entryOfHorse(state, horseId));
  });
}


// ── Versenyek generálása ─────────────────────────────────────────────────────
export const PRIZE_SHARES = [0.38, 0.22, 0.14, 0.11, 0.08, 0.07];
// Az ellenfélerősség szintenként összenyomott és átfed: a helyi mezőny nem
// nyerhető meg szinte minden alkalommal, egy szinttel feljebb viszont nem
// minden ellenfél sokkal jobb az eggyel alacsonyabb szintnél.
export const TIER_DATA: Record<PrestigeTier, { entryFee: number; prizePool: number; opponentLevel: number; suffix: string }> = {
  1: { entryFee: 90, prizePool: 1500, opponentLevel: 40, suffix: "Helyi Kupa" },
  2: { entryFee: 220, prizePool: 3600, opponentLevel: 50, suffix: "Megyei Bajnokság" },
  3: { entryFee: 380, prizePool: 6500, opponentLevel: 57, suffix: "Állami Bajnokság" },
  4: { entryFee: 650, prizePool: 12000, opponentLevel: 64, suffix: "Regionális Bajnokság" },
  5: { entryFee: 1000, prizePool: 22000, opponentLevel: 71, suffix: "Országos Bajnokság" },
};
export function makeCompetition(discipline: string, tier: PrestigeTier, reputation: number, nameOverride?: string, special?: string): Competition {
  const data = TIER_DATA[tier];
  return {
    id: uid(),
    name: nameOverride ?? `${disciplineLabel(discipline)} – ${pick(TOWN_NAMES)} ${data.suffix}`,
    discipline, tier,
    entryFee: data.entryFee,
    prizePool: Math.round(data.prizePool * (1 + reputation / 500)),
    opponentCount: randInt(5, 8),
    opponentLevel: data.opponentLevel + randInt(-3, 3),
    special,
  };
}
function planFutureEvents(state: GameState) {
  // Időszakos és ritka események előre tervezve: a naptárban is látszanak,
  // visszatérési időkkel, nem teljesen véletlenszerűen. Csak olyan verseny
  // terveződik, amely a jelenlegi hírnévvel és a szakág győzelmi
  // feltételével már elérhető — a rangosabbak a feltételek teljesülése
  // után kerülnek be a naptárba.
  const horizon = state.absWeek + 16;
  let lastPlanned = state.plannedEvents.reduce((m, p) => Math.max(m, p.absWeek), state.absWeek);
  while (lastPlanned < horizon) {
    lastPlanned += randInt(3, 6);
    const repLevel = reputationLevel(state.reputation).level;
    // A történeti zárolás a tervezett eseményekre is vonatkozik.
    const maxTier = Math.min(
      maxCompetitionTierForReputation(state.reputation),
      storyCompetitionTierCap(state),
    );
    if (maxTier < 1) break;
    const pool = DISCIPLINES.filter((d) =>
      d.category === "periodic" && isOfficialDiscipline(d.key) && d.minRepLevel <= repLevel);
    const disc = pick(pool);
    // A tervezett szint nem lehet magasabb annál, mint amit a szakágban
    // elért győzelmek megengednek (megyei időszakos csak helyi győzelemmel).
    const tierCap = Math.min(3, maxTier, highestTierUnlockedByWins(state, disc.key));
    const tier = randInt(1, Math.max(1, tierCap)) as PrestigeTier;
    const special = "Időszakos verseny";
    state.plannedEvents.push({
      absWeek: lastPlanned, discipline: disc.key, tier, special,
      name: `${disc.label} – ${pick(TOWN_NAMES)}`,
    });
  }
  // Bajnokságok minden negyedik hónap W4 hetében — csak elismert istállótól
  // (3. hírnévszint, 80 pont) felfelé, addig nem is jelennek meg a
  // naptárban. A bajnokság presztízse a hírnévszinttel nő: állami,
  // regionális, országos — de csak olyan szakágban, ahol a győzelmi
  // feltétel is teljesül; ha a legmagasabb szintre nincs ilyen szakág,
  // eggyel alacsonyabb szintű bajnokság terveződik.
  if (reputationLevel(state.reputation).level >= 3) {
    const monthsToChampionship = (4 - (state.month % 4)) % 4;
    const champAbsWeek = state.absWeek + monthsToChampionship * 4 + (4 - state.week);
    if (champAbsWeek > state.absWeek && !state.plannedEvents.some((p) => p.absWeek === champAbsWeek && p.special === "Bajnokság")) {
      const maxChampTier = Math.min(
        maxCompetitionTierForReputation(state.reputation),
        storyCompetitionTierCap(state),
      );
      for (let champTier = maxChampTier; champTier >= 3; champTier--) {
        const pool = DISCIPLINES.filter((d) =>
          d.category === "regular"
          && competitionUnlockedForState(state, champTier, d.key));
        if (pool.length === 0) continue;
        const disc = pick(pool);
        state.plannedEvents.push({
          absWeek: champAbsWeek, discipline: disc.key,
          tier: champTier as PrestigeTier, special: "Bajnokság",
          name: `${prestigeDef(champTier).label}: ${disc.label} – ${pick(TOWN_NAMES)}`,
        });
        break;
      }
    }
  }
}
/**
 * Egy heti versenyhely kitöltése rendszeres szakággal. A hely rangja a
 * hírnév alapján jár, de tényleges verseny csak olyan szakágban jelenhet
 * meg, ahol a győzelmi feltétel is teljesül. Ha a hely szintjére nincs
 * ilyen szakág, a helyet eggyel (szükség esetén többel) alacsonyabb szintű
 * verseny tölti ki — lehetőleg olyan szakágban, ahol még nincs győzelem
 * azon a szinten, hogy a játékos megszerezhesse a hiányzó győzelmet.
 * Ugyanaz a szakág–szint páros egy héten nem ismétlődik.
 */
function fillCompetitionSlot(
  state: GameState, slotTier: PrestigeTier, existing: Competition[],
): Competition | null {
  const usedPairs = new Set(existing.map((c) => disciplineTierWinKey(c.discipline, c.tier)));
  const usedDisciplines = new Set(existing.map((c) => c.discipline));
  for (let tier = slotTier; tier >= 1; tier--) {
    const candidates = DISCIPLINES.filter((d) =>
      d.category === "regular"
      && competitionUnlockedForState(state, tier, d.key)
      && !usedPairs.has(disciplineTierWinKey(d.key, tier)));
    if (candidates.length === 0) continue;
    // Előnyben: még nem szereplő szakág, és olyan szakág, ahol ezen a
    // szinten még nincs győzelem (ez visz közelebb a következő szinthez).
    const score = (d: DisciplineDef) =>
      (usedDisciplines.has(d.key) ? 0 : 2)
      + (disciplineTierWinCount(state, d.key, tier) === 0 ? 1 : 0);
    const best = Math.max(...candidates.map(score));
    const disc = pick(candidates.filter((d) => score(d) === best));
    const comp = makeCompetition(disc.key, tier as PrestigeTier, state.reputation);
    comp.isNew = true;
    return comp;
  }
  return null;
}
function generateWeekCompetitions(state: GameState): Competition[] {
  // Kevés, csak erre a hétre szóló verseny: a helyek darabszámát és rangját
  // a hírnév határozza meg, de minden hely csak olyan szakágban jelenhet
  // meg, ahol a győzelmi feltétel is teljesül (lásd fillCompetitionSlot).
  // Egy esedékes időszakos/különleges verseny nem pluszban jön, hanem az
  // egyik heti helyet foglalja el.
  const tiers = [...weeklyCompetitionTiers(state.reputation, storyCompetitionTierCap(state))];
  const due = state.plannedEvents
    .filter((p) => p.absWeek === state.absWeek
      && p.tier <= storyCompetitionTierCap(state)
      && competitionUnlockedForState(state, p.tier, p.discipline))
    .sort((a, b) => b.tier - a.tier);
  state.plannedEvents = state.plannedEvents.filter((p) => p.absWeek > state.absWeek);
  const comps: Competition[] = [];
  const planned = due[0];
  if (planned && tiers.length > 0) {
    const comp = makeCompetition(planned.discipline, planned.tier, state.reputation, planned.name, planned.special);
    comp.isNew = true;
    if (planned.special === "Bajnokság") {
      comp.prizePool = Math.round(comp.prizePool * 1.5);
      comp.entryFee = Math.round(comp.entryFee * 1.15 / 10) * 10;
    }
    comps.push(comp);
    const slotIndex = tiers.indexOf(planned.tier);
    tiers.splice(slotIndex >= 0 ? slotIndex : tiers.length - 1, 1);
  }
  for (const slotTier of tiers) {
    const comp = fillCompetitionSlot(state, slotTier, comps);
    if (comp) comps.push(comp);
  }
  return comps;
}
/**
 * A hírnév alapján járó heti versenyhelyek közül melyek maradnak üresen a
 * meglévő kártyák mellett. Egy kártya a saját szintjével azonos vagy
 * rangosabb helyet tölthet ki (a győzelmi feltétel miatt alacsonyabb
 * szintre csúszott verseny is kitölti a rangosabb helyet), minden kártya
 * pontosan egy helyet.
 */
function unfilledCompetitionSlots(state: GameState, comps: Competition[]): PrestigeTier[] {
  const slots = [...weeklyCompetitionTiers(state.reputation, storyCompetitionTierCap(state))]
    .sort((a, b) => a - b);
  const tiersDesc = comps.map((c) => c.tier).sort((a, b) => b - a);
  for (const tier of tiersDesc) {
    const index = slots.findIndex((slot) => slot >= tier);
    if (index >= 0) slots.splice(index, 1);
  }
  return slots.sort((a, b) => b - a);
}

/**
 * A jobb alsó kártyasor rendbetétele betöltéskor (és hírnévcsökkenéskor):
 * csak az aktuális hét, a hírnévvel és győzelmi feltétellel elérhető és
 * kevés verseny maradhat. A kieső nevezések díját visszafizetjük.
 */
export function normalizeWeeklyCards(state: GameState) {
  state.plannedEvents = (state.plannedEvents ?? []).filter((p) =>
    isOfficialDiscipline(p.discipline)
    && p.absWeek > state.absWeek
    && p.tier <= storyCompetitionTierCap(state)
    && competitionUnlockedForState(state, p.tier, p.discipline));
  const enteredIds = new Set(state.entries.map((e) => e.competitionId));
  const ranked = state.competitions
    .map((comp, index) => ({ comp, index }))
    .filter(({ comp }) => competitionUnlocked(state, comp))
    .sort((a, b) =>
      Number(enteredIds.has(b.comp.id)) - Number(enteredIds.has(a.comp.id))
      || Number(Boolean(b.comp.special)) - Number(Boolean(a.comp.special))
      || a.index - b.index);
  // Helyenkénti kvóta: minden megtartott kártyának jutnia kell egy saját
  // szintjével azonos vagy rangosabb heti helynek, így a kínálat
  // összetétele (a kis versenyekkel együtt) megmarad, és a rangosabb
  // verseny nem szorítja ki az alacsonyabbat.
  const slots = [...weeklyCompetitionTiers(state.reputation, storyCompetitionTierCap(state))]
    .sort((a, b) => a - b);
  const keepIds = new Set<string>();
  for (const { comp } of ranked) {
    const index = slots.findIndex((slot) => slot >= comp.tier);
    if (index < 0) continue;
    slots.splice(index, 1);
    keepIds.add(comp.id);
  }
  for (const entry of state.entries) {
    if (!keepIds.has(entry.competitionId)) refundEntryIfPaid(state, entry);
  }
  state.entries = state.entries.filter((e) => keepIds.has(e.competitionId));
  state.competitions = state.competitions.filter((comp) => keepIds.has(comp.id));
}

/**
 * A heti kínálat kiegészítése a hírnév alapján járó helyekkel. Erre
 * betöltéskor és hét közbeni hírnévszint-lépéskor van szükség: a régi
 * mentésben például csak helyi kártyák szerepelhettek, vagy a magasabb
 * küszöbök és a győzelmi feltétel miatt kieshetett egy kártya. A már
 * meglévő (akár nevezett) kártyák megmaradnak, csak az üres helyek
 * pótlódnak — rangosabb helyre csak győzelmi feltételt teljesítő szakág
 * kerülhet, különben alacsonyabb szintű verseny tölti ki a helyet.
 */
export function ensureWeeklyCompetitionOffer(state: GameState) {
  const cap = storyCompetitionTierCap(state);
  if (cap === 0) return;
  const present = state.competitions.filter((comp) => competitionUnlocked(state, comp));
  for (const slotTier of unfilledCompetitionSlots(state, present)) {
    const comp = fillCompetitionSlot(state, slotTier, state.competitions);
    if (comp) state.competitions.unshift(comp);
  }
}

// ── Újság: piac, álláskeresők, vevők, hírek ─────────────────────────────────
export const BUYER_TEMPLATES: { buyer: string; desc: string; ability: AbilityKey; minValue: number }[] = [
  { buyer: "Willow Bend-i lovasiskola", desc: "Nyugodt, fegyelmezett lovat keresünk tanulók mellé.", ability: "discipline", minValue: 55 },
  { buyer: "Red Mesa ranch", desc: "Erős és kitartó munkalóra van szükségünk a tereléshez.", ability: "strength", minValue: 55 },
  { buyer: "Coyote Wells rodeócsapat", desc: "Gyorsulásban kiváló lovat keresünk hordókerüléshez.", ability: "acceleration", minValue: 58 },
  { buyer: "Prairie Junction postakocsi-társaság", desc: "Állóképes, megbízható lovat vennénk hosszú utakra.", ability: "stamina", minValue: 58 },
  { buyer: "Cedar Flats lovasklub", desc: "Ügyes, fordulékony lovat keresünk díjugratáshoz.", ability: "agility", minValue: 55 },
  { buyer: "Dry Creek versenytársaság", desc: "Sebességben kiemelkedő lovat keresünk, jó árat fizetünk.", ability: "speed", minValue: 60 },
  { buyer: "Fort Laramie seriffhivatala", desc: "Bátor, nyugodt szolgálati lovat keresünk.", ability: "courage", minValue: 55 },
];
function refreshNewspaper(state: GameState) {
  const repLevel = reputationLevel(state.reputation).level;
  state.marketHorses = state.marketHorses.filter((h) => --h.weeksLeft > 0);
  const takenHorseNames = [...state.horses.map((h) => h.name), ...state.marketHorses.map((h) => h.name)];
  while (state.marketHorses.length < 5) {
    const quality = randInt(-3, 6) + (repLevel >= 3 && rand01() < 0.3 ? 5 : 0);
    const horse = generateHorse(undefined, quality, takenHorseNames);
    takenHorseNames.push(horse.name);
    // Az ár zajos: olcsó tehetség és drága, de kifutott ló is előfordulhat.
    const price = Math.round(marketValue(horse) * rand(0.72, 1.32) / 10) * 10;
    state.marketHorses.push({ ...horse, price, weeksLeft: randInt(1, 3) });
  }
  state.candidates = state.candidates.filter((c) => --c.weeksLeft > 0);
  const takenStaffNames = [...state.staff.map((s) => s.name), ...state.candidates.map((s) => s.name)];
  const takenPortraits = [...state.staff.map((s) => s.portrait), ...state.candidates.map((s) => s.portrait)];
  // Álláskeresők hirdetései: mindig több, különböző ember közül választhatsz.
  const seekers = state.candidates.filter((c) => c.source === "ad").length;
  const targetSeekers = seekers < 4 ? 4 : rand01() < 0.5 ? 5 : seekers;
  while (state.candidates.filter((c) => c.source === "ad").length < targetSeekers) {
    const quality = repLevel >= 3 && rand01() < 0.4 ? 1 : 0;
    const person = generateStaff(undefined, quality, takenStaffNames, takenPortraits);
    takenStaffNames.push(person.name);
    takenPortraits.push(person.portrait);
    state.candidates.push({
      ...person, signingFee: Math.round(staffSalary(person.skills) * 1.4),
      weeksLeft: randInt(2, 4), source: "ad",
    });
  }
  state.buyerAds = state.buyerAds.filter((b) => b.expiresAbsWeek > state.absWeek);
  while (state.buyerAds.length < 3) {
    const template = pick(BUYER_TEMPLATES);
    if (state.buyerAds.some((b) => b.buyer === template.buyer)) continue;
    state.buyerAds.push({
      id: uid(), ...template,
      premium: rand(1.25, 1.55),
      expiresAbsWeek: state.absWeek + randInt(2, 4),
    });
  }
}
export function buyerPriceFor(ad: BuyerAd, horse: Horse): number | null {
  if (horse.abilities[ad.ability] < ad.minValue) return null;
  return Math.round(marketValue(horse) * ad.premium / 10) * 10;
}
function addNews(state: GameState, text: string) {
  state.news.unshift({ when: dateLabel(state), text });
  state.news = state.news.slice(0, 24);
}

// ── Történet: fejezetek, párbeszédes jelenetek, célok ──────────────────────
// A történet (story.ts) lineáris: minden fejezet párbeszédes jelenetekkel
// indul, utána játékmeneti cél következik, amely elsősorban a játékos
// tényleges teljesítményéhez kötődik (győzelmek, helyezések, állomány,
// alkalmazottak, épületek, hírnév, presztízsszintek) — nem pusztán az
// eltelt időhöz. Minden küldetést külön kell teljesíteni: a haladás a
// küldetés felvételekor (a fejezet párbeszédeinek lezárásakor) indul
// nulláról, a korábban elért eredmények nem számítanak bele. A
// történeti konfliktusok soha nem veszik el a játékos lovait,
// alkalmazottait, épületeit vagy pénzét; a fejezetek jutalmat adnak.
// A történet befejezése után a játék korlátlanul folytatható.
export function freshStoryState(seed?: Partial<GameState>): StoryState {
  const winsByTier = [0, 0, 0, 0, 0, 0];
  for (const trophy of seed?.farmTrophies ?? []) {
    if (trophy.tier >= 1 && trophy.tier <= 5) winsByTier[trophy.tier] = (winsByTier[trophy.tier] ?? 0) + 1;
  }
  return {
    chapterIndex: 0,
    startedChapterId: null,
    pendingScenes: [],
    completedChapters: [],
    finished: false,
    creditsSeen: false,
    flags: {},
    baseline: {},
    objectiveBaselineChapterId: null,
    objectiveReadyAtWeek: null,
    stats: {
      startsByTier: [0, seed?.totalStarts ?? 0, 0, 0, 0, 0],
      winsByTier,
      podiumsByTier: [0, seed?.podiums ?? 0, 0, 0, 0, 0],
      trainingWeeks: 0,
      prizeMoney: (seed?.horses ?? []).reduce((sum, h) => sum + (h.prizeMoney ?? 0), 0),
      hires: (seed?.staff ?? []).filter((person) => !person.isPlayer).length,
      horsesBought: Math.max(0, (seed?.horses?.length ?? 1) - 1),
      trainHorseWeeks: 0,
      abilityTrainHorseWeeks: 0,
      disciplineTrainHorseWeeks: 0,
      rustyBigPenWeeks: 0,
      jackTrainWeeks: 0,
      employeeTrainWeeks: 0,
      twoHorseTrainWeeks: 0,
      lovardaHorseWeeks: 0,
      regenPairWeeks: 0,
      profitWeeks: 0,
      jackStarts: 0,
      employeeStarts: 0,
      twoHorseCompWeeks: 0,
      employeeTrainJackCompWeeks: 0,
      employeeTrainJackIdleWeeks: 0,
      restingWeeks: 0,
      fitness80Weeks: 0,
      disciplineLastStartWeek: {},
      horseLastStartWeek: {},
    },
    choicesMade: 0,
  };
}
export const currentStoryChapter = (state: GameState): StoryChapter | null =>
  state.story.finished ? null : STORY_CHAPTERS[state.story.chapterIndex] ?? null;
const buildingLevelSum = (state: GameState) =>
  Object.values(state.buildings).reduce((sum, lvl) => sum + lvl, 0);
const tierSum = (arr: number[], fromTier: number) =>
  arr.slice(fromTier).reduce((sum, n) => sum + n, 0);

/** A küldetésfelvételkor rögzítendő számlálók pillanatképe. */
function storyMetricSnapshot(state: GameState): Record<string, number> {
  const { stats } = state.story;
  return {
    trainingWeeks: stats.trainingWeeks,
    trainHorseWeeks: stats.trainHorseWeeks,
    abilityTrainHorseWeeks: stats.abilityTrainHorseWeeks,
    disciplineTrainHorseWeeks: stats.disciplineTrainHorseWeeks,
    rustyBigPenWeeks: stats.rustyBigPenWeeks,
    jackTrainWeeks: stats.jackTrainWeeks,
    employeeTrainWeeks: stats.employeeTrainWeeks,
    twoHorseTrainWeeks: stats.twoHorseTrainWeeks,
    lovardaHorseWeeks: stats.lovardaHorseWeeks,
    regenPairWeeks: stats.regenPairWeeks,
    profitWeeks: stats.profitWeeks,
    jackStarts: stats.jackStarts,
    employeeStarts: stats.employeeStarts,
    twoHorseCompWeeks: stats.twoHorseCompWeeks,
    employeeTrainJackCompWeeks: stats.employeeTrainJackCompWeeks,
    employeeTrainJackIdleWeeks: stats.employeeTrainJackIdleWeeks,
    restingWeeks: stats.restingWeeks,
    fitness80Weeks: stats.fitness80Weeks,
    totalStarts: state.totalStarts,
    totalWins: state.totalWins,
    podiums: state.podiums,
    hires: stats.hires,
    horsesBought: stats.horsesBought,
    buildingLevels: buildingLevelSum(state),
    reputation: state.reputation,
    money: state.money,
    prizeMoney: stats.prizeMoney,
    startsTier2: tierSum(stats.startsByTier, 2),
    startsTier3: tierSum(stats.startsByTier, 3),
    startsTier4: tierSum(stats.startsByTier, 4),
    startsTier5: stats.startsByTier[5] ?? 0,
    podiumsTier2: tierSum(stats.podiumsByTier, 2),
    podiumsTier3: tierSum(stats.podiumsByTier, 3),
    podiumsTier4: tierSum(stats.podiumsByTier, 4),
    winsTier3: tierSum(stats.winsByTier, 3),
    winsTier4: tierSum(stats.winsByTier, 4),
    // A különböző versenyszámok/lovak a küldetés felvétele óta számítanak:
    // a baseline a felvétel hetét rögzíti, és csak az azóta indult
    // versenyszám/ló számít bele.
    distinctDisciplines: distinctSinceBaseline(state, stats.disciplineLastStartWeek),
    distinctHorsesStarted: distinctSinceBaseline(state, stats.horseLastStartWeek),
  };
}

/** Hány különböző kulcs szerepelt a küldetés felvétele óta (a baseline-ban
 *  rögzített héttől kezdve). Baseline nélkül nulla: korábbi eredmény nem
 *  számít bele a küldetésbe. */
function distinctSinceBaseline(
  state: GameState, lastStartWeek: Record<string, number>,
): number {
  const since = state.story.baseline.baselineAbsWeek;
  if (since === undefined) return 0;
  return Object.values(lastStartWeek).filter((week) => week >= since).length;
}

/** Haladás a küldetés felvétele óta. Baseline nélkül nincs haladás:
 *  a korábban elért eredmény soha nem számít bele a küldetésbe. */
function storyDelta(state: GameState, key: string, current: number): number {
  const base = state.story.baseline[key];
  return base === undefined ? 0 : current - base;
}
const storyDeltas = (state: GameState) => {
  const snap = storyMetricSnapshot(state);
  return Object.fromEntries(
    Object.entries(snap).map(([key, value]) => [key, storyDelta(state, key, value)]),
  ) as Record<string, number>;
};

/** A lovak átlagos erőnléte százalékban (ló nélkül 100). */
export const averageFitness = (state: GameState): number =>
  state.horses.length === 0
    ? 100
    : state.horses.reduce((sum, h) => sum + fitnessOf(h), 0) / state.horses.length;

/** Állapothoz kötött küldetésrész aktuális értéke és célja. */
function storyStateValue(
  state: GameState, check: string,
): { current: number; target: number; suffix: string } {
  switch (check) {
    case "money500": return { current: Math.round(state.money), target: 500, suffix: " $" };
    case "money2000": return { current: Math.round(state.money), target: 2000, suffix: " $" };
    case "horses2": return { current: state.horses.length, target: 2, suffix: " ló" };
    case "horses3": return { current: state.horses.length, target: 3, suffix: " ló" };
    case "employees2": return { current: employeeCount(state), target: 2, suffix: " alkalmazott" };
    case "avgFitness80": return { current: Math.round(averageFitness(state)), target: 80, suffix: "%" };
    case "repLevel2": return { current: reputationLevel(state.reputation).level, target: 2, suffix: ". hírnévszint" };
    case "repLevel3": return { current: reputationLevel(state.reputation).level, target: 3, suffix: ". hírnévszint" };
    default: {
      // building:<kulcs>:<szint>, illetve building:smallpenAny:<szint>
      const parts = check.split(":");
      if (parts[0] === "building" && parts[1] && parts[2]) {
        const target = Number(parts[2]) || 1;
        const current = parts[1] === "smallpenAny"
          ? Math.max(state.buildings.smallpen1, state.buildings.smallpen2)
          : state.buildings[parts[1] as BuildingKey] ?? 0;
        return { current, target, suffix: ". szint" };
      }
      return { current: 0, target: 1, suffix: "" };
    }
  }
}

function storyOptionMet(state: GameState, option: ObjectiveOption): boolean {
  switch (option.kind) {
    case "always": return true;
    case "flag": return Boolean(state.story.flags[option.flag]);
    case "state": {
      const { current, target } = storyStateValue(state, option.check);
      return current >= target;
    }
    case "delta": {
      const d = storyDeltas(state);
      return (d[option.metric] ?? 0) >= option.target;
    }
  }
}

const storyOptionsOf = (chapter: StoryChapter): ObjectiveOption[] =>
  "any" in chapter.condition ? chapter.condition.any : chapter.condition.all;

/** A fejezet céljának teljesülése. A számláló-haladás csak a küldetés
 *  felvétele óta számít; az állapothoz kötött cél (pl. épületszint) a
 *  jelenlegi állapotot nézi, de a küldetés ilyenkor is kiíródik, és csak
 *  a következő hét zárásakor zárul le (lásd objectiveReadyAtWeek). */
export function storyConditionMet(state: GameState, chapter: StoryChapter): boolean {
  if (state.story.objectiveBaselineChapterId !== chapter.id) return false;
  const options = storyOptionsOf(chapter);
  return "any" in chapter.condition
    ? options.some((option) => storyOptionMet(state, option))
    : options.every((option) => storyOptionMet(state, option));
}

/** Igaz, ha a cél már a küldetés felvételekor teljesül egy korábban elért
 *  állapot miatt. Ilyenkor a küldetésnek láthatóan ki kell íródnia, és
 *  csak a következő hét zárásakor zárulhat le. Ez nemcsak a tisztán
 *  állapotcélokra vonatkozik: a 27. és 38. fejezetben például a már elért
 *  megyei/állami hírnévszint sem tüntetheti el azonnal a küldetést. */
const storyConditionAlreadyMetFromState = (
  state: GameState,
  chapter: StoryChapter,
): boolean => {
  const options = storyOptionsOf(chapter);
  return options.some((option) => option.kind === "state")
    && storyConditionMet(state, chapter);
};

/** Rövid haladásjelzés az aktuális történeti célhoz. */
export function storyProgressLabel(state: GameState): string {
  const chapter = currentStoryChapter(state);
  if (!chapter) return "A történet véget ért — szabad játék.";
  if (state.story.pendingScenes.length > 0) return "Párbeszéd vár rád.";
  if (state.story.objectiveBaselineChapterId !== chapter.id) {
    return "A küldetés haladása a párbeszéd után indul; korábbi eredmény nem számít bele.";
  }
  const d = storyDeltas(state);
  const part = (option: ObjectiveOption): string => {
    switch (option.kind) {
      case "always": return option.label;
      case "flag":
        return `${option.label}: ${state.story.flags[option.flag] ? 1 : 0}/1`;
      case "state": {
        const { current, target, suffix } = storyStateValue(state, option.check);
        return `${option.label}: ${Math.min(current, target)}/${target}${suffix}`;
      }
      case "delta": {
        const value = Math.min(option.target, Math.max(0, Math.floor(d[option.metric] ?? 0)));
        return `${option.label}: ${value}/${option.target}`;
      }
    }
  };
  const joiner = "any" in chapter.condition ? " · vagy " : " · ";
  return storyOptionsOf(chapter).map(part).join(joiner);
}

function applyStoryChapterStart(state: GameState, chapter: StoryChapter) {
  state.story.startedChapterId = chapter.id;
  state.story.pendingScenes = chapter.scenes.map((scene) => scene.id);
  // A küldetés haladása csak a párbeszédek lezárása után, a küldetés
  // felvételekor indul; addig nincs baseline, így a közben vagy korábban
  // elért eredmény nem számít bele.
  state.story.baseline = {};
  state.story.objectiveBaselineChapterId = null;
  state.story.objectiveReadyAtWeek = null;
}

/** A küldetés felvétele: a fejezet párbeszédeinek lezárása után rögzítjük
 *  a kiinduló számlálókat. Minden küldetést külön kell teljesíteni, a
 *  korábban elért eredmények nem számítanak bele. A felületi jelzőket
 *  (istálló/ház megnyitása) ilyenkor nullázzuk, hogy a megnyitást a
 *  küldetés felvétele után kelljen elvégezni. Ha egy állapothoz kötött
 *  cél (pl. „legyen legalább első szintű cowboybarakkod”) már teljesült,
 *  a küldetés akkor is kiíródik, és csak a következő hét zárásakor
 *  zárul le jutalommal — nem tűnik el azonnal a játékos szeme elől. */
function captureObjectiveBaseline(state: GameState, chapter: StoryChapter) {
  state.story.baseline = storyMetricSnapshot(state);
  state.story.baseline.baselineAbsWeek = state.absWeek;
  state.story.objectiveBaselineChapterId = chapter.id;
  for (const flag of ["viewedRusty", "viewedHouse", "viewedStable", "viewedStableAfterComp"]) {
    state.story.flags[flag] = false;
  }
  state.story.objectiveReadyAtWeek =
    storyConditionAlreadyMetFromState(state, chapter)
      ? state.absWeek + 1
      : null;
  // Ha a küldetés felvétele oldotta fel a versenyeket (5. fejezet), a heti
  // kínálat azonnal megjelenik, nem kell a következő hétig várni a nevezéssel.
  if (state.competitions.length === 0 && storyCompetitionTierCap(state) > 0) {
    state.competitions = generateWeekCompetitions(state);
  }
}

/**
 * A történet léptetése: fejezetindítás (jelenetek sorba állítása), illetve
 * cél teljesülésekor fejezetzárás jutalommal és a következő fejezet
 * indítása. A jelenetek megnézése előtt a cél nem értékelődik ki, így a
 * párbeszédek sorrendje mindig a történet sorrendje. Visszaadja a
 * játékosnak szóló üzeneteket.
 */
export function advanceStory(state: GameState): string[] {
  const messages: string[] = [];
  if (!state.story || state.story.finished) return messages;
  let guard = 0;
  while (guard++ < STORY_CHAPTERS.length + 2) {
    const chapter = STORY_CHAPTERS[state.story.chapterIndex];
    if (!chapter) {
      state.story.finished = true;
      break;
    }
    if (state.story.startedChapterId !== chapter.id) {
      applyStoryChapterStart(state, chapter);
      break; // előbb a jelenetek
    }
    if (state.story.pendingScenes.length > 0) break;
    if (state.story.objectiveBaselineChapterId !== chapter.id) {
      captureObjectiveBaseline(state, chapter);
    }
    if (!storyConditionMet(state, chapter)) break;
    // Már teljesült állapotcél esetén a küldetés a következő hét
    // zárásáig látható marad, csak utána zárul le.
    if (state.story.objectiveReadyAtWeek !== null
      && state.story.objectiveReadyAtWeek !== undefined
      && state.absWeek < state.story.objectiveReadyAtWeek) break;
    // Fejezet teljesítve.
    state.story.completedChapters.push(chapter.id);
    state.story.chapterIndex += 1;
    state.story.startedChapterId = null;
    state.story.objectiveBaselineChapterId = null;
    state.story.objectiveReadyAtWeek = null;
    state.story.baseline = {};
    if (chapter.reward > 0) {
      state.money += chapter.reward;
      state.ledger.unshift({
        label: `Történeti jutalom: ${chapter.label} — ${chapter.title}`,
        amount: chapter.reward, when: dateLabel(state),
      });
      messages.push(`Fejezet teljesítve: ${chapter.label} — ${chapter.title} (+${chapter.reward} $).`);
    } else if (chapter.id !== "prologue") {
      messages.push(`Fejezet teljesítve: ${chapter.label} — ${chapter.title}.`);
    }
    addNews(state, `A Rockridge Ranch története folytatódik: ${chapter.label} — ${chapter.title} teljesítve.`);
    if (state.story.chapterIndex >= STORY_CHAPTERS.length) {
      state.story.finished = true;
      messages.push("A történet véget ért. A Rockridge Ranch a tiéd — a játék szabadon folytatható.");
      break;
    }
    // A következő fejezet jelenetei sorba állnak, de a célja csak a
    // jelenetek megnézése után értékelődik ki.
    const next = STORY_CHAPTERS[state.story.chapterIndex] as StoryChapter;
    applyStoryChapterStart(state, next);
    break;
  }
  return messages;
}

/** Igaz, ha a történet léptethető (nincs várakozó jelenet, a cél teljesült). */
export function storyNeedsAdvance(state: GameState): boolean {
  if (!state.story || state.story.finished) return false;
  if (state.story.pendingScenes.length > 0) return false;
  const chapter = STORY_CHAPTERS[state.story.chapterIndex];
  if (!chapter) return true;
  if (state.story.startedChapterId !== chapter.id) return true;
  if (state.story.objectiveBaselineChapterId !== chapter.id) return true;
  if (!storyConditionMet(state, chapter)) return false;
  // A már teljesült állapotcél a következő hét zárásáig látható marad.
  const readyAt = state.story.objectiveReadyAtWeek;
  return readyAt === null || readyAt === undefined || state.absWeek >= readyAt;
}

/** Egy párbeszédes jelenet lezárása; utána a történet léptethető. */
export function completeStoryScene(state: GameState, sceneId: string): string[] {
  state.story.pendingScenes = state.story.pendingScenes.filter((id) => id !== sceneId);
  return advanceStory(state);
}

/** Történeti jelző beállítása felületi eseményből (pl. istálló megnyitása).
 *  A 17. fejezetben a főistállót a verseny befejezése után kell megnyitni,
 *  ezért a „viewedStableAfterComp” jelző csak akkor áll be, ha a küldetés
 *  felvétele óta már volt hivatalos indulás. */
export function markStoryFlag(state: GameState, flag: string): string[] {
  if (flag === "viewedStable") {
    const d = storyDeltas(state);
    if ((d.totalStarts ?? 0) >= 1 && !state.story.flags.viewedStableAfterComp) {
      state.story.flags.viewedStableAfterComp = true;
    }
  }
  if (state.story.flags[flag]) return advanceStory(state);
  state.story.flags[flag] = true;
  return advanceStory(state);
}

// ── Rivális farmok ───────────────────────────────────────────────────────────
// Nyolc állandó rivális ranch saját lóállománnyal (ranchenként tíz ló) és
// lovasokkal (ranchenként négy). A lovak ugyanazokkal az alapképességekkel,
// a lovasok ugyanazzal a képességrendszerrel rendelkeznek, mint a játékoséi,
// és a teljesítményük ugyanazzal a képlettel számolódik. Nem indul mindenki
// mindenhol: versenyenként ranchenként legfeljebb egy nevezés érkezik, és a
// részvétel valószínűsége a presztízstől, a szakági specializációtól és a
// ranch erősségétől függ. Könnyű versenyre nem a legerősebb lovaikat
// nevezik, de a helyi mezőny sem gyenge: a szintek erőssége átfed, így egy
// szinttel feljebb nem minden ellenfél sokkal jobb.
export const RIVAL_DEFS: { name: string; emblem: string; specialization: string[]; strength: number }[] = [
  { name: "Blackwood Ranch", emblem: "♜", specialization: ["galopp", "sprint", "steeple"], strength: 4 },
  { name: "Prairie Junction Ranch", emblem: "★", specialization: ["jumping", "dressage", "eventing"], strength: 3 },
  { name: "Coyote Wells Ranch", emblem: "⚑", specialization: ["cutting", "cowhorse", "trail"], strength: 2 },
  { name: "Miller Ranch", emblem: "✚", specialization: ["barrel", "pole", "teamroping"], strength: 2 },
  { name: "Red Mesa Ranch", emblem: "✦", specialization: ["barrel", "pole", "lasso"], strength: 1 },
  { name: "Willow Bend Ranch", emblem: "❀", specialization: ["trail", "quarterhorse", "driving"], strength: 1 },
  { name: "Cedar Flats Ranch", emblem: "♟", specialization: ["reining", "trot", "trail"], strength: 0 },
  { name: "Dry Creek Ranch", emblem: "♞", specialization: ["reining", "trail", "endurance"], strength: 0 },
];
/** A rivális lovak célzott átlagos képességszintjei: kezdőtől a kiemelkedőig. */
export const RIVAL_HORSE_TIERS = [26, 30, 34, 38, 42, 46, 50, 55, 60, 66];
function scaleHorseAbilities(horse: Horse, targetAvg: number) {
  for (const k of ABILITY_KEYS) {
    horse.abilities[k] = clamp(Math.round(targetAvg + rand(-11, 11)), 5, 97);
    horse.potential[k] = clamp(horse.abilities[k] + randInt(4, 22), horse.abilities[k], 99);
  }
  Object.assign(horse, unknownPotentialKnowledge(horse.abilities));
}
/** Rivális ló szakági jártassága: a specializációban erős, máshol is van
 *  alapkiképzettsége, így nem a saját számában is versenyképes marad. */
function seedRivalDisciplineXp(horse: Horse, targetAvg: number, specialization: string[]) {
  for (const disc of DISCIPLINE_KEYS) {
    const base = clamp((targetAvg - 26) * 1.15 + rand(-6, 10), 0, 110);
    horse.disciplineXp[disc] = specialization.includes(disc)
      ? clamp(base + 26 + rand(0, 18), 0, 150)
      : base;
  }
}
function makeRivalHorse(
  targetAvg: number, specialization: string[], usedNames: string[],
): Horse {
  const horse = generateHorse(undefined, 0, usedNames);
  usedNames.push(horse.name);
  scaleHorseAbilities(horse, targetAvg);
  horse.fatigue = randInt(4, 26);
  seedRivalDisciplineXp(horse, targetAvg, specialization);
  return horse;
}
function makeRivalRider(
  index: number, strength: number, usedNames: string[],
  usedPortraits: number[] = [], specialization: string[] = [],
): Staff {
  const rider = generateStaff(undefined, 0, usedNames, usedPortraits);
  usedNames.push(rider.name);
  usedPortraits.push(rider.portrait);
  for (const k of SKILL_KEYS) {
    rider.skills[k] = clamp(3 + index + Math.round(strength / 2) + randInt(-1, 1), 1, 10);
  }
  seedRiderDisciplineXp(rider, index, strength, specialization);
  return rider;
}
/** Rivális lovas szakági jártassága: a specializációban erősebb. */
function seedRiderDisciplineXp(
  rider: Staff, index: number, strength: number, specialization: string[],
) {
  for (const key of TRAINABLE_DISCIPLINE_KEYS) {
    const base = clamp(index * 13 + strength * 5 + rand(-4, 8), 0, 95);
    rider.disciplineXp[key] = specialization.includes(key)
      ? clamp(base + 24 + rand(0, 14), 0, 140)
      : base;
  }
}
export function generateRivals(): RivalRanch[] {
  const usedHorseNames: string[] = [];
  const usedStaffNames: string[] = [];
  const usedPortraits: number[] = [];
  return RIVAL_DEFS.map((def) => {
    const horses = RIVAL_HORSE_TIERS.map((base) =>
      makeRivalHorse(base + def.strength, def.specialization, usedHorseNames));
    const riders = [0, 1, 2, 3].map((i) =>
      makeRivalRider(i, def.strength, usedStaffNames, usedPortraits, def.specialization));
    if (def.name === "Blackwood Ranch") {
      // Evelyn Blackwood: a szomszédos ranch tulajdonosa, kiváló és
      // sportszerű lovas — Jack gyerekkori ismerőse, a történet riválisa
      // és későbbi üzlettársa.
      const evelyn = riders[3] as Staff;
      evelyn.name = "Evelyn Blackwood";
      evelyn.gender = "nő";
      evelyn.portrait = 30;
      seedRiderDisciplineXp(evelyn, 3, def.strength, def.specialization);
      evelyn.skills = {
        riding: 8, reflex: 7, precision: 7, balance: 8,
        tactics: 7, teaching: 5, handling: 6, knowledge: 6,
      };
    }
    return { id: uid(), name: def.name, emblem: def.emblem, specialization: def.specialization, horses, riders };
  });
}
/** Betöltéskori rendbetétel: nyolc rivális ranch, mindegyik legalább tíz
 *  lóval és négy lovassal. A meglévő rivális lovak/lovasok megmaradnak,
 *  csak kiegészülnek; a régi nevek az új történethez igazodnak. */
export function ensureRivals(state: GameState) {
  const existing = Array.isArray(state.rivals) ? state.rivals : [];
  const usedHorseNames = existing.flatMap((r) => r.horses.map((h) => h.name));
  const usedStaffNames = existing.flatMap((r) => r.riders.map((r) => r.name));
  const result: RivalRanch[] = [];
  for (const def of RIVAL_DEFS) {
    let ranch = existing.find((r) => r.name === def.name);
    if (!ranch && def.name === "Dry Creek Ranch") {
      // A régi történet Frontier Capital istállója újra Dry Creek Ranch.
      ranch = existing.find((r) => r.name.startsWith("Frontier Capital"));
      if (ranch) {
        ranch.name = def.name;
        ranch.emblem = def.emblem;
        for (const rider of ranch.riders) {
          if (rider.name === "Derek Vane") rider.name = "Cole Bennett";
        }
      }
    }
    if (!ranch && def.name === "Blackwood Ranch") {
      ranch = existing.find((r) => r.name === "Vance Ranch");
      if (ranch) ranch.name = def.name;
    }
    if (!ranch) {
      ranch = {
        id: uid(), name: def.name, emblem: def.emblem,
        specialization: def.specialization, horses: [], riders: [],
      };
    }
    ranch.specialization = def.specialization;
    ranch.emblem = def.emblem;
    // Richard Blackwood helyett Evelyn Blackwood a Blackwood Ranch
    // legjobb lovasa.
    if (def.name === "Blackwood Ranch") {
      const richard = ranch.riders.find((r) => r.name === "Richard Blackwood");
      if (richard && !ranch.riders.some((r) => r.name === "Evelyn Blackwood")) {
        richard.name = "Evelyn Blackwood";
        richard.gender = "nő";
        richard.portrait = 30;
        richard.skills = {
          riding: Math.max(richard.skills.riding, 8),
          reflex: Math.max(richard.skills.reflex, 7),
          precision: Math.max(richard.skills.precision, 7),
          balance: Math.max(richard.skills.balance, 8),
          tactics: Math.max(richard.skills.tactics, 7),
          teaching: richard.skills.teaching,
          handling: richard.skills.handling,
          knowledge: richard.skills.knowledge,
        };
      }
    }
    while (ranch.horses.length < RIVAL_HORSE_TIERS.length) {
      const base = RIVAL_HORSE_TIERS[ranch.horses.length] ?? 42;
      ranch.horses.push(makeRivalHorse(base + def.strength, def.specialization, usedHorseNames));
    }
    // A régi mentések rivális lovai is kapnak alapkiképzettséget minden
    // szakágban, hogy ne csak a specializációjukban legyenek versenyképesek.
    for (const horse of ranch.horses) {
      const avg = ABILITY_KEYS.reduce((s, k) => s + horse.abilities[k], 0) / ABILITY_KEYS.length;
      const hasBase = DISCIPLINE_KEYS.some(
        (disc) => !def.specialization.includes(disc) && (horse.disciplineXp[disc] ?? 0) > 0);
      if (!hasBase) seedRivalDisciplineXp(horse, avg, def.specialization);
    }
    const usedRivalPortraits = result.flatMap((r) => r.riders.map((x) => x.portrait));
    for (const rider of ranch.riders) usedRivalPortraits.push(rider.portrait);
    while (ranch.riders.length < 4) {
      ranch.riders.push(makeRivalRider(
        ranch.riders.length, def.strength, usedStaffNames, usedRivalPortraits, def.specialization));
    }
    // Régi mentések rivális lovasai is kapnak szakági jártasságot.
    ranch.riders.forEach((rider, index) => {
      rider.disciplineXp = normalizeDisciplineXp(rider.disciplineXp);
      if (TRAINABLE_DISCIPLINE_KEYS.every((key) => (rider.disciplineXp[key] ?? 0) === 0)) {
        seedRiderDisciplineXp(rider, index, def.strength, def.specialization);
      }
    });
    result.push(ranch);
  }
  state.rivals = result;
}
export interface RivalEntry {
  ranch: RivalRanch; horse: Horse; rider: Staff;
}
/**
 * Rivális nevezések egy versenyre. Nem indul mindenki mindenhol:
 * ranchenként legfeljebb egy nevezés, a részvétel esélye a presztízstől,
 * a szakági specializációtól és a ranch erősségétől függ. A nevezett ló
 * erőssége a szint célértéke körül szóródik, így a szintek átfednek:
 * egy szinttel feljebb nem minden ellenfél sokkal jobb, a helyi mezőny
 * viszont nem nyerhető meg szinte minden alkalommal és minden lóval.
 * A játékos fejlődése nem erősíti őket automatikusan.
 */
export function selectRivalEntries(
  state: GameState, comp: Competition, usedHorseIds: Set<string>,
  usedRiderIds: Set<string> = new Set(),
): RivalEntry[] {
  // Szintenkénti célzott lóerősség: összenyomott, átfedő sávok.
  const targetAvg = { 1: 40, 2: 50, 3: 57, 4: 64, 5: 71 }[comp.tier];
  const baseParticipation = { 1: 0.55, 2: 0.65, 3: 0.75, 4: 0.85, 5: 0.95 }[comp.tier];
  const entries: RivalEntry[] = [];
  const strengthOf = (ranch: RivalRanch) =>
    RIVAL_DEFS.find((d) => d.name === ranch.name)?.strength ?? 1;
  const tryEnter = (ranch: RivalRanch): boolean => {
    if (entries.some((e) => e.ranch.id === ranch.id)) return false;
    const available = ranch.horses.filter((h) => !usedHorseIds.has(h.id));
    if (available.length === 0) return false;
    const specialized = ranch.specialization.includes(comp.discipline);
    // A nevezett ló célértéke ±6 pontot szóródik a szint körül.
    const target = targetAvg + rand(-6, 6) + (specialized ? 2 : 0);
    const scored = available
      .map((horse) => ({
        horse,
        distance: Math.abs(horseDisciplineScore(horse, comp.discipline) - target)
          + rand(0, 6),
      }))
      .sort((a, b) => a.distance - b.distance);
    const chosen = scored[0]?.horse;
    if (!chosen) return false;
    const riderPool = ranch.riders.filter((r) => !usedRiderIds.has(r.id));
    if (riderPool.length === 0) return false;
    // Helyi versenyre a gyengébb, rangosra az erősebb lovas ül fel.
    const sorted = [...riderPool].sort((a, b) =>
      riderDisciplineScore(a, comp.discipline) - riderDisciplineScore(b, comp.discipline));
    const riderIndex = comp.tier === 1 ? 0
      : comp.tier === 2 ? Math.min(1, sorted.length - 1)
      : comp.tier === 3 ? Math.min(2, sorted.length - 1)
      : sorted.length - 1;
    const rider = sorted[riderIndex];
    if (!rider) return false;
    usedHorseIds.add(chosen.id);
    usedRiderIds.add(rider.id);
    entries.push({ ranch, horse: chosen, rider });
    return true;
  };
  for (const ranch of shuffle(state.rivals)) {
    if (entries.length >= comp.opponentCount) break;
    const specialized = ranch.specialization.includes(comp.discipline);
    let chance = baseParticipation + (specialized ? 0.15 : 0);
    // Az erős ranchok a helyi versenyeket gyakran kihagyják, a rangosokra
    // viszont szinte mindig beneveznek.
    if (comp.tier === 1) chance -= strengthOf(ranch) * 0.06;
    if (comp.tier >= 4) chance += strengthOf(ranch) * 0.02;
    if (rand01() < clamp(chance, 0.15, 0.98)) tryEnter(ranch);
  }
  // A mezőny ne legyen túl kicsi: legalább négy ellenfél mindig indul.
  const minimumField = Math.min(4, comp.opponentCount);
  for (const ranch of shuffle(state.rivals)) {
    if (entries.length >= minimumField) break;
    tryEnter(ranch);
  }
  return entries;
}

// ── Lovak eladása: azonnali eladás és újsághirdetés ─────────────────────────
export const OFFER_BUYERS = [
  "Willow Bend-i lovasiskola", "Red Mesa ranch", "Coyote Wells rodeócsapat",
  "Cedar Flats lovasklub", "Dry Creek versenytársaság", "egy környékbeli gazda",
  "Prairie Junction postakocsi-társaság", "egy vándor lókereskedő",
];
export const listingOfHorse = (state: GameState, horseId: string) =>
  state.saleListings.find((l) => l.horseId === horseId) ?? null;
/** Központi eladás: beosztások, nevezések és hirdetés törlése, pénz jóváírása. */
export function sellHorse(state: GameState, horseId: string, amount: number, label: string): string {
  const horse = state.horses.find((h) => h.id === horseId);
  if (!horse) return "!Ez a ló már nincs a birtokon.";
  const lock = storyLockMessage(state, "sellHorse");
  if (lock) return `!${lock}`;
  if (horse.pregnantWeeksLeft !== null) {
    return `!${horse.name} vemhes, és az ellésig a tenyészistállóban marad — addig nem adható el.`;
  }
  state.horses = state.horses.filter((h) => h.id !== horseId);
  state.restingHorseIds = state.restingHorseIds.filter((id) => id !== horseId);
  clearHorseTask(state, horseId, true);
  removeEntryHorse(state, horseId);
  state.saleListings = state.saleListings.filter((l) => l.horseId !== horseId);
  state.money += amount;
  state.ledger.unshift({ label, amount, when: dateLabel(state) });
  return `${horse.name} új gazdához került ${amount} $-ért. A beosztása, nevezése és hirdetése megszűnt.`;
}
export function instantSellHorse(state: GameState, horseId: string): string {
  const horse = state.horses.find((h) => h.id === horseId);
  if (!horse) return "!Ez a ló már nincs a birtokon.";
  return sellHorse(state, horseId, instantSellPrice(horse), `Azonnali lóeladás: ${horse.name}`);
}
/** Hirdetés feladása: több ajánlat érkezik 0–4 héten belül, a piaci érték 65–85%-áért. */
export function listHorseForSale(
  state: GameState, horseId: string, bypassStoryLock = false,
): string {
  const horse = state.horses.find((h) => h.id === horseId);
  if (!horse) return "!Ez a ló nincs a birtokon.";
  const lock = bypassStoryLock ? null : storyLockMessage(state, "sellHorse");
  if (lock) return `!${lock}`;
  if (horse.pregnantWeeksLeft !== null) return `!${horse.name} vemhes — az ellésig nem hirdethető meg.`;
  if (listingOfHorse(state, horseId)) return `!${horse.name} már meg van hirdetve.`;
  const value = marketValue(horse);
  const delays = shuffle([0, 1, 2, 3, 4]).slice(0, CONFIG.offersPerListing).sort((a, b) => a - b);
  const offers: SaleOffer[] = delays.map((delay) => ({
    id: uid(),
    buyer: pick(OFFER_BUYERS),
    amount: Math.round(value * rand(CONFIG.offerRateMin, CONFIG.offerRateMax) / 10) * 10,
    arrivesAbsWeek: state.absWeek + delay,
    notified: delay === 0,
    rejected: false,
  }));
  state.saleListings.push({ id: uid(), horseId, listedAbsWeek: state.absWeek, offers });
  horse.listed = true;
  return `Hirdetést adtál fel ${horse.name} lóra az újságban — 0–4 héten belül ajánlatok érkeznek.`;
}
export function withdrawSaleListing(state: GameState, horseId: string): string {
  state.saleListings = state.saleListings.filter((l) => l.horseId !== horseId);
  const horse = state.horses.find((h) => h.id === horseId);
  if (horse) horse.listed = false;
  return "A hirdetést visszavontad.";
}
export function arrivedOffers(state: GameState, listing: SaleListing): SaleOffer[] {
  return listing.offers.filter((o) => !o.rejected && o.arrivesAbsWeek <= state.absWeek);
}
export function acceptSaleOffer(state: GameState, listingId: string, offerId: string): string {
  const listing = state.saleListings.find((l) => l.id === listingId);
  const offer = listing?.offers.find((o) => o.id === offerId);
  const horse = listing ? state.horses.find((h) => h.id === listing.horseId) : null;
  if (!listing || !offer || !horse) return "!Ez az ajánlat már nem elérhető.";
  if (offer.rejected || offer.arrivesAbsWeek > state.absWeek) return "!Ez az ajánlat még nem érkezett meg, vagy már elutasítottad.";
  return sellHorse(state, horse.id, offer.amount, `Lóeladás hirdetés alapján: ${horse.name} (${offer.buyer})`);
}
export function rejectSaleOffer(state: GameState, listingId: string, offerId: string) {
  const offer = state.saleListings.find((l) => l.id === listingId)?.offers.find((o) => o.id === offerId);
  if (offer) offer.rejected = true;
}

// ── Alkalmazottak felvétele és elbocsátása ──────────────────────────────────
export function hireCandidate(state: GameState, candidateId: string): string {
  const idx = state.candidates.findIndex((c) => c.id === candidateId);
  const found = state.candidates[idx];
  if (!found) return "!Ez a jelentkező már nem elérhető.";
  // Alkalmazott csak a 11. fejezettől vehető fel, amikor Earl kiadja a feladatot.
  const lock = storyLockMessage(state, "hire");
  if (lock) return `!${lock}`;
  if (state.buildings.bunkhouse < 1) {
    return "!Alkalmazott csak akkor vehető fel, ha a cowboybarakk megépült — a tulajdonosi ház épületáttekintőjében építheted meg.";
  }
  if (!hasBunkRoom(state)) return "!A cowboybarakk tele van — bővítsd a férőhelyet.";
  if (state.money < found.signingFee) return "!Nincs elég pénz a felvételi díjra.";
  const { signingFee, weeksLeft, source, isNew, ...hired } = found;
  void weeksLeft; void source; void isNew;
  state.candidates.splice(idx, 1);
  state.staff.push(hired);
  if (state.story) state.story.stats.hires += 1;
  state.money -= signingFee;
  state.ledger.unshift({ label: `Felvétel: ${hired.name}`, amount: -signingFee, when: dateLabel(state) });
  return `${hired.name} csatlakozott a csapathoz.`;
}
export function rejectCandidate(state: GameState, candidateId: string): string {
  const person = state.candidates.find((c) => c.id === candidateId);
  state.candidates = state.candidates.filter((c) => c.id !== candidateId);
  return person ? `${person.name} jelentkezését elutasítottad.` : "!Ez a jelentkező már nem elérhető.";
}
export function fireStaff(state: GameState, staffId: string): string {
  const person = state.staff.find((s) => s.id === staffId);
  if (!person) return "!Ez az alkalmazott nincs a birtokon.";
  if (person.isPlayer) return "!A tulajdonos nem bocsátható el.";
  clearStaffTask(state, staffId); // a hozzá tartozó lóhelyek deaktiválódnak
  removeEntryStaff(state, staffId);
  state.staff = state.staff.filter((s) => s.id !== staffId);
  return `${person.name} elköszönt a birtoktól; a beosztásai megszűntek.`;
}
export function postJobAd(state: GameState): string {
  const lock = storyLockMessage(state, "jobAd");
  if (lock) return `!${lock}`;
  if (state.jobAdActive) return "!Már van aktív álláshirdetésed az újságban.";
  if (state.money < CONFIG.jobAdCost) return `!Nincs elég pénz az álláshirdetésre (${CONFIG.jobAdCost} $).`;
  state.money -= CONFIG.jobAdCost;
  state.jobAdActive = true;
  state.ledger.unshift({ label: "Álláshirdetés az újságban", amount: -CONFIG.jobAdCost, when: dateLabel(state) });
  return "Álláshirdetést adtál fel az újságban — időnként jelentkezők érkezhetnek.";
}
export function withdrawJobAd(state: GameState): string {
  state.jobAdActive = false;
  return "Az álláshirdetést visszavontad.";
}
/** Aktív hirdetés esetén időnként új jelentkező érkezik (nem garantált). */
export function maybeGenerateApplicant(state: GameState): string | null {
  if (!state.jobAdActive) return null;
  if (rand01() >= CONFIG.jobApplicantChancePerWeek) return null;
  const repLevel = reputationLevel(state.reputation).level;
  const quality = repLevel >= 3 && rand01() < 0.4 ? 1 : 0;
  const taken = [...state.staff.map((s) => s.name), ...state.candidates.map((s) => s.name)];
  const takenPortraits = [...state.staff.map((s) => s.portrait), ...state.candidates.map((s) => s.portrait)];
  const person = generateStaff(undefined, quality, taken, takenPortraits);
  state.candidates.unshift({
    ...person,
    signingFee: Math.round(staffSalary(person.skills) * 1.2),
    weeksLeft: 3,
    source: "application",
    isNew: true,
  });
  return `Új jelentkező érkezett az álláshirdetésedre: ${person.name} — az újságban megnézheted.`;
}

// ── Véletlenszerű események ──────────────────────────────────────────────────
// Teljesen külön a hivatalos versenyektől: nem szerepelnek a naptárban, a hét
// bármely pillanatában felugró ablakkal jelentkeznek, és kivételek a heti
// beosztási kizárólagosság alól — a résztvevők normál beosztása megmarad.
export function generateRandomEvent(state: GameState): RandomEvent {
  const repLevel = reputationLevel(state.reputation).level;
  const base = {
    id: uid(), horseId: null, staffId: null,
    createdAbsWeek: state.absWeek, money: 0, reputation: 0, fatigueCost: 0, xp: 0,
    needsHorse: false, needsStaff: false,
    completeLabel: "Teljesítem", skipLabel: "Kihagyom",
  };
  // A csak eseményként tartott lovas dolgok (lovasíjászat, vándorcirkusz,
  // rendőrségi vizsga…) kizárólag itt, véletlenszerű eseményként jelennek
  // meg — hivatalos verseny és szakági képzettség nem tartozik hozzájuk.
  const eligibleEvents = EVENT_DISCIPLINES.filter((d) =>
    d.minRepLevel <= repLevel
    && state.horses.length > 0
    // Rendőrségi ajánlatot csak akkor kaphatsz, ha már el is adhatsz lovat.
    && (d.kind !== "event-police" || !storyLockMessage(state, "sellHorse")));
  if (eligibleEvents.length > 0 && rand01() < 0.55) {
    const def = pick(eligibleEvents);
    const appearance = def.kind === "event-appearance";
    const police = def.kind === "event-police";
    return {
      ...base,
      kind: `discipline-event:${def.key}`,
      discipline: def.key,
      icon: def.icon,
      title: def.label,
      body: def.desc + (appearance
        ? " Húzz ide egy lovat és egy embert — a heti beosztásuk ettől nem változik."
        : police
          ? " Húzz ide egy lovat a vizsgára — ember nem kell hozzá, a heti beosztása nem változik."
          : " Húzz ide egy lovat — ember nem kell hozzá, a heti beosztása nem változik."),
      needsHorse: true,
      needsStaff: appearance,
      money: def.eventReward ?? 0,
      reputation: def.eventReputation ?? 0,
      fatigueCost: def.fatigue,
      xp: appearance ? 14 : 0,
      completeLabel: appearance ? "Megjelenünk" : police ? "Elküldöm a vizsgára" : "Elküldöm a lovat",
    };
  }
  const kinds = [
    "festival", "neighbor", "discount", "horseOffer",
    "staffOffer", "expense", "calm",
    ...(state.staff.some((person) => !person.isPlayer) ? ["rival"] as const : []),
  ] as const;
  const kind = pick(kinds);
  switch (kind) {
    case "festival":
      return { ...base, kind, icon: "⚑", title: "Helyi lovasrendezvény", needsHorse: true, needsStaff: true,
        body: `${pick(TOWN_NAMES)} falunapot tart, és most kérik fel a birtokodat bemutató lovaglásra. Húzz ide egy lovat és egy embert — a heti beosztásuk ettől nem változik.`,
        money: 350, reputation: 4, fatigueCost: 10, xp: 14 };
    case "neighbor":
      return { ...base, kind, icon: "✉", title: "Szomszéd kérése", needsStaff: true,
        body: "A szomszéd ranch tulajdonosa segítséget kér a karámjavításhoz, cserébe fizet érte. Küldj valakit segíteni.",
        money: 520, xp: 16 };
    case "discount":
      return { ...base, kind, icon: "⚒", title: "Kedvezményes építkezés",
        body: "Egy helyi ácsbrigád épp ráér, és 25% kedvezményt ad a következő építkezésre vagy fejlesztésre, ha most lekötöd őket.",
        completeLabel: "Lekötöm a kedvezményt" };
    case "horseOffer":
      return { ...base, kind, icon: "♞", title: "Különleges lóajánlat",
        body: "Egy környékbeli tenyésztő ígéretes lovat kínál kedvező áron — felkerül az újság eladó lovai közé.",
        completeLabel: "Megnézem az újságban" };
    case "staffOffer":
      return { ...base, kind, icon: "♠", title: "Ígéretes alkalmazott jelentkezik",
        body: "Tapasztalt lovasember kopogtat a kapun munkát keresve. Az újság álláskeresői között találod.",
        completeLabel: "Megnézem a jelentkezőt" };
    case "expense":
      return { ...base, kind, icon: "⚠", title: "Váratlan kiadás",
        body: "A kút szivattyúja elromlott. Megjavíttatod most, vagy halogatod a javítást?",
        completeLabel: "Megjavíttatom (−450 $)", skipLabel: "Halogatom (−2 hírnév)", money: -450 };
    case "rival": {
      const best = [...state.staff].filter((person) => !person.isPlayer).sort((a, b) =>
        SKILL_KEYS.reduce((sum, k) => sum + b.skills[k], 0) - SKILL_KEYS.reduce((sum, k) => sum + a.skills[k], 0))[0];
      return { ...base, kind, icon: "✉", title: "A rivális ajánlata",
        body: `A Frontier Capital megpróbálja elcsábítani ${best?.name ?? "az egyik alkalmazottadat"} magasabb fizetéssel. Marasztaló bónusszal tarthatod itt, különben egy hétig bizonytalan lesz a munkája. A tulajdonost nem csábíthatja el.`,
        completeLabel: "Marasztaló bónusz (−500 $)", skipLabel: "Bízom benne", money: -500 };
    }
    default:
      return { ...base, kind: "calm", icon: "❀", title: "Nyugodt nap a birtokon",
        body: "Friss széna érkezett, a lovak jó kedvűek, a legelő zöldell. Minden ló egy kicsit kipihentebb lett.",
        completeLabel: "Örülünk neki", fatigueCost: -12 };
  }
}
/** Eseményló várható esélye szövegesen és százalékban: csak a ló
 *  képességei és erőnléte számít, szakági képzettség nem. */
export function eventHorseOutlook(
  event: RandomEvent, horse: Horse,
): { label: string; chance: number } | null {
  if (!event.discipline) return null;
  const def = disciplineDef(event.discipline);
  if (def.kind === "event-appearance") return { label: "a megjelenésért jár a díj", chance: 1 };
  const score = horseDisciplineScore(horse, def.key) - horse.fatigue * 0.04;
  const threshold = def.eventThreshold ?? 42;
  const chance = clamp(1 / (1 + Math.exp(-(score - threshold) / 4)), 0.03, 0.97);
  const label = chance >= 0.75 ? "kiváló esély"
    : chance >= 0.55 ? "jó esély"
    : chance >= 0.35 ? "közepes esély" : "kicsi esély";
  return { label, chance };
}
/** Az esemény teljesítése; a normál heti beosztások változatlanok maradnak. */
export function applyRandomEvent(state: GameState, event: RandomEvent): string {
  if (event.needsHorse && !event.horseId) return "Előbb húzz egy lovat az eseményablakba.";
  if (event.needsStaff && !event.staffId) return "Előbb húzz egy embert az eseményablakba.";
  const horse = event.horseId ? state.horses.find((h) => h.id === event.horseId) : null;
  const person = event.staffId ? state.staff.find((s) => s.id === event.staffId) : null;
  if (event.needsHorse && !horse) return "Ez a ló nincs a birtokon.";
  if (event.needsStaff && !person) return "Ez az ember nincs a birtokon.";
  state.randomEvent = null;
  const lines: string[] = [];
  if (event.kind === "discount") {
    state.discount = Math.max(state.discount, 0.25);
    return "A következő építkezés vagy fejlesztés 25%-kal olcsóbb lesz.";
  }
  if (event.kind === "horseOffer") {
    const offered = generateHorse(undefined, randInt(5, 10), state.horses.map((h) => h.name));
    state.marketHorses.unshift({ ...offered, price: Math.round(marketValue(offered) * 0.62 / 10) * 10, weeksLeft: 2 });
    return `${offered.name} felkerült az újságba kedvező áron.`;
  }
  if (event.kind === "staffOffer") {
    const applicant = generateStaff(undefined, 1,
      [...state.staff.map((s) => s.name), ...state.candidates.map((s) => s.name)],
      [...state.staff.map((s) => s.portrait), ...state.candidates.map((s) => s.portrait)]);
    state.candidates.unshift({
      ...applicant, signingFee: Math.round(staffSalary(applicant.skills) * 1.1),
      weeksLeft: 2, source: "ad", isNew: true,
    });
    return `${applicant.name} jelentkezett — az újságban felveheted, ha a cowboybarakkban van hely.`;
  }
  if (event.discipline && horse) {
    const def = disciplineDef(event.discipline);
    const lines: string[] = [];
    horse.fatigue = clamp(horse.fatigue + def.fatigue, 0, 100);
    if (def.kind === "event-appearance") {
      // Semmilyen képesség nem számít: a megjelenésért jár a díj.
      state.money += def.eventReward ?? 0;
      state.ledger.unshift({ label: def.label, amount: def.eventReward ?? 0, when: dateLabel(state) });
      state.reputation += def.eventReputation ?? 0;
      ensureWeeklyCompetitionOffer(state);
      lines.push(`+${def.eventReward ?? 0} $`, `hírnév +${def.eventReputation ?? 0}`);
      if (person) {
        const xpLines: string[] = [];
        gainStaffXp(person, event.xp, xpLines);
        lines.push(`${person.name} +${event.xp} XP`, ...xpLines);
      }
      lines.push(`${horse.name} erőnléte ${fitnessOf(horse)}%`);
      const restLines: string[] = [];
      evaluateAutoRest(state, restLines, "start");
      lines.push(...restLines);
      return `${def.label}: megjelentetek, a díj a tiétek. ${lines.join(" · ")}.`;
    }
    // Lovasíjászat, lovastorna, trükklovaglás, pólótorna, súlyhúzás és a
    // rendőrségi vizsga: csak a ló képességei döntenek, szakági
    // képzettség és a mi embereink tudása nem számít.
    const score = horseDisciplineScore(horse, def.key) - horse.fatigue * 0.04 + rand(-8, 8);
    const threshold = def.eventThreshold ?? 42;
    const success = score >= threshold;
    const exceptional = score >= threshold + 12;
    if (def.kind === "event-police") {
      if (!success) {
        return `${horse.name} nem ment át a rendőrségi alkalmassági vizsgán — a seriff hivatala ezúttal nem tett ajánlatot. Erőnléte ${fitnessOf(horse)}%.`;
      }
      // Siker esetén nem pénzdíj jár, hanem vételi ajánlat a piaci érték
      // másfélszereséért, amelyet elfogadhatsz vagy elutasíthatsz.
      const amount = Math.round(marketValue(horse) * 1.5 / 10) * 10;
      const offer: SaleOffer = {
        id: uid(), buyer: "Fort Laramie seriffhivatala", amount,
        arrivesAbsWeek: state.absWeek, notified: true, rejected: false,
      };
      const listing = listingOfHorse(state, horse.id);
      if (listing) listing.offers.unshift(offer);
      else {
        state.saleListings.push({
          id: uid(), horseId: horse.id, listedAbsWeek: state.absWeek, offers: [offer],
        });
        horse.listed = true;
      }
      state.reputation += 3;
      ensureWeeklyCompetitionOffer(state);
      addNews(state, `${horse.name} átment a rendőrségi alkalmassági vizsgán; a seriff hivatala ${amount} $-t ajánlott érte.`);
      return `${horse.name} átment a rendőrségi alkalmassági vizsgán! A seriff hivatala vételi ajánlatot tett: ${amount} $ (a piaci érték másfélszerese). A főistállóban vagy az újságban elfogadhatod vagy elutasíthatod. Hírnév +3.`;
    }
    if (success) {
      const reward = Math.round((def.eventReward ?? 0) * (exceptional ? 1.5 : 1));
      const rep = (def.eventReputation ?? 0) + (exceptional ? 2 : 0);
      state.money += reward;
      state.ledger.unshift({ label: def.label, amount: reward, when: dateLabel(state) });
      state.reputation += rep;
      ensureWeeklyCompetitionOffer(state);
      const restLines: string[] = [];
      evaluateAutoRest(state, restLines, "start");
      return `${def.label}: ${horse.name} ${exceptional ? "kiemelkedően szerepelt" : "jól szerepelt"}! +${reward} $ · hírnév +${rep} · erőnléte ${fitnessOf(horse)}%.${restLines.length ? ` ${restLines.join(" ")}` : ""}`;
    }
    const consolation = Math.round((def.eventReward ?? 0) * 0.2 / 10) * 10;
    state.money += consolation;
    state.ledger.unshift({ label: `${def.label} (költségtérítés)`, amount: consolation, when: dateLabel(state) });
    return `${def.label}: ${horse.name} ezúttal nem érte el a mércét — a szervezők ${consolation} $ költségtérítést adtak. Erőnléte ${fitnessOf(horse)}%.`;
  }
  if (event.kind === "calm") {
    for (const h of state.horses) h.fatigue = clamp(h.fatigue + event.fatigueCost, 0, 100);
    return "Minden ló erőnléte javult.";
  }
  if (event.money !== 0) {
    state.money += event.money;
    state.ledger.unshift({ label: event.title, amount: event.money, when: dateLabel(state) });
    lines.push(event.money > 0 ? `+${event.money} $` : `${event.money} $`);
  }
  if (event.reputation !== 0) {
    state.reputation = Math.max(0, state.reputation + event.reputation);
    ensureWeeklyCompetitionOffer(state);
    lines.push(`hírnév +${event.reputation}`);
  }
  if (horse && event.fatigueCost !== 0) {
    horse.fatigue = clamp(horse.fatigue + event.fatigueCost, 0, 100);
    lines.push(`${horse.name} erőnléte ${fitnessOf(horse)}%`);
  }
  if (person && event.xp > 0) {
    const xpLines: string[] = [];
    gainStaffXp(person, event.xp, xpLines);
    lines.push(`${person.name} +${event.xp} XP`);
    lines.push(...xpLines);
  }
  // Az azonnali erőnlét-változás az automatikus pihenést is azonnal
  // kiválthatja; a normál heti beosztás ettől nem változik, és az esemény
  // hatásait a hétváltás nem dolgozza fel újra.
  const restLines: string[] = [];
  evaluateAutoRest(state, restLines, "start");
  lines.push(...restLines);
  return lines.length ? `Esemény teljesítve: ${lines.join(" · ")}.` : "Esemény teljesítve.";
}
export function skipRandomEvent(state: GameState, event: RandomEvent): string {
  state.randomEvent = null;
  if (event.kind === "expense") {
    state.reputation = Math.max(0, state.reputation - 2);
    normalizeWeeklyCards(state);
    return "A javítás halasztása ártott a farm hírének (−2 hírnév).";
  }
  if (event.kind === "rival") {
    const best = [...state.staff].filter((p) => !p.isPlayer).sort((a, b) =>
      SKILL_KEYS.reduce((s, k) => s + b.skills[k], 0) - SKILL_KEYS.reduce((s, k) => s + a.skills[k], 0))[0];
    if (best && rand01() < 0.55) {
      best.unavailableWeeks = 1;
      clearStaffTask(state, best.id);
      removeEntryStaff(state, best.id);
      return `${best.name} egy hétig nem elérhető — a Frontier ajánlatán gondolkodik, de nem hagy el titeket.`;
    }
    return "A hűség győzött: senki nem megy sehova.";
  }
  return "Kihagytad az eseményt.";
}


// ── Dátum ────────────────────────────────────────────────────────────────────
export const dateLabel = (state: Pick<GameState, "month" | "week">) => `${MONTHS[state.month]} W${state.week}`;
export function absWeekToDate(state: GameState, absWeek: number): { month: number; week: number } {
  const offset = absWeek - state.absWeek;
  const total = state.month * 4 + (state.week - 1) + offset;
  const wrapped = ((total % 48) + 48) % 48;
  return { month: Math.floor(wrapped / 4), week: (wrapped % 4) + 1 };
}

// ── Új játék ─────────────────────────────────────────────────────────────────
const emptyPens = (): GameState["pens"] => ({
  // Alapértelmezetten szakági edzés fut minden körkarámban; képességedzésre
  // a karámra kattintva lehet váltani.
  bigpen: { mode: "discipline", ability: "acceleration", discipline: "sprint", intensity: 2 },
  smallpen1: { mode: "discipline", ability: "discipline", discipline: "reining", intensity: 2 },
  smallpen2: { mode: "discipline", ability: "agility", discipline: "barrel", intensity: 2 },
});

// ── Előre definiált főszereplő ───────────────────────────────────────────────
// Nincs karakteralkotás: nincs szabad portréválasztás, névmegadás vagy kezdő
// képességpont-kiosztás. A játékos karaktere előre meghatározott személy,
// külön konfigurációban, hogy a végleges megjelenés és képességprofil
// később könnyen módosítható legyen. Az adatmodell kampányonként különböző
// főszereplőt tesz lehetővé; jelenleg egyetlen kampány és főszereplő van.
export interface ProtagonistDef {
  id: string;
  campaignId: string;
  name: string;
  gender: PlayerGender;
  /** Portréindex: 0–15 férfi lap, 16–31 női lap (Jack: 0). */
  portrait: number;
  skills: Record<StaffSkill, number>;
}
export const PROTAGONISTS: ProtagonistDef[] = [
  {
    // Jack Mercer (31): nagyvárosi autószerelő, aki eltűnt nagybátyjától,
    // Walter „Walt” Mercertől örökli a leépült Rockridge Ranchot. Gyerekként
    // tehetséges lovas volt; minden munkára beosztható, versenyen is indulhat.
    id: "jack-mercer",
    campaignId: "rockridge-ranch",
    name: "Jack Mercer",
    gender: "férfi",
    portrait: 0,
    skills: {
      riding: 6, reflex: 5, precision: 4, balance: 5,
      tactics: 3, teaching: 3, handling: 5, knowledge: 3,
    },
  },
];
export const DEFAULT_PROTAGONIST = PROTAGONISTS[0] as ProtagonistDef;
export const protagonistForCampaign = (campaignId?: string): ProtagonistDef =>
  PROTAGONISTS.find((p) => p.campaignId === campaignId) ?? DEFAULT_PROTAGONIST;
/** A főszereplő teljes értékű résztvevő: ugyanaz a képesség-, XP- és
 *  beosztási rendszer vonatkozik rá, mint az alkalmazottakra. Nem
 *  bocsátható el, nem foglal barakkférőhelyet, nem öregszik és nem fárad. */
export function createProtagonistStaff(def: ProtagonistDef = DEFAULT_PROTAGONIST): Staff {
  const disciplineXp = normalizeDisciplineXp(undefined);
  // Jack gyerekként tehetséges lovas volt: Quarterben és hordókerülésben
  // kezdő jártassággal indul, ahogy Rusty is.
  disciplineXp["sprint"] = 18;
  disciplineXp["barrel"] = 12;
  return {
    id: def.id,
    name: def.name,
    portrait: def.portrait,
    isPlayer: true,
    gender: def.gender,
    disciplineXp,
    skills: { ...def.skills },
    xp: 0, level: 1, skillPoints: 0,
    results: [], starts: 0, wins: 0, unavailableWeeks: 0,
  };
}
export function newGame(campaignId: string = DEFAULT_PROTAGONIST.campaignId): GameState {
  setRngSeed(Math.floor(Math.random() * 2 ** 31));
  const protagonist = protagonistForCampaign(campaignId);
  const playerName = protagonist.name;
  const rusty = generateHorse("Rusty", 5);
  rusty.sex = "mén"; rusty.breed = "quarter"; rusty.portrait = 0;
  rusty.coat = COATS[0] as string; rusty.marking = MARKINGS[0] as string;
  rusty.fatigue = 5;
  rusty.disciplineXp["sprint"] = 18; rusty.disciplineXp["barrel"] = 12;
  // Az egyetlen kezdő ló már részben kiképzett, hogy helyi versenyeken esélye legyen.
  for (const k of ABILITY_KEYS) {
    rusty.abilities[k] = Math.max(rusty.abilities[k], Math.round(rusty.potential[k] * rand(0.55, 0.82)));
  }
  Object.assign(rusty, unknownPotentialKnowledge(rusty.abilities));
  // Kezdetben a főszereplő az egyetlen dolgozó: edz, versenyez és gondoz,
  // fizetést viszont tulajdonosként nem kap. Később az újságból vehet fel segítséget.
  const playerStaff = createProtagonistStaff(protagonist);
  const state: GameState = {
    version: 12,
    campaignId: protagonist.campaignId,
    player: {
      protagonistId: protagonist.id, campaignId: protagonist.campaignId,
      name: playerName, gender: protagonist.gender,
      avatar: protagonist.portrait, staffId: playerStaff.id,
    },
    autoRest: { ...CONFIG.autoRest },
    restingHorseIds: [],
    settledWeek: -1,
    rngState: getRngState(),
    money: CONFIG.startMoney,
    reputation: CONFIG.startReputation,
    month: 2, week: 1, absWeek: 0,
    horses: [rusty],
    staff: [playerStaff],
    // Kezdéskor csak a tulajdonosi ház, a főistálló és egy alapszintű
    // nagy körkarám áll rendelkezésre; minden más megépítendő.
    buildings: { stable: 1, bunkhouse: 0, bigpen: 1, smallpen1: 0, smallpen2: 0, regen: 0, breeding: 0, lovarda: 0, house: 1 },
    pens: emptyPens(),
    horseTasks: [], staffTasks: [], entries: [],
    competitions: [], plannedEvents: [],
    marketHorses: [], candidates: [], buyerAds: [],
    rivals: generateRivals(),
    farmTrophies: [], disciplineTierWins: {}, saleListings: [], jobAdActive: false, randomEvent: null,
    letters: [],
    storyIndex: 0, completedQuests: [],
    story: freshStoryState(),
    disciplineKnowledge: {},
    ledger: [], resultsLog: [],
    news: [{ when: "Március W1", text: `Walter Mercer eltűnt egy repülőgép-szerencsétlenségben; unokaöccse, ${playerName} veszi át a Rockridge Ranchot, Rustyval az oldalán.` }],
    discount: 0, speed: 0,
    bestPrize: 0, totalWins: 0, totalStarts: 0, totalEntries: 0, podiums: 0, tier3Wins: 0,
  };
  planFutureEvents(state);
  state.competitions = generateWeekCompetitions(state);
  refreshNewspaper(state);
  // A történet a prológussal indul: Bennett irodájában, párbeszéddel.
  advanceStory(state);
  state.rngState = getRngState();
  return state;
}

// ── Mentésmigráció (v1–v11 → v12) ─────────────────────────────────────────────
/** Régi körkarám-programok fordítása az új két kategóriára. */
function normalizePens(rawPens: GameState["pens"] | undefined): GameState["pens"] {
  const defaults = emptyPens();
  const result = {} as GameState["pens"];
  for (const building of ["bigpen", "smallpen1", "smallpen2"] as const) {
    const raw = (rawPens?.[building] ?? {}) as Record<string, unknown>;
    const fallback = defaults[building];
    const legacyProgram = typeof raw.program === "string" ? raw.program : null;
    result[building] = {
      mode: raw.mode === "program" || raw.mode === "ability" ? "ability" : "discipline",
      ability: ABILITY_KEYS.includes(raw.ability as AbilityKey)
        ? raw.ability as AbilityKey
        : (legacyProgram ? LEGACY_PROGRAM_PRIMARY[legacyProgram] : undefined) ?? fallback.ability,
      discipline: typeof raw.discipline === "string" && DISCIPLINE_KEYS.includes(raw.discipline)
        ? raw.discipline : fallback.discipline,
      intensity: raw.intensity === 1 || raw.intensity === 3 ? raw.intensity : 2,
    };
  }
  return result;
}
/** A főszereplő jelenlétének biztosítása betöltéskor. A történet főszereplője
 *  Jack Mercer: a meglévő játékoskarakter képességei és XP-je megmarad, de a
 *  neve és portréja Jacké lesz; ha nincs játékoskarakter, az előre definiált
 *  főszereplő csatlakozik a farmhoz. */
function ensureProtagonist(state: GameState) {
  state.campaignId = state.campaignId ?? DEFAULT_PROTAGONIST.campaignId;
  let playerStaff = state.staff.find((p) => p.isPlayer);
  if (!playerStaff) {
    playerStaff = createProtagonistStaff(protagonistForCampaign(state.campaignId));
    // Ütköző azonosító esetén egyedi azonosítót kap, a profil hivatkozik rá.
    if (state.staff.some((p) => p.id === playerStaff!.id)) playerStaff.id = uid();
    state.staff.unshift(playerStaff);
  }
  const def = protagonistForCampaign(state.campaignId);
  playerStaff.name = def.name;
  playerStaff.portrait = def.portrait;
  playerStaff.gender = def.gender;
  state.player = {
    protagonistId: def.id,
    campaignId: state.campaignId,
    name: def.name,
    gender: def.gender,
    avatar: def.portrait,
    staffId: playerStaff.id,
  };
}
/** Név alapján determinisztikus portréválasztás a nem tartományából,
 *  a már használt portrékat lehetőleg elkerülve. */
function deterministicPortrait(
  person: Staff, gender: PlayerGender, used: Set<number>,
): number {
  const range = portraitRangeForGender(gender);
  let hash = 0;
  for (const ch of `${person.name}:${person.id}`) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  for (let i = 0; i < range.length; i++) {
    const candidate = range[(hash + i) % range.length] as number;
    if (!used.has(candidate)) return candidate;
  }
  return range[hash % range.length] as number;
}
/** Minden ember neve és portréja azonos nemű legyen, és lehetőleg senki
 *  ne nézzen ki ugyanúgy, mint egy másik alkalmazott/jelentkező. A régi
 *  3×3-as portrélap indexei az új férfi/női lapokra fordulnak át. */
function normalizePeople(state: GameState, fromVersion: number) {
  const fixGroup = (people: Staff[], used: Set<number>) => {
    for (const person of people) {
      const gender: PlayerGender = genderForName(person.name)
        ?? person.gender
        ?? (fromVersion < 9
          ? LEGACY_PORTRAIT_GENDER[((person.portrait % 9) + 9) % 9] as PlayerGender
          : genderForPortrait(person.portrait));
      person.gender = gender;
      person.disciplineXp = normalizeDisciplineXp(person.disciplineXp);
      if (person.isPlayer) {
        person.portrait = 0;
        person.gender = "férfi";
        used.add(0);
        continue;
      }
      const range = portraitRangeForGender(gender);
      const valid = fromVersion >= 9 && range.includes(person.portrait)
        && !used.has(person.portrait);
      if (!valid) person.portrait = deterministicPortrait(person, gender, used);
      used.add(person.portrait);
    }
  };
  const ownUsed = new Set<number>();
  fixGroup(state.staff, ownUsed);
  fixGroup(state.candidates, ownUsed);
  const rivalUsed = new Set<number>();
  for (const ranch of state.rivals ?? []) fixGroup(ranch.riders, rivalUsed);
}
/** A lovardai lóhetek számlálója korábban nem növekedett a heti
 *  elszámolásban, ezért a lovardás küldetések teljesíthetetlenek voltak.
 *  A ragadt mentésben a jelenleg aktívan beosztott lovardai lovak után
 *  jóváírjuk a hiányzó haladást, hogy a küldetés továbbmehessen. */
function repairLovardaObjective(state: GameState) {
  const chapter = currentStoryChapter(state);
  if (!chapter || state.story.objectiveBaselineChapterId !== chapter.id) return;
  const option = storyOptionsOf(chapter).find(
    (o) => o.kind === "delta" && o.metric === "lovardaHorseWeeks");
  if (!option || option.kind !== "delta") return;
  const activeHorses = state.horseTasks.filter((task) => {
    if (task.building !== "lovarda" || isAutoResting(state, task.subjectId)) return false;
    return occupantStaff(state, "lovarda", groupStaffSlot(task.slot)) !== null;
  }).length;
  const ledgerWeeks = state.ledger.filter(
    (entry) => entry.label.startsWith("Lovardai bevétel")).length;
  const credit = Math.min(
    Math.max(activeHorses, ledgerWeeks > 0 ? 1 : 0), option.target);
  if (credit <= 0) return;
  const base = state.story.baseline.lovardaHorseWeeks ?? state.story.stats.lovardaHorseWeeks;
  const currentDelta = state.story.stats.lovardaHorseWeeks - base;
  if (currentDelta < credit) {
    state.story.baseline.lovardaHorseWeeks =
      state.story.stats.lovardaHorseWeeks - credit;
  }
}
/** A 24. fejezet korábbi hibája: ha a regenerációs istállóban lévő ló a
 *  hét végére teljesen kipihente magát, a beosztása törlődött, mielőtt a
 *  küldetésszámláló ellenőrizte volna, ezért a közös hét nem számított.
 *  Az elakadt mentésben az alkalmazott jellemzően továbbra is be van
 *  osztva a regenerációs istállóba, a ló viszont már nincs ott. Ha a
 *  küldetés felvétele óta legalább egy hét eltelt, és alkalmazott van
 *  beosztva, jóváírjuk a hiányzó hetet, hogy a történet továbbmehessen. */
function repairRegenObjective(state: GameState) {
  const chapter = currentStoryChapter(state);
  if (!chapter || chapter.id !== "ch24") return;
  if (state.story.objectiveBaselineChapterId !== chapter.id) return;
  const baselineWeek = state.story.baseline.baselineAbsWeek;
  if (baselineWeek === undefined || baselineWeek >= state.absWeek) return;
  if (state.buildings.regen < 1) return;
  const hasEmployee = state.staffTasks
    .filter((t) => t.building === "regen")
    .some((t) => {
      const staff = state.staff.find((person) => person.id === t.subjectId);
      return Boolean(staff && !staff.isPlayer);
    });
  if (!hasEmployee) return;
  const base = state.story.baseline.regenPairWeeks ?? state.story.stats.regenPairWeeks;
  const currentDelta = state.story.stats.regenPairWeeks - base;
  if (currentDelta < 1) {
    state.story.baseline.regenPairWeeks = state.story.stats.regenPairWeeks - 1;
  }
}
/** Hiányzó mezők pótlása és az új szabályok érvényesítése betöltéskor. */
function finalizeMigration(state: GameState, fromVersion: number = state.version ?? 0): GameState {
  setRngSeed(state.rngState ?? 12345);
  if (fromVersion < 8) {
    // v8: új történet (prológus + 53 fejezet + epilógus). A farm, a lovak,
    // az alkalmazottak, az épületek és a pénz megmaradnak, a történet
    // viszont a prológussal indul újra, mert a régi fejezetek/jelenetek
    // nem feleltethetők meg az újaknak. Az állapothoz kötött küldetések
    // ilyenkor is kiíródnak, és a következő hét zárásakor zárulnak le.
    state.story = freshStoryState(state);
  } else if (state.story) {
    // Hiányzó számlálók pótlása (előre kompatibilitás).
    const defaults = freshStoryState(state).stats;
    state.story.stats = { ...defaults, ...state.story.stats };
    state.story.objectiveReadyAtWeek = state.story.objectiveReadyAtWeek ?? null;
  }
  if (!state.story) state.story = freshStoryState(state);
  // Fiatal, felnevelés alatt álló ló nem lehet herélt.
  for (const horse of state.horses) {
    if (horse.raisingWeeks > 0 && horse.sex === "herélt") horse.sex = "mén";
  }
  state.pens = normalizePens(state.pens);
  state.autoRest = { ...CONFIG.autoRest, ...(state.autoRest ?? {}) };
  setAutoRestSettings(state, {});
  state.restingHorseIds = state.restingHorseIds ?? [];
  state.settledWeek = state.settledWeek ?? (state.absWeek ?? 0) - 1;
  ensureProtagonist(state);
  if (fromVersion < 12) {
    // v12: Jack kezdő lóismerete 4 helyett 3, hogy a játékos először a
    // háromkategóriás becslést tapasztalja meg. Csak az érintetlen régi
    // kezdőértéket korrigáljuk; a már fejlesztett lóismeret megmarad.
    const jack = state.staff.find((person) => person.isPlayer);
    if (jack && jack.skills.knowledge === 4) jack.skills.knowledge = 3;
  }
  state.plannedEvents = state.plannedEvents ?? [];
  state.buyerAds = state.buyerAds ?? [];
  state.letters = []; // levelek nincsenek: a történet párbeszédekben bontakozik ki
  state.news = state.news ?? [];
  state.disciplineKnowledge = state.disciplineKnowledge ?? {};
  state.entries = state.entries ?? [];
  state.horseTasks = state.horseTasks ?? [];
  state.staffTasks = state.staffTasks ?? [];
  state.competitions = state.competitions ?? [];
  state.candidates = (state.candidates ?? []).map((c) => ({ ...c, source: c.source ?? "ad" as const }));
  ensureRivals(state);
  // v9: szakági képzettség csak a 18 edzhető szakágban (lónak és lovasnak
  // is); a Ranch versatility átlaga számít, az eseményszakágak adatai
  // törlődnek. A nevek és portrék neme egyezik, a portrék nem ismétlődnek.
  for (const horse of state.horses) {
    horse.disciplineXp = normalizeDisciplineXp(horse.disciplineXp);
    // v12: ismert potenciálsáv. Régi mentésben minden ló ismeretlenként
    // indul: ismert minimum = aktuális érték, ismert maximum = 100.
    normalizePotentialKnowledge(horse);
  }
  for (const horse of state.marketHorses ?? []) {
    horse.disciplineXp = normalizeDisciplineXp(horse.disciplineXp);
    normalizePotentialKnowledge(horse);
  }
  for (const ranch of state.rivals) {
    for (const horse of ranch.horses) {
      horse.disciplineXp = normalizeDisciplineXp(horse.disciplineXp);
      normalizePotentialKnowledge(horse);
    }
  }
  normalizePeople(state, fromVersion);
  if (fromVersion < 9) {
    // Azonnal több, különböző álláskereső közül lehessen választani.
    const takenNames = [...state.staff.map((x) => x.name), ...state.candidates.map((x) => x.name)];
    const takenPortraits = [...state.staff.map((x) => x.portrait), ...state.candidates.map((x) => x.portrait)];
    while (state.candidates.filter((c) => c.source === "ad").length < 4) {
      const person = generateStaff(undefined, 0, takenNames, takenPortraits);
      takenNames.push(person.name);
      takenPortraits.push(person.portrait);
      state.candidates.push({
        ...person, signingFee: Math.round(staffSalary(person.skills) * 1.4),
        weeksLeft: randInt(2, 4), source: "ad",
      });
    }
  }
  // Régi, eseményszakágra szóló verseny nem maradhat a kártyák között.
  state.competitions = (state.competitions ?? []).filter(
    (comp) => isOfficialDiscipline(comp.discipline));
  state.plannedEvents = (state.plannedEvents ?? []).filter(
    (planned) => isOfficialDiscipline(planned.discipline));
  if (state.randomEvent?.discipline && !isEventDiscipline(state.randomEvent.discipline)) {
    state.randomEvent = null;
  }
  state.saleListings = state.saleListings ?? [];
  state.jobAdActive = state.jobAdActive ?? false;
  state.randomEvent = state.randomEvent ?? null;
  state.speed = clamp(state.speed ?? 0, 0, 3);
  // A trófeák a farmhoz tartoznak, 48 hetes ciklusonként különítve; a régi
  // lovankénti trófeák az aktuális ciklus gyűjteményébe kerülnek.
  if (!state.farmTrophies) {
    const cycle = Math.floor((state.absWeek ?? 0) / 48);
    state.farmTrophies = state.horses.flatMap((h) =>
      (h.trophies ?? []).map((title) => ({
        id: uid(), cycle, title, discipline: "", tier: 1, place: 1,
        horseName: h.name, riderName: "", when: title.split(" — ").pop() ?? "",
      })));
  }
  for (const h of state.horses) h.trophies = [];
  // v11: szakágankénti győzelmi nyilvántartás. A korábbi mentésekben a
  // győzelmeket a farmtrófeákból töltjük fel (minden győzelem trófeát
  // adott, szakággal és presztízsszinttel), így a már megszerzett
  // győzelmek a rangosabb szintek feltételét is teljesítik. A szakág
  // nélküli régi trófea nem számolható be egyik szakághoz sem.
  {
    const wins: Record<string, number> = { ...(state.disciplineTierWins ?? {}) };
    if (fromVersion < 11) {
      const fromTrophies: Record<string, number> = {};
      for (const trophy of state.farmTrophies ?? []) {
        if (trophy.place !== 1 || !isOfficialDiscipline(trophy.discipline)) continue;
        if (trophy.tier < 1 || trophy.tier > 5) continue;
        const key = disciplineTierWinKey(trophy.discipline, trophy.tier);
        fromTrophies[key] = (fromTrophies[key] ?? 0) + 1;
      }
      for (const [key, count] of Object.entries(fromTrophies)) {
        wins[key] = Math.max(wins[key] ?? 0, count);
      }
    }
    state.disciplineTierWins = wins;
  }
  // Régi „hirdetett” jelzésből valódi hirdetés lesz ajánlatokkal.
  setRngSeed(state.rngState ?? 12345);
  for (const horse of state.horses) {
    if (horse.listed && !state.saleListings.some((l) => l.horseId === horse.id)) {
      horse.listed = false;
      listHorseForSale(state, horse.id, true);
    }
  }
  // Csak az aktuális hét kevés, hírnévvel és győzelmi feltétellel elérhető
  // versenykártyája maradjon, és csak érvényes, kizárólagos beosztások. A
  // v11 magasabb hírnévküszöbei (25/80/150/400) és a szakágankénti
  // győzelmi feltétel miatt kieső kártyák nevezési díját visszafizetjük.
  // A tenyészistállónak összesen három szintje van: a régi 4. szint a
  // 3.-ra fordul, a túllógó beosztásokat a normalizeAssignments szűri ki
  // (a vemhes kanca átkerül egy érvényes párhelyre).
  for (const key of Object.keys(BUILDINGS) as BuildingKey[]) {
    state.buildings[key] = clamp(state.buildings[key] ?? 0, 0, BUILDINGS[key].maxLevel);
  }
  normalizeWeeklyCards(state);
  normalizeAssignments(state);
  if (fromVersion < 9) repairLovardaObjective(state);
  if (fromVersion < 10) repairRegenObjective(state);
  // Az üres heti helyeket azonnal pótoljuk: rangosabb helyre csak a
  // győzelmi feltételt teljesítő szakág kerülhet, különben alacsonyabb
  // szintű, még meg nem nyert szakágú verseny tölti ki a helyet.
  ensureWeeklyCompetitionOffer(state);
  advanceStory(state);
  state.version = 12;
  state.rngState = getRngState();
  return state;
}
/* eslint-disable @typescript-eslint/no-explicit-any */
export function migrateSave(raw: any): GameState | null {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.horses)) return null;
  if (raw.version >= 3) {
    const state = raw as GameState;
    if (raw.version < 6) {
      // v6: öt presztízsszint. A régi 3. szint „regionális” volt, ezért az
      // új rendszerben IV. (regionális) szintre fordul; az I–II. változatlan.
      const remapTier = (tier: number): PrestigeTier =>
        (tier >= 3 ? 4 : Math.max(1, tier)) as PrestigeTier;
      for (const comp of state.competitions ?? []) comp.tier = remapTier(comp.tier);
      for (const planned of state.plannedEvents ?? []) planned.tier = remapTier(planned.tier);
      for (const trophy of state.farmTrophies ?? []) trophy.tier = remapTier(trophy.tier);
    }
    if (raw.version < 5) {
      // v5: a műhely megszűnt (funkciói a tulajdonosi házba kerültek, a
      // helyére a lovarda építhető), az épületszintek jelentése egységes:
      // 0 = meg nem épített, 1 = alapszint. A régi épületek megmaradnak.
      const old = (state.buildings ?? {}) as Record<string, number>;
      const wasV3 = raw.version < 4;
      state.buildings = {
        stable: Math.min(6, (old.stable ?? 0) + 1),
        bunkhouse: Math.min(6, (old.bunkhouse ?? 0) + 1),
        bigpen: Math.min(5, (old.bigpen ?? 0) + 1),
        smallpen1: Math.min(3, old.smallpen1 ?? 0),
        smallpen2: Math.min(3, old.smallpen2 ?? 0),
        regen: wasV3 ? Math.max(1, old.regen ?? 0) : (old.regen ?? 0),
        breeding: wasV3 ? Math.max(1, old.breeding ?? 0) : (old.breeding ?? 0),
        lovarda: old.lovarda ?? 0,
        house: Math.min(5, (old.workshop ?? 0) + 1),
      };
    }
    return finalizeMigration(state, raw.version ?? 0);
  }
  // v1/v2: energia-alapú modell, táblázatos beosztás.
  const convertHorse = (h: any): Horse => {
    const disciplineXp: Record<string, number> = {};
    for (const d of DISCIPLINE_KEYS) disciplineXp[d] = h.disciplineXp?.[d] ?? 0;
    return {
      id: h.id, name: h.name,
      breed: pick(BREEDS).key,
      sex: h.sex === "kanca" ? "kanca" : "mén",
      portrait: h.portrait ?? 0,
      coat: h.coat ?? "Pej", marking: MARKINGS[h.portrait ?? 0] ?? "jegy nélkül",
      abilities: h.abilities, potential: h.potential,
      ...unknownPotentialKnowledge(h.abilities),
      fatigue: clamp(100 - (h.energy ?? 80), 0, 100),
      disciplineXp,
      results: h.results ?? [], starts: h.starts ?? 0, wins: h.wins ?? 0,
      prizeMoney: (h.results ?? []).reduce((s: number, r: any) => s + (r.prize ?? 0), 0),
      trophies: [],
      sire: h.sire, dam: h.dam,
      pregnantWeeksLeft: null, raisingWeeks: 0,
      breedCooldownWeeks: h.breedCooldownWeeks ?? 0, listed: false,
    };
  };
  const convertStaff = (s: any): Staff => ({
    id: s.id, name: s.name, portrait: s.portrait ?? 0, skills: s.skills,
    gender: genderForName(s.name ?? "") ?? undefined,
    disciplineXp: normalizeDisciplineXp(s.disciplineXp),
    xp: s.xp ?? 0, level: s.level ?? 1, skillPoints: s.skillPoints ?? 0,
    results: [], starts: 0, wins: 0, unavailableWeeks: 0,
  });
  const state: GameState = {
    version: 12,
    campaignId: DEFAULT_PROTAGONIST.campaignId,
    player: null,
    autoRest: { ...CONFIG.autoRest },
    restingHorseIds: [],
    settledWeek: (raw.totalWeeks ?? 0) - 1,
    rngState: Math.floor(Math.random() * 2 ** 31),
    money: raw.money ?? CONFIG.startMoney,
    reputation: raw.reputation ?? CONFIG.startReputation,
    month: raw.month ?? 2, week: raw.week ?? 1, absWeek: raw.totalWeeks ?? 0,
    horses: (raw.horses as any[]).map(convertHorse),
    staff: (raw.staff as any[]).map(convertStaff),
    buildings: {
      stable: Math.min(6, (raw.buildings?.stable ?? 0) + 1),
      bunkhouse: Math.min(6, (raw.buildings?.bunkhouse ?? 0) + 1),
      bigpen: Math.min(5, (raw.buildings?.roundpen ?? 0) + 1),
      smallpen1: 0, smallpen2: 0,
      regen: Math.min(BUILDINGS.regen.maxLevel, (raw.buildings?.regen ?? 0) + 1),
      breeding: Math.min(BUILDINGS.breeding.maxLevel, (raw.buildings?.breeding ?? 0) + 1),
      lovarda: 0,
      house: Math.min(5, (raw.buildings?.workshop ?? 0) + 1),
    },
    pens: emptyPens(),
    horseTasks: [], staffTasks: [], entries: [],
    competitions: (raw.competitions ?? []).map((c: any) => ({
      id: c.id, name: c.name, discipline: c.discipline,
      tier: (c.tier >= 3 ? 4 : Math.max(1, c.tier ?? 1)) as PrestigeTier,
      entryFee: c.entryFee, prizePool: c.prizePool,
      opponentCount: c.opponentCount, opponentLevel: c.opponentLevel, special: c.special,
    })),
    plannedEvents: [],
    marketHorses: (raw.marketHorses ?? []).map((h: any) => ({ ...convertHorse(h), price: h.price ?? marketValue(convertHorse(h)), weeksLeft: 2 })),
    candidates: (raw.candidates ?? []).map((s: any) => ({
      ...convertStaff(s), signingFee: s.signingFee ?? 300, weeksLeft: 2, source: "ad" as const,
    })),
    buyerAds: [],
    rivals: generateRivals(),
    farmTrophies: [], disciplineTierWins: {}, saleListings: [], jobAdActive: false, randomEvent: null,
    letters: [],
    storyIndex: 0, completedQuests: [],
    story: freshStoryState(),
    disciplineKnowledge: {},
    ledger: raw.ledger ?? [],
    resultsLog: (raw.resultsLog ?? []).map((r: any) => ({ ...r, riderName: r.riderName ?? "", feedback: r.feedback ?? "" })),
    news: [],
    discount: raw.discount ?? 0,
    speed: 0,
    bestPrize: raw.bestPrize ?? 0,
    totalWins: raw.totalWins ?? 0,
    totalStarts: raw.totalStarts ?? 0,
    totalEntries: raw.totalStarts ?? 0,
    podiums: (raw.resultsLog ?? []).filter((r: any) => r.place <= 3).length,
    tier3Wins: 0,
  };
  // Régi beosztások átfordítása épülethelyekre.
  let penSlot = 0; let regenSlot = 0;
  const usedStaff = new Set<string>();
  for (const a of (raw.assignments ?? []) as any[]) {
    if (!state.horses.some((h) => h.id === a.horseId)) continue;
    if ((a.task === "train" || a.task === "discipline") && penSlot < 4) {
      state.horseTasks.push({ subjectId: a.horseId, building: "bigpen", slot: penSlot++ });
    } else if ((a.task === "regen" || a.task === "care") && regenSlot < regenCapacity(state.buildings.regen)) {
      state.horseTasks.push({ subjectId: a.horseId, building: "regen", slot: regenSlot++ });
    } else if (a.task === "compete" && a.competitionId) {
      const slot = state.entries.filter((e) => e.competitionId === a.competitionId).length;
      if (slot < 3) {
        state.entries.push({
          competitionId: a.competitionId, slot, horseId: a.horseId,
          staffId: a.staffId && state.staff.some((s) => s.id === a.staffId) ? a.staffId : null,
          feePaid: false, // a régi rendszer a hét végén vonta le; elszámoláskor fizetjük
        });
        if (a.staffId) usedStaff.add(a.staffId);
        continue;
      }
    } else {
      continue;
    }
    if (a.staffId && !usedStaff.has(a.staffId) && state.staff.some((s) => s.id === a.staffId)) {
      const building: AssignBuilding = a.task === "regen" || a.task === "care" ? "regen" : "bigpen";
      const slot = state.staffTasks.filter((t) => t.building === building).length;
      if (slot < buildingSlots(state, building).staffSlots) {
        state.staffTasks.push({ subjectId: a.staffId, building, slot });
        usedStaff.add(a.staffId);
      }
    }
  }
  setRngSeed(state.rngState);
  planFutureEvents(state);
  if (state.competitions.length === 0) state.competitions = generateWeekCompetitions(state);
  refreshNewspaper(state);
  state.rngState = getRngState();
  return finalizeMigration(state, raw.version ?? 0);
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ── Edzés ────────────────────────────────────────────────────────────────────
function penEfficiency(state: GameState, building: string): number {
  if (building === "bigpen") return 1 + Math.max(0, state.buildings.bigpen - 1) * 0.08;
  if (building === "smallpen1") return 0.94 + Math.max(0, state.buildings.smallpen1 - 1) * 0.08;
  if (building === "smallpen2") return 0.94 + Math.max(0, state.buildings.smallpen2 - 1) * 0.08;
  return 1;
}
function trainingGain(
  state: GameState, horse: Horse, staff: Staff | null,
  ability: AbilityKey, intensity: 1 | 2 | 3, building: string,
): number {
  const current = horse.abilities[ability];
  const potential = horse.potential[ability];
  if (current >= potential) return 0;
  const headroom = clamp((potential - current) / 45, 0.08, 1);
  const diminishing = 1 - current / 140;
  const teaching = staff ? 0.5 + staff.skills.teaching * 0.085 + staff.skills.riding * 0.025 : 0.42;
  const fatigueFactor = 1 - horse.fatigue / 260;
  return CONFIG.trainingBaseGain * (CONFIG.trainingGainScale[intensity] ?? 1)
    * headroom * diminishing * teaching * fatigueFactor
    * penEfficiency(state, building) * rand(0.85, 1.15);
}
/** Várható fejlődés előnézete szövegesen (pontos számok nélkül). */
export function trainingPreviewLabel(
  state: GameState, horse: Horse, staff: Staff | null,
  ability: AbilityKey, intensity: 1 | 2 | 3, building: AssignBuilding = "bigpen",
): string {
  const gain = trainingGain(state, horse, staff, ability, intensity, building);
  return gain < 0.3 ? "alig észrevehető" : gain < 0.9 ? "enyhe" : gain < 1.7 ? "jó" : "kiváló";
}

// ── Versenypontszám és esélyjelzés ───────────────────────────────────────────
export function horseDisciplineScore(horse: Horse, discipline: string): number {
  const def = disciplineDef(discipline);
  return ABILITY_KEYS.reduce((s, k, i) => s + horse.abilities[k] * ((def.horseWeights[i] ?? 0) / 100), 0);
}
export function riderDisciplineScore(staff: Staff | null, discipline: string): number {
  if (!staff) return 18;
  const def = disciplineDef(discipline);
  return RIDER_SKILLS.reduce((s, k, i) => s + staff.skills[k] * 10 * ((def.riderWeights[i] ?? 0) / 100), 0);
}
export function competitionScore(
  horse: Horse, staff: Staff | null, discipline: string, randomScore = 50,
): number {
  const def = disciplineDef(discipline);
  const [wHorse, wRider, wTraining, wRandom] = def.mix;
  // Szakági kiképzettség lónak és lovasnak is számít; Ranch versatilityben
  // mindkettőnél a négy összetevő szakág átlaga.
  const horseLevel = disciplineLevel(effectiveDisciplineXp(horse.disciplineXp, discipline));
  const riderLevel = staff
    ? disciplineLevel(effectiveDisciplineXp(staff.disciplineXp, discipline))
    : 0;
  const trainingScore = (horseLevel * 0.65 + riderLevel * 0.35) * 20;
  const base = horseDisciplineScore(horse, discipline) * wHorse
    + riderDisciplineScore(staff, discipline) * wRider
    + trainingScore * wTraining
    + randomScore * wRandom;
  return base * (1 - horse.fatigue / 200);
}
function opponentExpectedScore(comp: Competition): number {
  const def = disciplineDef(comp.discipline);
  const [wHorse, wRider, wTraining, wRandom] = def.mix;
  // A rivális lovasok és a szakági kiképzettség is a szinttel nő, de
  // összenyomva: a helyi mezőny lovasa gyengébb, a kiképzettség minden
  // szinten valós (nem csak a specializációban).
  const riderScore = clamp(24 + comp.tier * 9, 30, 72);
  const trainingScore = clamp((comp.opponentLevel - 30) * 1.15, 8, 62);
  const base = comp.opponentLevel * wHorse
    + riderScore * wRider
    + trainingScore * wTraining
    + 50 * wRandom;
  return base + 0.4;
}
export interface CompetitionOutlook {
  label: string; placeLow: number; placeHigh: number;
  /** Becsült győzelmi esély 0–1 között. */
  winChance: number;
}
const normalCdf = (x: number): number => {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const poly = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937
    + t * (-1.821255978 + t * 1.330274429))));
  const cdf = 1 - Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) * poly;
  return x >= 0 ? cdf : 1 - cdf;
};
export function competitionOutlook(
  state: GameState, comp: Competition, horse: Horse, rider?: Staff | null,
): CompetitionOutlook {
  const effectiveRider = rider !== undefined
    ? rider
    : [...state.staff].sort((a, b) =>
        riderDisciplineScore(b, comp.discipline) - riderDisciplineScore(a, comp.discipline))[0] ?? null;
  const score = competitionScore(horse, effectiveRider, comp.discipline);
  const expected = opponentExpectedScore(comp);
  const playerSd = 2.2;
  const opponentSd = 4.8;
  const pAhead = clamp(
    1 - normalCdf((score - expected) / Math.sqrt(playerSd ** 2 + opponentSd ** 2)), 0, 1);
  const expectedPlace = 1 + comp.opponentCount * pAhead;
  // Győzelmi esély: a saját teljesítmény szórására integrálva annak
  // esélye, hogy minden ellenfél mögöttünk végez.
  let winChance = 0;
  const steps = 24;
  const lo = score - 3 * playerSd;
  const hi = score + 3 * playerSd;
  for (let i = 0; i <= steps; i++) {
    const x = lo + (hi - lo) * (i / steps);
    const pdf = Math.exp(-((x - score) ** 2) / (2 * playerSd ** 2))
      / (playerSd * Math.sqrt(2 * Math.PI));
    const weight = (i === 0 || i === steps ? 0.5 : 1) * (hi - lo) / steps;
    winChance += weight * pdf
      * normalCdf((x - expected) / opponentSd) ** comp.opponentCount;
  }
  winChance = clamp(winChance, 0, 0.98);
  const field = comp.opponentCount + 1;
  const label =
    winChance >= 0.35 || expectedPlace <= 2.2 ? "kiváló esély" :
    winChance >= 0.18 || expectedPlace <= 3.4 ? "jó esély" :
    winChance >= 0.08 || expectedPlace <= 4.6 ? "közepes esély" :
    expectedPlace <= 6 ? "kicsi esély" : "nagyon kicsi esély";
  const placeLow = clamp(Math.round(expectedPlace - 1), 1, field);
  const placeHigh = clamp(Math.round(expectedPlace + 1), placeLow, field);
  return { label, placeLow, placeHigh, winChance };
}
/** A szakági követelmények fokozatos felfedezése indulások alapján. */
export function knowledgeReveal(
  state: GameState, discipline: string,
): { starts: number; horseRows: { label: string; importance: string | null }[]; riderRows: { label: string; importance: string | null }[] } {
  const starts = state.disciplineKnowledge[discipline] ?? 0;
  const def = disciplineDef(discipline);
  const importance = (weight: number) =>
    weight >= 30 ? "nagyon fontos" : weight >= 18 ? "fontos" : weight >= 8 ? "közepesen fontos" : weight > 0 ? "kevésbé fontos" : "nem számít";
  const horseOrder = ABILITY_KEYS
    .map((k, i) => ({ k, weight: def.horseWeights[i] ?? 0 }))
    .sort((a, b) => b.weight - a.weight);
  const revealedHorse = starts >= 6 ? 7 : starts >= 3 ? 3 : starts >= 1 ? 1 : 0;
  const revealedRider = starts >= 12 ? 5 : starts >= 8 ? 2 : 0;
  const riderOrder = RIDER_SKILLS
    .map((k, i) => ({ k, weight: def.riderWeights[i] ?? 0 }))
    .sort((a, b) => b.weight - a.weight);
  return {
    starts,
    horseRows: ABILITY_KEYS.map((k) => {
      const rank = horseOrder.findIndex((r) => r.k === k);
      return {
        label: abilityLabel(k),
        importance: rank < revealedHorse ? importance(def.horseWeights[ABILITY_KEYS.indexOf(k)] ?? 0) : null,
      };
    }),
    riderRows: RIDER_SKILLS.map((k) => {
      const rank = riderOrder.findIndex((r) => r.k === k);
      return {
        label: skillLabel(k),
        importance: rank < revealedRider ? importance(def.riderWeights[RIDER_SKILLS.indexOf(k)] ?? 0) : null,
      };
    }),
  };
}
function raceFeedback(horse: Horse, staff: Staff | null, discipline: string, place: number, field: number): string {
  const def = disciplineDef(discipline);
  const weighted = ABILITY_KEYS
    .map((k, i) => ({ k, weight: def.horseWeights[i] ?? 0, value: horse.abilities[k] }))
    .filter((r) => r.weight >= 15)
    .sort((a, b) => a.value - b.value);
  const weakest = weighted[0];
  const strongest = weighted[weighted.length - 1];
  if (place === 1 && strongest) {
    return `${horse.name} ${abilityLabel(strongest.k).toLowerCase()} terén kiemelkedett a mezőnyből — megérdemelt győzelem.`;
  }
  if (horse.fatigue >= 55) return `${horse.name} fáradtan érkezett a rajthoz, ez a helyezésen is meglátszott.`;
  if (weakest && weakest.value < 38) {
    const phrases: Record<string, string> = {
      speed: "a célegyenesben elfogyott a sebessége",
      acceleration: "lassan reagált a rajtra és az irányváltásokra",
      stamina: "jól rajtolt, de a futam végére elfogyott az ereje",
      strength: "az erőt igénylő részeken maradt el",
      agility: "nehezen reagált a hirtelen irányváltásokra",
      discipline: "többször is kizökkent a feladatból",
      courage: "a zaj és a tömeg megzavarta",
    };
    return `${horse.name} ${phrases[weakest.k] ?? "elmaradt a legjobbjától"}.`;
  }
  if (staff && staff.skills.tactics >= 6 && place <= Math.ceil(field / 2)) {
    return `A lovas kiválóan osztotta be ${horse.name} erejét.`;
  }
  if (place <= 3) return `${horse.name} kiegyensúlyozott, megbízható teljesítményt nyújtott.`;
  return `${horse.name} tisztességesen helytállt egy erős mezőnyben.`;
}

// ── Tenyésztés: harmad-öröklés ───────────────────────────────────────────────
type Third = 0 | 1 | 2;
const thirdOf = (v: number): Third => (v <= 33 ? 0 : v <= 66 ? 1 : 2);
export const INHERITANCE: Record<string, [number, number, number]> = {
  "0,0": [0.75, 0.23, 0.02], "0,1": [0.45, 0.45, 0.1], "0,2": [0.25, 0.5, 0.25],
  "1,1": [0.2, 0.6, 0.2], "1,2": [0.1, 0.45, 0.45], "2,2": [0.02, 0.23, 0.75],
};
function rollThird(a: Third, b: Third): Third {
  const probs = INHERITANCE[[Math.min(a, b), Math.max(a, b)].join(",")] ?? [0.2, 0.55, 0.25];
  const roll = rand01();
  if (roll < probs[0]) return 0;
  if (roll < probs[0] + probs[1]) return 1;
  return 2;
}
export function breedFoal(sire: Horse, dam: Horse, takenNames: string[] = []): Horse {
  const potential = {} as Record<AbilityKey, number>;
  for (const k of ABILITY_KEYS) {
    const third = rollThird(thirdOf(sire.potential[k]), thirdOf(dam.potential[k]));
    const range: [number, number] = third === 0 ? [10, 33] : third === 1 ? [34, 66] : [67, 97];
    potential[k] = randInt(range[0], range[1]);
  }
  // A tehetségkeret a szülőktől független — legendás ló utódja sem örökli.
  capPotentialToBudget(potential, rollTalentBudget());
  const abilities = {} as Record<AbilityKey, number>;
  for (const k of ABILITY_KEYS) abilities[k] = Math.round(potential[k] * rand(0.3, 0.45));
  const portrait = rand01() < 0.5 ? sire.portrait : dam.portrait;
  const disciplineXp: Record<string, number> = {};
  for (const d of DISCIPLINE_KEYS) disciplineXp[d] = 0;
  const freeNames = HORSE_NAMES.filter((n) => !takenNames.includes(n) && n !== sire.name && n !== dam.name);
  return {
    id: uid(),
    name: pick(freeNames.length ? freeNames : HORSE_NAMES),
    breed: rand01() < 0.5 ? sire.breed : dam.breed,
    // Újszülött ló soha nem herélt: csikó csak kanca vagy mén lehet.
    sex: pick(["kanca", "mén"] as Sex[]),
    portrait,
    coat: COATS[portrait] ?? "Pej",
    marking: MARKINGS[portrait] ?? "jegy nélkül",
    abilities, potential,
    ...unknownPotentialKnowledge(abilities),
    fatigue: 10,
    disciplineXp,
    results: [], starts: 0, wins: 0, prizeMoney: 0, trophies: [],
    sire: sire.name, dam: dam.name,
    pregnantWeeksLeft: null,
    raisingWeeks: CONFIG.raisingWeeks,
    breedCooldownWeeks: 0, listed: false,
  };
}

// ── Heti elszámolás ──────────────────────────────────────────────────────────
// A hétváltás automatikus; nincs kötelező heti jelentés. A versenyekről
// külön eredményablak, a többi történésről rövid értesítés tájékoztat.
export interface RaceResultRow {
  place: number; horseName: string; riderName: string; ranchName: string;
  score: number; prize: number; isPlayer: boolean; feedback?: string;
}
export interface RaceResult {
  competitionId: string; name: string; discipline: string; tier: number;
  reputationGain: number; rows: RaceResultRow[];
  /** A győzelemért járó farmtrófea (presztízsszint szerinti típus), ha van. */
  trophy: { tier: number; label: string; desc: string; horseName: string; riderName: string } | null;
}
export interface WeekReport {
  title: string;
  races: RaceResult[];
  lines: string[];
  income: number; expenses: number; reputationChange: number;
}
function gainStaffXp(staff: Staff, amount: number, lines: string[]) {
  staff.xp += amount;
  while (staff.xp >= xpForLevel(staff.level)) {
    staff.xp -= xpForLevel(staff.level);
    staff.level += 1;
    staff.skillPoints += 1;
    lines.push(`${staff.name} új képességpontot kapott — az adatlapján szabadon elköltheted.`);
  }
}
/** Heti elszámolás: kizárólag a hétváltás pillanatában, az akkor érvényes
 *  beosztás alapján, pontosan egyszer. A hét oszthatatlan egység: a hét
 *  közbeni áthelyezések nem adnak részleges jutalmat, egy ló/ember legfeljebb
 *  egy normál heti feladat eredményét kaphatja meg. */
export function resolveWeek(input: GameState): { state: GameState; report: WeekReport } {
  if (input.settledWeek === input.absWeek) {
    // Ez a hét már elszámolódott (gyorsítás, szünet vagy betöltés sem
    // okozhat kétszeres elszámolást).
    return {
      state: input,
      report: {
        title: `${dateLabel(input)} — már elszámolva`,
        races: [], lines: [], income: 0, expenses: 0, reputationChange: 0,
      },
    };
  }
  input.settledWeek = input.absWeek;
  const state: GameState = structuredClone(input);
  setRngSeed(state.rngState);
  const when = dateLabel(state);
  const lines: string[] = [];
  const races: RaceResult[] = [];
  let income = 0;
  let expenses = 0;
  const repBefore = state.reputation;
  const addLedger = (label: string, amount: number) => {
    state.ledger.unshift({ label, amount, when });
    if (amount >= 0) income += amount; else expenses += -amount;
  };
  const moneyAtWeekStart = state.money;
  const staffById = new Map(state.staff.map((s) => [s.id, s]));
  const horseById = new Map(state.horses.map((h) => [h.id, h]));
  const enteredHorseIds = new Set(state.entries.map((e) => e.horseId).filter(Boolean) as string[]);

  // 1. Beosztások ellenőrzése a központi szabályrendszerrel, majd az
  //    automatikus pihenés kiértékelése a hét eleji erőnlét alapján.
  normalizeAssignments(state);
  evaluateAutoRest(state, lines, "start");
  // A regenerációs párost még a hét elszámolásának elején rögzítjük.
  // Korábban a számláló csak a regeneráció után nőtt, de a teljesen
  // kipihent ló beosztását addigra törölte a rendszer — így a 24.
  // fejezet éppen akkor nem teljesült, ha a ló a hét végére kipihente
  // magát. A küldetéshez az számít, hogy ló és alkalmazott (nem Jack)
  // együtt volt beosztva a hét zárásakor érvényes beosztásban.
  const regenPairAtWeekClose = state.horseTasks
    .filter((t) => t.building === "regen")
    .some((t) => {
      const staff = groupStaff(state, "regen", t.slot);
      return Boolean(staff && !staff.isPlayer);
    });

  const xpEarned = new Map<string, number>();
  const addXp = (staffId: string | undefined, amount: number) => {
    if (staffId) xpEarned.set(staffId, (xpEarned.get(staffId) ?? 0) + amount);
  };

  // 2. Edzés a körkarámokban: minden ember a saját két lováért felel,
  //    a karám egységes programja szerint. Két kategória: célzott
  //    képességedzés (csak a kiválasztott alapképesség, szakági tapasztalat
  //    nélkül) és szakági edzés (szakági tapasztalat, elhanyagolható
  //    alapképesség-fejlődéssel). Automatikus pihenés alatt nincs edzés.
  let trainedThisWeek = false;
  const trainedHorseIds = new Set<string>();
  let jackTrainedThisWeek = false;
  let employeeTrainedThisWeek = false;
  for (const building of ["bigpen", "smallpen1", "smallpen2"] as const) {
    const pen = state.pens[building];
    const tasks = state.horseTasks.filter((t) => t.building === building).sort((a, b) => a.slot - b.slot);
    for (const task of tasks) {
      const horse = horseById.get(task.subjectId);
      if (!horse || isAutoResting(state, horse.id)) continue;
      const staffId = occupantStaff(state, building, groupStaffSlot(task.slot));
      const staff = staffId ? staffById.get(staffId) ?? null : null;
      if (!staff) continue; // inaktív lóhelyen nincs edzés
      if (pen.mode === "discipline") {
        const def = disciplineDef(pen.discipline);
        const teaching = 0.6 + staff.skills.teaching * 0.08;
        // Alapmennyiség: ugyanannyi, mint hivatalos versenyen való részvételért.
        const xpGain = CONFIG.disciplineXpBase * teaching
          * CONFIG.growth.disciplineTraining.discipline;
        const levelBefore = disciplineLevel(effectiveDisciplineXp(horse.disciplineXp, pen.discipline));
        horse.disciplineXp[pen.discipline] = clamp((horse.disciplineXp[pen.discipline] ?? 0) + xpGain, 0, 160);
        for (const related of def.related) {
          if (!isTrainableDiscipline(related)) continue;
          horse.disciplineXp[related] = clamp((horse.disciplineXp[related] ?? 0) + xpGain * 0.35, 0, 160);
        }
        // Az oktató lovasként is jártasságot szerez a gyakorolt szakágban.
        staff.disciplineXp = normalizeDisciplineXp(staff.disciplineXp);
        staff.disciplineXp[pen.discipline] = clamp(
          (staff.disciplineXp[pen.discipline] ?? 0) + xpGain * 0.8, 0, 160);
        ABILITY_KEYS.forEach((k, i) => {
          const weight = (def.horseWeights[i] ?? 0) / 100;
          if (weight <= 0) return;
          const gain = trainingGain(state, horse, staff, k, pen.intensity, building)
            * weight * CONFIG.growth.disciplineTraining.base;
          horse.abilities[k] = clamp(horse.abilities[k] + gain, 1, horse.potential[k]);
        });
        // Szakági edzés: 0,5 egység = 5 megismerési pont a beosztott ember
        // lóismeret-szorzójával, 70% szakági súly, 30% egyenletes elosztás.
        applyPotentialDiscovery(
          horse, disciplineDiscoveryWeights(pen.discipline),
          CONFIG.potentialDiscovery.disciplineTraining, staff.skills.knowledge,
        );
        const levelAfter = disciplineLevel(effectiveDisciplineXp(horse.disciplineXp, pen.discipline));
        if (levelAfter > levelBefore) {
          lines.push(`${horse.name} ${def.label} kiképzettsége új szintre lépett: ${DISCIPLINE_LEVELS[levelAfter]}.`);
        }
      } else {
        // Célzott képességedzés: elsősorban a kiválasztott alapképesség
        // fejlődik, a rejtett maximumot tiszteletben tartva; a mértéket az
        // aktuális érték, a maximum, az oktatókészség, az erőnlét és a
        // karámfejlesztés bónusza befolyásolja (trainingGain). Szakági
        // tapasztalatot alapértelmezetten nem ad (szorzó: 0,00).
        const gain = trainingGain(state, horse, staff, pen.ability, pen.intensity, building)
          * CONFIG.growth.abilityTraining.base;
        horse.abilities[pen.ability] = clamp(
          horse.abilities[pen.ability] + gain, 1, horse.potential[pen.ability]);
        // Képességedzés: 1,5 egység = 15 megismerési pont a beosztott ember
        // lóismeret-szorzójával, 70% az edzett, 15–15% a másodlagosokra.
        applyPotentialDiscovery(
          horse, abilityTrainingDiscoveryWeights(pen.ability),
          CONFIG.potentialDiscovery.abilityTraining, staff.skills.knowledge,
        );
      }
      horse.fatigue = clamp(horse.fatigue + (CONFIG.trainingFatigue[pen.intensity] ?? 15), 0, 100);
      trainedThisWeek = true;
      trainedHorseIds.add(horse.id);
      if (staff.isPlayer) jackTrainedThisWeek = true;
      else employeeTrainedThisWeek = true;
      if (state.story) {
        const st = state.story.stats;
        st.trainHorseWeeks += 1;
        if (pen.mode === "discipline") st.disciplineTrainHorseWeeks += 1;
        else st.abilityTrainHorseWeeks += 1;
        if (building === "bigpen" && horse.name === "Rusty") st.rustyBigPenWeeks += 1;
      }
      addXp(staff.id, 11 + pen.intensity * 3);
    }
  }

  if (state.story) {
    const st = state.story.stats;
    if (trainedThisWeek) st.trainingWeeks += 1;
    if (trainedHorseIds.size >= 2) st.twoHorseTrainWeeks += 1;
    if (jackTrainedThisWeek) st.jackTrainWeeks += 1;
    if (employeeTrainedThisWeek) st.employeeTrainWeeks += 1;
  }

  // 3. Lovarda: vendéglovagoltatás — kis fáradtság, rendszeres bevétel.
  //    A fegyelmezett és bátor lovak különösen hasznosak.
  if (state.buildings.lovarda >= 1) {
    const tasks = state.horseTasks.filter((t) => t.building === "lovarda").sort((a, b) => a.slot - b.slot);
    let lovardaIncome = 0;
    const staffSeen = new Set<string>();
    for (const task of tasks) {
      const horse = horseById.get(task.subjectId);
      if (!horse || isAutoResting(state, horse.id)) continue; // pihenő ló nem termel bevételt
      const staffId = occupantStaff(state, "lovarda", groupStaffSlot(task.slot));
      const staff = staffId ? staffById.get(staffId) ?? null : null;
      if (!staff) continue;
      lovardaIncome += lovardaIncomeFor(horse, staff);
      horse.fatigue = clamp(horse.fatigue + CONFIG.lovardaFatigue, 0, 100);
      if (state.story) state.story.stats.lovardaHorseWeeks += 1;
      if (!staffSeen.has(staff.id)) {
        staffSeen.add(staff.id);
        addXp(staff.id, CONFIG.lovardaStaffXp);
      }
    }
    if (lovardaIncome > 0) {
      state.money += lovardaIncome;
      addLedger("Lovardai bevétel (vendéglovagoltatás)", lovardaIncome);
      lines.push(`A lovarda ${lovardaIncome} $ bevételt hozott ezen a héten.`);
    }
  }

  // 4. Regeneráció és normál pihenés. Beosztás és nevezés nélküli ló
  //    automatikusan regenerálódik; a regenerációs istálló gyorsabb,
  //    felügyelővel és fejlesztéssel még gyorsabb.
  for (const horse of state.horses) {
    const task = horseTaskOf(state, horse.id);
    if (isAutoResting(state, horse.id)) {
      // Automatikus pihenés a főistállóban, normál ütemben; nem foglal
      // regenerációs istállóbeli helyet, eredeti beosztása megmarad.
      horse.fatigue = clamp(horse.fatigue + CONFIG.restFatigue, 0, 100);
    } else if (task?.building === "regen") {
      // Csak a ló saját csoportjának felügyelője gyorsít (legfeljebb két
      // lónak), az állatkezelése arányában; felügyelő nélkül is működik
      // a regeneráció, az alapütemben.
      const staff = groupStaff(state, "regen", task.slot);
      horse.fatigue = clamp(horse.fatigue + regenFatigueFor(state, staff), 0, 100);
      if (staff) {
        addXp(staff.id, 10);
        // Alkalmazott vagy Jack által végzett regeneráció: 0,5 egység
        // = 5 megismerési pont 50% állóképesség, 30% fegyelem, 20% bátorság
        // elosztásban, a beosztott ember lóismeret-szorzójával.
        applyPotentialDiscovery(
          horse, regenerationDiscoveryWeights(),
          CONFIG.potentialDiscovery.regeneration, staff.skills.knowledge,
        );
      }
      if (horse.fatigue <= 0) clearHorseTask(state, horse.id);
    } else if (!task && !enteredHorseIds.has(horse.id)) {
      horse.fatigue = clamp(horse.fatigue + CONFIG.restFatigue, 0, 100);
    }
  }

  if (state.story && regenPairAtWeekClose) {
    state.story.stats.regenPairWeeks += 1;
  }

  // 5. Tenyésztés páronként és vemhességek. Kísérlethez kanca, mén és a
  //    pár saját felügyelője (alkalmazott vagy a játékos) kell — egy ember
  //    legfeljebb egy párhoz tartozhat. Hiányzó résztvevő esetén az adott
  //    pár még nem aktív, kísérlet nem indul, a többi pár működhet.
  //    Sikertelen fogantatás után mindenki a helyén marad, következő héten
  //    új kísérlet történik. Sikeres fogantatáskor a kanca vemhesen a
  //    tenyészistállóban marad és foglalja a párhelyet, a mén (és
  //    konfiguráció szerint a pár felügyelője) azonnal felszabadul, a
  //    leendő csikónak főistállóbeli hely foglalódik.
  const pairs = breedingPairs(state.buildings.breeding);
  const breedingStaffWorked = new Set<string>();
  const breedingStaffToRelease = new Set<string>();
  let inactiveBreedingNoted = false;
  for (let pair = 0; pair < pairs; pair++) {
    const mareId = occupantHorse(state, "breeding", pair * 2);
    const stallionId = occupantHorse(state, "breeding", pair * 2 + 1);
    if (!mareId || !stallionId) continue;
    const mare = horseById.get(mareId);
    const stallion = horseById.get(stallionId);
    if (!mare || !stallion || mare.pregnantWeeksLeft !== null) continue;
    const breedingStaff = groupStaff(state, "breeding", pair * 2);
    if (isAutoResting(state, mare.id) || isAutoResting(state, stallion.id)) {
      if (!inactiveBreedingNoted) {
        inactiveBreedingNoted = true;
        lines.push("A tenyésztés ezen a héten nem aktív: az egyik résztvevő automatikus pihenésen van. A beosztások megmaradnak.");
      }
      continue;
    }
    if (CONFIG.breedingStaffRequired && !breedingStaff) {
      if (!inactiveBreedingNoted) {
        inactiveBreedingNoted = true;
        lines.push("Egy tenyészpár még nem aktív: saját felügyelő (alkalmazott vagy te magad) nélkül nem indulhat kísérlet. A páros a helyén marad.");
      }
      continue;
    }
    if (freeStablePlaces(state) < 1) {
      // Nincs szabad vagy lefoglalható férőhely: nem történhet fogantatás.
      if (!inactiveBreedingNoted) {
        inactiveBreedingNoted = true;
        lines.push("A tenyésztés nem aktív: nincs szabad főistállóbeli férőhely a leendő csikónak (a vemhes kancák foglalásai is számítanak) — bővítsd a főistállót.");
      }
      continue;
    }
    const chance = clamp(
      CONFIG.breedingBaseChance + Math.max(0, state.buildings.breeding - 1) * 0.06
      + (breedingStaff ? breedingStaff.skills.handling * 0.025 : 0),
      0, 0.92,
    );
    mare.fatigue = clamp(mare.fatigue + 12, 0, 100);
    stallion.fatigue = clamp(stallion.fatigue + 12, 0, 100);
    if (breedingStaff) breedingStaffWorked.add(breedingStaff.id);
    if (rand01() < chance) {
      mare.pregnantWeeksLeft = CONFIG.pregnancyWeeks;
      mare.pregnantSire = stallion.name;
      const fee = breedingFeeFor(state);
      state.money -= fee;
      addLedger(`Tenyésztési díj: ${stallion.name} × ${mare.name}`, -fee);
      lines.push(`${mare.name} vemhes lett ${stallion.name} csikójával — az ellésig a tenyészistállóban marad (kb. ${CONFIG.pregnancyWeeks} hét), a főistállóban helyet foglaltunk az utódnak. A mén${CONFIG.breedingStaffReleasedAfterPregnancy ? " és a pár felügyelője" : ""} felszabadult.`);
      // A mén azonnal felszabadul; a pár felügyelőjének felszabadítása
      // konfigurálható, a többi pár felügyelője marad.
      clearHorseTask(state, stallion.id);
      stallion.breedCooldownWeeks = CONFIG.breedingCooldownWeeks;
      if (breedingStaff) breedingStaffToRelease.add(breedingStaff.id);
    } else {
      lines.push(`${mare.name} és ${stallion.name} párosítása ezen a héten nem járt vemhességgel — a résztvevők a helyükön maradnak, jövő héten automatikusan új kísérlet történik.`);
    }
  }
  for (const staffId of breedingStaffWorked) addXp(staffId, 12);
  if (CONFIG.breedingStaffReleasedAfterPregnancy) {
    for (const staffId of breedingStaffToRelease) clearStaffTask(state, staffId);
  }
  for (const horse of [...state.horses]) {
    if (horse.pregnantWeeksLeft !== null) {
      horse.fatigue = clamp(horse.fatigue - 18, 0, 100);
      horse.pregnantWeeksLeft -= 1;
      if (horse.pregnantWeeksLeft <= 0) {
        horse.pregnantWeeksLeft = null;
        horse.breedCooldownWeeks = CONFIG.breedingCooldownWeeks;
        const sire = state.horses.find((h) => h.name === horse.pregnantSire) ?? horse;
        const foal = breedFoal(sire, horse, state.horses.map((h) => h.name));
        state.horses.push(foal);
        horseById.set(foal.id, foal);
        if (state.story) state.story.stats.horsesBought += 1;
        // Az elléskor a kanca felszabadul, a párhely újra használható.
        clearHorseTask(state, horse.id, true);
        lines.push(`Megszületett ${foal.name} (${foal.sex}, ${breedLabel(foal.breed)}) — ${foal.sire} × ${foal.dam} utódja, a főistállóba került. ${horse.name} felszabadult a tenyészistállóból.`);
        addNews(state, `Csikó született a Rockridge Ranchon: ${foal.name}.`);
        horse.pregnantSire = undefined;
      }
    }
    if (horse.raisingWeeks > 0) horse.raisingWeeks -= 1;
    if (horse.breedCooldownWeeks > 0) horse.breedCooldownWeeks -= 1;
  }

  // 6. Hivatalos versenyek hétváltáskor, rivális farmok nevezéseivel.
  const completeEntries = state.entries.filter((e) => e.horseId && e.staffId);
  for (const entry of state.entries) {
    if (!(entry.horseId && entry.staffId) && entry.feePaid) {
      const comp = state.competitions.find((c) => c.id === entry.competitionId);
      if (comp) {
        state.money += comp.entryFee;
        addLedger(`Hiányos nevezés díjának visszafizetése: ${comp.name}`, comp.entryFee);
        lines.push(`Egy hiányos nevezés díját visszafizették (${comp.name}).`);
      }
    }
  }
  const byCompetition = new Map<string, Entry[]>();
  for (const entry of completeEntries) {
    const list = byCompetition.get(entry.competitionId) ?? [];
    list.push(entry);
    byCompetition.set(entry.competitionId, list);
  }
  const usedRivalHorseIds = new Set<string>();
  const usedRivalRiderIds = new Set<string>();
  const compHorseIds = new Set<string>();
  let jackCompetedThisWeek = false;
  for (const [compId, entries] of byCompetition) {
    const comp = state.competitions.find((c) => c.id === compId);
    if (!comp) continue;
    const def = disciplineDef(comp.discipline);
    interface Scored {
      horse: Horse; rider: Staff | null; ranchName: string;
      score: number; isPlayer: boolean;
    }
    const scored: Scored[] = [];
    for (const entry of entries) {
      const horse = horseById.get(entry.horseId as string);
      const rider = staffById.get(entry.staffId as string) ?? null;
      if (!horse) continue;
      if (!entry.feePaid) {
        state.money -= comp.entryFee;
        addLedger(`Nevezési díj: ${comp.name}`, -comp.entryFee);
        entry.feePaid = true;
      }
      scored.push({
        horse, rider, ranchName: "Rockridge Ranch", isPlayer: true,
        score: competitionScore(horse, rider, comp.discipline, rand(0, 100)),
      });
    }
    // Riválisok: tartós lovak és lovasok, ugyanaz a pontszámképlet.
    for (const rival of selectRivalEntries(state, comp, usedRivalHorseIds, usedRivalRiderIds)) {
      scored.push({
        horse: rival.horse, rider: rival.rider,
        ranchName: `${rival.ranch.emblem} ${rival.ranch.name}`, isPlayer: false,
        score: competitionScore(rival.horse, rival.rider, comp.discipline, rand(0, 100)),
      });
    }
    scored.sort((a, b) => b.score - a.score);
    let raceReputation = 0;
    let raceTrophy: RaceResult["trophy"] = null;
    const rows: RaceResultRow[] = scored.map((entry, index) => {
      const place = index + 1;
      const prize = Math.round(comp.prizePool * (PRIZE_SHARES[index] ?? 0));
      const row: RaceResultRow = {
        place,
        horseName: entry.horse.name,
        riderName: entry.rider?.name ?? "—",
        ranchName: entry.ranchName,
        score: Math.round(entry.score * 10) / 10,
        prize,
        isPlayer: entry.isPlayer,
      };
      if (!entry.isPlayer) return row;
      const horse = entry.horse;
      const feedback = raceFeedback(horse, entry.rider, comp.discipline, place, scored.length);
      row.feedback = feedback;
      horse.starts += 1;
      state.totalStarts += 1;
      if (place <= 3) state.podiums += 1;
      compHorseIds.add(horse.id);
      if (entry.rider?.isPlayer) jackCompetedThisWeek = true;
      if (state.story) {
        const st = state.story.stats;
        st.disciplineLastStartWeek[comp.discipline] = state.absWeek;
        st.horseLastStartWeek[horse.id] = state.absWeek;
        if (entry.rider?.isPlayer) st.jackStarts += 1;
        else if (entry.rider) st.employeeStarts += 1;
        st.startsByTier[comp.tier] = (st.startsByTier[comp.tier] ?? 0) + 1;
        if (place <= 3) st.podiumsByTier[comp.tier] = (st.podiumsByTier[comp.tier] ?? 0) + 1;
        if (place === 1) st.winsByTier[comp.tier] = (st.winsByTier[comp.tier] ?? 0) + 1;
        st.prizeMoney += prize;
      }
      if (place === 1) {
        state.totalWins += 1;
        if (comp.tier >= 3) state.tier3Wins += 1;
        // Szakágankénti győzelmi nyilvántartás: ez nyitja meg a következő
        // presztízsszintet ugyanebben a versenyszámban (a hírnévküszöb
        // mellett). Az első ilyen győzelemről külön sor is készül.
        state.disciplineTierWins = state.disciplineTierWins ?? {};
        const newlyQualified = comp.tier < 5
          && !competitionWinRequirementMet(state, comp.tier + 1, comp.discipline);
        const winKey = disciplineTierWinKey(comp.discipline, comp.tier);
        state.disciplineTierWins[winKey] = (state.disciplineTierWins[winKey] ?? 0) + 1;
        if (newlyQualified) {
          const nextTier = comp.tier + 1;
          const threshold = REPUTATION_LEVELS[nextTier - 1]?.threshold ?? 0;
          lines.push(
            `Új lehetőség: a ${def.label} győzelemmel a(z) ${prestigeLabel(nextTier)} ` +
            `${def.label} nevezés győzelmi feltétele teljesült — hozzá már csak ` +
            `${threshold} hírnévpont kell.`,
          );
        }
        addNews(state, `${horse.name} megnyerte a(z) ${comp.name} versenyt!`);
        // Minden megnyert hivatalos verseny után trófea jár a farmnak; a
        // típusa a presztízsszinttől függ, formájában és anyagában is eltér.
        // Csak a farmhoz tartozik, 48 hetes ciklusonként különítve.
        const prestige = prestigeDef(comp.tier);
        state.farmTrophies.unshift({
          id: uid(),
          cycle: Math.floor(state.absWeek / 48),
          title: comp.name,
          discipline: comp.discipline,
          tier: comp.tier,
          place,
          horseName: horse.name,
          riderName: entry.rider?.name ?? "",
          when,
        });
        raceTrophy = {
          tier: comp.tier, label: prestige.trophyLabel, desc: prestige.trophyDesc,
          horseName: horse.name, riderName: entry.rider?.name ?? "",
        };
        lines.push(`Győzelem! A farm trófeát kapott: ${prestige.trophyDesc} (${prestigeLabel(comp.tier)}).`);
      }
      horse.fatigue = clamp(horse.fatigue + def.fatigue, 0, 100);
      // Szakági jártasság lónak és lovasnak is: a részvétel is fejleszt
      // (győzelem nem kell). Ranch versatilityben nincs saját képzettség:
      // a négy összetevő szakág mindegyike ugyanannyit kap, így az
      // átlaguk pontosan egy szakági tapasztalatnyit nő.
      const levelBefore = disciplineLevel(effectiveDisciplineXp(horse.disciplineXp, comp.discipline));
      // Alapmennyiség: ugyanannyi, mint egy teljes heti szakági edzésért.
      const disciplineGain = CONFIG.disciplineXpBase * CONFIG.growth.competition.discipline;
      const gainTargets = def.kind === "composite" && def.compositeOf
        ? def.compositeOf
        : isTrainableDiscipline(comp.discipline) ? [comp.discipline] : [];
      for (const target of gainTargets) {
        horse.disciplineXp[target] = clamp(
          (horse.disciplineXp[target] ?? 0) + disciplineGain, 0, 160);
        if (entry.rider) {
          entry.rider.disciplineXp = normalizeDisciplineXp(entry.rider.disciplineXp);
          entry.rider.disciplineXp[target] = clamp(
            (entry.rider.disciplineXp[target] ?? 0) + disciplineGain, 0, 160);
        }
      }
      for (const related of def.related) {
        if (!isTrainableDiscipline(related)) continue;
        horse.disciplineXp[related] = clamp(
          (horse.disciplineXp[related] ?? 0) + disciplineGain * 0.35, 0, 160);
      }
      // Alapképességek: versenyzéssel sokkal lassabban fejlődnek, mint edzéssel.
      ABILITY_KEYS.forEach((k, i) => {
        const weight = (def.horseWeights[i] ?? 0) / 100;
        if (weight <= 0) return;
        const gain = trainingGain(state, horse, entry.rider, k, 2, "competition")
          * weight * CONFIG.growth.competition.base;
        horse.abilities[k] = clamp(horse.abilities[k] + gain, 1, horse.potential[k]);
      });
      // Verseny: 1 egység = 10 megismerési pont a lovas lóismeret-szorzójával,
      // 70% szakági súly, 30% egyenletes elosztás.
      if (entry.rider) {
        applyPotentialDiscovery(
          horse, disciplineDiscoveryWeights(comp.discipline),
          CONFIG.potentialDiscovery.competition, entry.rider.skills.knowledge,
        );
      }
      const levelAfter = disciplineLevel(effectiveDisciplineXp(horse.disciplineXp, comp.discipline));
      if (levelAfter > levelBefore) {
        lines.push(`${horse.name} ${def.label} kiképzettsége új szintre lépett: ${DISCIPLINE_LEVELS[levelAfter]}.`);
      }
      state.disciplineKnowledge[comp.discipline] = (state.disciplineKnowledge[comp.discipline] ?? 0) + 1;
      horse.results.unshift({
        label: comp.name, place, field: scored.length, prize, when,
        rider: entry.rider?.name, feedback,
      });
      horse.results = horse.results.slice(0, 14);
      state.resultsLog.unshift({
        when, competition: comp.name, discipline: comp.discipline,
        horseName: horse.name, riderName: entry.rider?.name ?? "",
        place, field: scored.length, prize, feedback,
      });
      if (prize > 0) {
        state.money += prize;
        horse.prizeMoney += prize;
        addLedger(`Versenydíj: ${horse.name} (${place}. hely)`, prize);
        state.bestPrize = Math.max(state.bestPrize, prize);
      }
      const repGain = reputationGainForPlace(place, comp.tier);
      state.reputation += repGain;
      raceReputation += repGain;
      if (entry.rider) {
        entry.rider.results.unshift({ label: comp.name, place, when });
        entry.rider.results = entry.rider.results.slice(0, 14);
        addXp(entry.rider.id, 16 + Math.max(0, 7 - place) * 3);
      }
      return row;
    });
    races.push({
      competitionId: comp.id, name: comp.name, discipline: comp.discipline,
      tier: comp.tier, reputationGain: raceReputation, rows, trophy: raceTrophy,
    });
  }
  state.resultsLog = state.resultsLog.slice(0, 80);
  state.farmTrophies = state.farmTrophies.slice(0, 400);
  state.entries = []; // az egyszeri nevezések lezárultak, mindenki felszabadult

  // 7. XP és képességpontok (arany pluszjel a portrén, megszakító ablak nélkül).
  for (const [staffId, amount] of xpEarned) {
    const person = staffById.get(staffId);
    if (!person) continue;
    gainStaffXp(person, amount, lines);
  }
  for (const person of state.staff) {
    if (person.unavailableWeeks > 0) person.unavailableWeeks -= 1;
  }

  // 8. Pénzügyi elszámolás.
  const costs = weeklyCosts(state);
  if (costs.salaries > 0) { state.money -= costs.salaries; addLedger("Alkalmazotti fizetések", -costs.salaries); }
  if (costs.upkeep > 0) { state.money -= costs.upkeep; addLedger("Lovak ellátása (takarmány, alom, patkolás)", -costs.upkeep); }
  state.ledger = state.ledger.slice(0, 100);
  if (state.money < 0) {
    lines.push("A kassza mínuszban van — versenydíjakból, lovardai bevételből, lóeladásból vagy az újság vevőajánlataiból juthatsz bevételhez. A játék folytatható.");
  }
  const repLevelBefore = reputationLevel(repBefore).level;
  const repLevelAfter = reputationLevel(state.reputation).level;
  if (repLevelAfter > repLevelBefore) {
    lines.push(`A farm hírneve új szintre lépett: ${reputationLevel(state.reputation).label}! Több versenyhely jár, a rangosabb szint pedig azokban a szakágakban nyílik meg, ahol az eggyel alacsonyabb szinten már van győzelmed.`);
    addNews(state, `A Rockridge Ranch hírneve új szintre lépett: ${reputationLevel(state.reputation).label}.`);
  }

  // 9. Automatikus pihenés kiértékelése a hét végi erőnlét alapján: a
  //    küszöb alá eső ló pihenni megy (helye fenntartva), a kipihent ló
  //    visszatér eredeti feladatához.
  evaluateAutoRest(state, lines, "end");

  // Történeti számlálók a hét zárásakor (a jutalom jóváírása előtt).
  if (state.story) {
    const st = state.story.stats;
    if (state.money > moneyAtWeekStart) st.profitWeeks += 1;
    if (compHorseIds.size >= 2) st.twoHorseCompWeeks += 1;
    if (employeeTrainedThisWeek && jackCompetedThisWeek) {
      st.employeeTrainJackCompWeeks += 1;
    }
    const jack = state.staff.find((p) => p.isPlayer);
    const jackIdle = Boolean(jack)
      && !state.staffTasks.some((t) => t.subjectId === jack?.id)
      && !jackCompetedThisWeek;
    if (employeeTrainedThisWeek && jackIdle) st.employeeTrainJackIdleWeeks += 1;
    const anyResting = state.horses.some((horse) =>
      !horseTaskOf(state, horse.id)
      && !enteredHorseIds.has(horse.id)
      && horse.pregnantWeeksLeft === null);
    if (anyResting) st.restingWeeks += 1;
    if (averageFitness(state) >= 80) st.fitness80Weeks += 1;
  }

  // 10. Történet (fejezetcélok kiértékelése a hét eredményei alapján),
  //     következő hét inicializálása (48 hetes ciklus, évszám nélkül).
  lines.push(...advanceStory(state));
  state.absWeek += 1;
  state.week += 1;
  if (state.week > 4) { state.week = 1; state.month = (state.month + 1) % 12; }
  planFutureEvents(state);
  state.competitions = generateWeekCompetitions(state);
  refreshNewspaper(state);

  // 11. Megérkező eladási ajánlatok és álláshirdetésre jelentkezők.
  for (const listing of state.saleListings) {
    const horse = state.horses.find((h) => h.id === listing.horseId);
    if (!horse) continue;
    for (const offer of listing.offers) {
      if (!offer.rejected && !offer.notified && offer.arrivesAbsWeek <= state.absWeek) {
        offer.notified = true;
        lines.push(`Ajánlat érkezett ${horse.name} lóra: ${offer.buyer} ${offer.amount} $-t ajánl — a főistállóban vagy az újságban elfogadhatod.`);
      }
    }
  }
  const applicantLine = maybeGenerateApplicant(state);
  if (applicantLine) lines.push(applicantLine);

  state.rngState = getRngState();
  return {
    state,
    report: {
      title: `${when} — versenyeredmények`,
      races, lines, income, expenses,
      reputationChange: state.reputation - repBefore,
    },
  };
}


// ── Naptár ───────────────────────────────────────────────────────────────────
export interface CalendarWeek {
  absWeek: number; month: number; week: number; isCurrent: boolean;
  planned: PlannedEvent[]; foalings: string[];
}
export function calendarWeeks(state: GameState, count = 12): CalendarWeek[] {
  const result: CalendarWeek[] = [];
  for (let i = 0; i < count; i++) {
    const absWeek = state.absWeek + i;
    const { month, week } = absWeekToDate(state, absWeek);
    result.push({
      absWeek, month, week, isCurrent: i === 0,
      planned: state.plannedEvents.filter((p) => p.absWeek === absWeek),
      foalings: state.horses
        .filter((h) => h.pregnantWeeksLeft !== null && state.absWeek + h.pregnantWeeksLeft === absWeek)
        .map((h) => h.name),
    });
  }
  return result;
}
