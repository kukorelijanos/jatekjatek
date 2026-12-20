import {
ABILITIES, BREEDS, BUILDINGS, BUYER_TEMPLATES, CONFIG, DEFAULT_PROTAGONIST,
DISCIPLINES, DISCIPLINE_LEVELS, DISCIPLINE_XP_THRESHOLDS, EVENT_DISCIPLINES,
INHERITANCE, OFFICIAL_DISCIPLINES, PRESTIGE_LEVELS, PRIZE_SHARES,
REPUTATION_GAIN_BY_PLACE, REPUTATION_LEVELS, RIDER_SKILLS, RIVAL_DEFS,
RIVAL_HORSE_TIERS, SECONDARY_ABILITIES, SKILL_SALARY_TABLE, STAFF_SKILLS,
TALENT_BUDGETS, TIER_DATA, TRAINABLE_DISCIPLINES, abilityLabel, bunkCapacity,
disciplineLabel, potentialDiscoveryMultiplier, regenCapacity, skillLabel,
stableCapacity,
type BuildingKey, type DisciplineDef, type PrestigeTier
} from "./game";
import { STORY_CHAPTERS } from "./story";

// A szabályrendszer szöveges exportja. A táblázatok jelentős része közvetlenül
// a játék állandóiból készül, hogy a letölthető .txt ne avuljon el csendben a
// kódhoz képest. A képletek magyarázata kézzel írt, közérthető leírás.

const line = (char = "=", count = 78) => char.repeat(count);
const pct = (value: number) => `${Math.round(value * 100)}%`;
const num = (value: number) => value.toLocaleString("hu-HU");
const money = (value: number) => `${num(Math.round(value))} $`;
const dec = (value: number) => value.toLocaleString("hu-HU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function heading(lines: string[], title: string) {
  lines.push("", line("="), title, line("="), "");
}

function disciplineWeights(def: DisciplineDef): string[] {
  const horse = ABILITIES.map((ability, i) =>
    `${ability.label} ${def.horseWeights[i] ?? 0}`).join("; ");
  const rider = RIDER_SKILLS.map((skill, i) =>
    `${skillLabel(skill)} ${def.riderWeights[i] ?? 0}`).join("; ");
  return [
    `  Ló súlyai: ${horse}.`,
    `  Lovas súlyai: ${rider}.`,
  ];
}

function disciplineBlock(def: DisciplineDef): string[] {
  const category = def.category === "regular"
    ? "rendszeres hivatalos versenyszám"
    : def.category === "periodic"
      ? "időszakos hivatalos versenyszám"
      : "csak véletlenszerű esemény";
  const kind = def.kind === "official"
    ? "saját szakági képzettséggel"
    : def.kind === "composite"
      ? "saját szakági képzettség nélkül, négy szakág átlagával"
      : def.kind === "event-horse"
        ? "csak lovat kér, a ló képességei döntenek"
        : def.kind === "event-appearance"
          ? "lovat és lovast kér, képesség nem számít"
          : "csak lovat kér, siker esetén vételi ajánlat jár";
  const rows = [
    `${def.label} — ${category}; ${kind}.`,
    `  Táv/feladat: ${def.distance}. Fáradtság: +${def.fatigue} pont.`,
    `  Minimum hírnévszint: ${def.minRepLevel}.`,
    ...disciplineWeights(def),
  ];
  if (def.category !== "event") {
    rows.push(
      `  Pontszámarány: ló ${pct(def.mix[0])}, lovas ${pct(def.mix[1])}, ` +
      `szakági kiképzettség ${pct(def.mix[2])}, véletlen ${pct(def.mix[3])}.`,
    );
    rows.push(
      `  Rokon szakágak: ${def.related.length > 0
        ? def.related.map((key) => disciplineLabel(key)).join(", ")
        : "nincs"}.`,
    );
  }
  if (def.compositeOf) {
    rows.push(
      `  Összetevő szakágak: ${def.compositeOf.map((key) => disciplineLabel(key)).join(", ")}.`,
    );
  }
  if (def.category === "event") {
    if (def.eventThreshold !== undefined) {
      rows.push(`  Siker küszöbe: ${def.eventThreshold} pont.`);
    }
    rows.push(
      `  Alapdíj: ${money(def.eventReward ?? 0)}. ` +
      `Hírnév siker esetén: +${def.eventReputation ?? 0}` +
      `${def.kind === "event-police" ? " (a rendőrségi siker külön +3 hírnevet ad)" : ""}.`,
    );
  }
  rows.push(`  Leírás: ${def.desc}`);
  return rows;
}

export function rulesTextExport(): string {
  const lines: string[] = [
    line("="),
    "ROCKRIDGE RANCH — SZABÁLYRENDSZER ÉS MATEK",
    line("="),
    "",
    "Ez a fájl a játék jelenlegi szabályait és számításait írja le közérthető",
    "formában. Sima szövegfájl (.txt), ezért bármelyik szövegszerkesztőben",
    "megnyitható, átírható, megjegyzésekkel ellátható és visszaküldhető.",
    "",
    "FONTOS SZERKESZTÉSI MEGJEGYZÉS",
    "-----------------------------",
    "Ez a fájl leírás, nem a játék futtatható beállításfájlja. Ha itt átírsz egy",
    "számot, attól önmagában még nem változik meg a játék. A fájl végén külön",
    "paraméterjegyzék van „Saját érték / megjegyzés” sorokkal: oda beírhatod,",
    "mit szeretnél másképp, és a módosítást a kódban kell átvezetni. A legtöbb",
    "egyensúlyi érték helyét is megadom, hogy könnyen megtalálható legyen.",
    "",
    "A táblázatok jelentős része a játék aktuális állandóiból készül, ezért",
    "letöltéskor a jelenlegi értékeket mutatja. A képletekben a „×” szorzást,",
    "a „/” osztást, a „clamp” pedig azt jelenti, hogy az eredményt a játék a",
    "megadott alsó és felső határ közé szorítja.",
    "",
    "TARTALOM",
    "-------",
    "1.  Miért csak helyi verseny volt a 24. fejezetig, és mi változott?",
    "2.  Kezdés, idő, mentés és a hét elszámolása",
    "3.  Beosztások és automatikus pihenés",
    "4.  Épületek, férőhelyek és építési árak",
    "5.  Lovak: képességek, potenciál, fajták, becslés és piaci érték",
    "6.  Emberek: képességek, fizetés, XP és felvétel",
    "7.  Edzés, szakági jártasság, pihenés, lovarda és tenyésztés",
    "8.  Hírnév és hivatalos versenyek",
    "9.  Versenypontszám, ellenfelek, díjak és esélyjelzés",
    "10. Hivatalos versenyszámok táblázata",
    "11. Csak eseményként szereplő lovas dolgok",
    "12. Véletlenszerű események",
    "13. Újság, lóvétel, lóeladás, álláskeresők és vevők",
    "14. Pénzügyek és heti előrejelzés",
    "15. Történeti küldetések és zárolások",
    "16. Naptár, tervezett versenyek és bajnokságok",
    "17. Véletlen, kerekítés, korlátok és apró sajátosságok",
    "18. Szerkeszthető paraméterjegyzék",
  ];

  heading(lines, "1. MIÉRT CSAK HELYI VERSENY VOLT A 24. FEJEZETIG, ÉS MI VÁLTOZOTT?");
  lines.push(
    "A probléma oka nem az volt, hogy a játékos rosszul nevezett volna. Két",
    "külön zár egyszerre működött:",
    "",
    "1. TÖRTÉNETI PLAFON",
    "   A hivatalos verseny az 5. fejezettől volt elérhető, de a megyei szintet",
    "   a kód külön is visszatartotta a 27. fejezetig, az államit a 38.-ig, a",
    "   regionálist és országost pedig a 46.-ig. Ezért a 24. fejezetnél még",
    "   akkor sem jelenhetett meg megyei verseny, ha a farm hírneve már elég",
    "   magas volt hozzá. A zárolt kártyák nem is látszottak, ezért úgy tűnt,",
    "   mintha egyáltalán nem létezne magasabb verseny.",
    "",
    "2. TÚL MAGAS HÍRNÉVKÜSZÖBÖK",
    "   A farm 12 hírnévponttal indul. Helyi versenyen győzelemért 4, második",
    "   helyért 3, harmadikért 2, negyedikért 1 pont jár. A megyei szinthez",
    "   korábban 30, az államihoz 90, a regionálishoz 200, az országoshoz 400",
    "   pont kellett. Ez a tényleges pontszerzéshez képest túl lassú volt.",
    "",
    "A JAVÍTÁS ÉS A JELENLEGI SZABÁLY",
    "-------------------------------",
    "- Az 5. fejezet után megszűnt a versenyszintek történeti plafonja.",
    "  Onnantól a presztízsszinteket nem a történet, hanem két feltétel",
    "  együtt szabályozza: a hírnév és a szakágankénti győzelem.",
    "- A hírnévküszöbök: megyei 25, állami 80, regionális 150, országos",
    "  400 pont. Ezek szándékosan magasak.",
    "- Emellett minden versenyszámban külön legalább egy győzelem kell az",
    "  eggyel alacsonyabb kategóriában: megyei galopp csak megnyert helyi",
    "  galopp után nevezhető, állami galopphoz megyei galoppgyőzelem kell,",
    "  és így tovább. Másik szakág győzelme nem nyitja meg a szintet.",
    "- Betöltéskor a játék a farmtrófeákból feltölti a szakágankénti",
    "  győzelmi nyilvántartást, így a korábban megszerzett győzelmek",
    "  számítanak. A feltételeknek nem megfelelő kártyák lekerülnek",
    "  (nevezési díjuk visszajár), az üres heti helyeket pedig alacsonyabb",
    "  szintű, még meg nem nyert szakágú verseny tölti ki.",
    "- A versenyablak megmutatja, hány hírnévpont és melyik győzelem",
    "  hiányzik; a tulajdonosi ház Hírnév füle szakáganként is listázza a",
    "  legmagasabb elérhető szintet és a győzelmeket.",
    "- A kisebb versenyek magasabb hírnévnél sem tűnnek el: a kínálat bővül.",
    "",
    "A 24. FEJEZET HIBÁJA",
    "--------------------",
    "A regenerációs küldetés korábban csak a regeneráció után ellenőrizte,",
    "hogy van-e ló és alkalmazott az istállóban. Ha a ló a hét végére teljesen",
    "kipihente magát, a beosztása addigra automatikusan törlődött, ezért a",
    "közös hét nem számított. Most a játék a hét elszámolásának elején rögzíti",
    "a beosztást. A kipihentség tehát már nem bünteti a játékost.",
    "",
    "A meglévő elakadt mentést a játék betöltéskor megpróbálja felszabadítani:",
    "ha a 24. fejezet küldetése óta legalább egy hét eltelt, és alkalmazott van",
    "beosztva a regenerációs istállóba, jóváírja a hiányzó hetet. Ha az",
    "alkalmazott már nincs ott, újra be kell osztani egy lovat és egy",
    "alkalmazottat, majd meg kell várni a hét zárását. Jack önmagában nem",
    "számít alkalmazottnak ennél a küldetésnél.",
  );

  heading(lines, "2. KEZDÉS, IDŐ, MENTÉS ÉS A HÉT ELSZÁMOLÁSA");
  lines.push(
    "ÚJ JÁTÉK",
    "--------",
    `- Főszereplő: ${DEFAULT_PROTAGONIST.name}. Nincs karakteralkotás.`,
    `- Kezdő pénz: ${money(CONFIG.startMoney)}.`,
    `- Kezdő hírnév: ${CONFIG.startReputation} pont (1. szint, Ismeretlen farm).`,
    "- Kezdő dátum: Március, W1. Nincs évszám és nincs öregedés.",
    "- Kezdő ló: Rusty, mén, American Quarter Horse.",
    "- Jack kezdetben az egyetlen dolgozó. Nem kap fizetést, nem foglal",
    "  barakkférőhelyet és nem bocsátható el.",
    "- Kezdő épületek: tulajdonosi ház 1. szint, főistálló 1. szint,",
    "  nagy körkarám 1. szint. Minden más épület 0. szinten van, vagyis",
    "  előbb meg kell építeni.",
    "- Jack kezdő képességei:",
  );
  for (const skill of STAFF_SKILLS) {
    lines.push(`  ${skill.label}: ${DEFAULT_PROTAGONIST.skills[skill.key]}/10.`);
  }
  lines.push(
    "- Jack és Rusty szakági jártassága induláskor: Quarter 18 XP,",
    "  Hordókerülés 12 XP. A többi szakág 0 XP-ről indul.",
    "- Rusty fáradtsága induláskor 5 pont, vagyis erőnléte 95%.",
    "- Rusty képességei véletlenszerűek, de legalább a saját rejtett",
    "  potenciáljának körülbelül 55–82%-át elérik képességenként.",
    "",
    "IDŐ",
    "---",
    "- Egy hónap 4 hétből áll: W1, W2, W3, W4.",
    "- Egy teljes naptári ciklus 48 hét. December W4 után Január W1 következik.",
    "- Évszakok: December–Február tél, Március–Május tavasz,",
    "  Június–Augusztus nyár, Szeptember–November ősz. Az évszak jelenleg",
    "  elsősorban jelzés, önálló gazdasági szorzója nincs.",
    `- Sebességek: szünet; normál ${dec(CONFIG.speedSecondsPerWeek[1] ?? 5)} másodperc/hét; ` +
      `kétszeres ${dec(CONFIG.speedSecondsPerWeek[2] ?? 2.5)} másodperc/hét; ` +
      `négyszeres ${dec(CONFIG.speedSecondsPerWeek[3] ?? 1.25)} másodperc/hét.`,
    "- Szóköz: szünet és folytatás.",
    "- Adatlap, naptár, újság, nevezés, versenyeredmény, párbeszéd, beállítás",
    "  és véletlenszerű esemény alatt az idő automatikusan megáll.",
    "",
    "A HÉT ELSZÁMOLÁSA",
    "-----------------",
    "A hét oszthatatlan egység. A játék nem ad részleges jutalmat azért, ha",
    "valaki a hét közepén rövid időre be volt osztva valahova. A hét zárásakor",
    "az akkor érvényes beosztás számít, és minden hét pontosan egyszer",
    "számolódik el. A sorrend nagyjából ez:",
    "",
    "1. Érvénytelen vagy ütköző beosztások rendbetétele.",
    "2. Automatikus pihenés ellenőrzése a hét eleji erőnlét alapján.",
    "3. Körkarám-edzések.",
    "4. Lovardai vendéglovagoltatás és bevétel.",
    "5. Regeneráció és normál pihenés.",
    "6. Tenyésztési kísérletek, vemhességek és ellések.",
    "7. Hivatalos versenyek, díjak, hírnév és trófeák.",
    "8. XP és képességpontok.",
    "9. Fizetések és lovak ellátási költsége.",
    "10. Automatikus pihenés újbóli ellenőrzése.",
    "11. Történeti célok ellenőrzése.",
    "12. Következő hét versenyeinek és újságjának elkészítése.",
    "",
    "MENTÉS",
    "------",
    "- Három mentési hely van.",
    "- A játék minden módosítás után automatikusan ment az aktív helyre.",
    "- Manuális mentés is van a beállításokban.",
    "- A mentés a teljes játékállapotot tartalmazza: lovakat, embereket,",
    "  épületeket, beosztásokat, nevezéseket, történetet, riválisokat,",
    "  pénzügyeket, eredményeket és a véletlenszám-generátor állapotát is.",
    "- A jelenlegi mentésverzió: v12. A régebbi mentések betöltéskor",
    "  automatikusan átfordulnak az új szabályokra. A v12 vezette be az",
    "  ismert potenciálsávot; régi mentésben minden ló ismeretlenként indul",
    "  (ismert minimum = aktuális érték, ismert maximum = 100). Jack érintetlen",
    "  régi kezdő lóismerete 4-ről 3-ra korrigálódik, a fejlesztett érték nem.",
  );

  heading(lines, "3. BEOSZTÁSOK ÉS AUTOMATIKUS PIHENÉS");
  lines.push(
    "HETI KIZÁRÓLAGOSSÁG",
    "-------------------",
    "- Egy ló egy héten legfeljebb egy normál feladatot végezhet.",
    "- Egy ember egy héten legfeljebb egy normál feladatot végezhet.",
    "- Normál feladat: edzés, lovardai munka, regeneráció felügyelete,",
    "  tenyésztés felügyelete vagy hivatalos verseny.",
    "- A versenynevezés is teljes heti beosztásnak számít.",
    "- Érvényes áthelyezéskor a korábbi feladat megszűnik. Nevezés",
    "  megszűnésekor a már lefoglalt nevezési díj visszajár.",
    "- Érvénytelen áthelyezés nem törli a korábbi beosztást.",
    "- Véletlenszerű esemény kivétel: a résztvevő normál beosztása megmarad.",
    "",
    "CSOPORTOS ÉPÜLETEK",
    "------------------",
    "Minden beosztási épületben egy emberhez legfeljebb két ló tartozhat,",
    "csoportonként: a nagy körkarámban, a két kis körkarámban, a lovardában,",
    "a regenerációs istállóban és a tenyészistállóban is.",
    "",
    "- Körkarámban és lovardában előbb az embert kell beosztani, utána a",
    "  két lovát; ember nélkül a hozzá tartozó lóhelyek inaktívak.",
    "- Ha körkarámból vagy lovardából leveszed az embert, a két hozzá",
    "  tartozó ló is felszabadul.",
    "- A regenerációs istállóba ló ember nélkül is beosztható, de a",
    "  csoport felügyelője az állatkezelésével arányosan gyorsítja a saját",
    "  legfeljebb két lovának regenerációját. Felügyelő levételekor a",
    "  lovak maradnak, csak lassabban regenerálódnak.",
    "- A tenyészistállóban minden párhoz (kanca + mén) saját munkás",
    "  tartozik (alkalmazott vagy a tulajdonos). Előbb a munkást kell",
    "  beosztani: munkás nélkül tenyésztendő lovat sem lehet beosztani.",
    "  A munkás levételekor a pár lovai felszabadulnak, kivéve a vemhes",
    "  kancát, aki fogantatás után munkás nélkül is az ellésig marad.",
    "- Beosztási ablak portré húzásakor, a Beosztás gombbal, TAB nyomva",
    "  tartásával, vagy az épület táblája fölé vitt kurzorral jelenik meg.",
    "  Meg nem épített épülethez nincs ilyen ablak; építeni a tulajdonosi",
    "  ház Épületek fülén lehet. Az ablak kicsi: csak a helyek látszanak.",
    "- A főképernyő mérete rögzített, a beállításokban állítható 70–130%",
    "  között; hétváltás, versenykártya-szám és nevezés nem mozgatja.",
    "",
    "ISMÉTLŐDŐ ÉS EGYSZERI FELADATOK",
    "-------------------------------",
    "- Edzés, lovardai munka és tenyésztési kísérlet ismétlődik, amíg a",
    "  beosztást meg nem változtatod, vagy a feltételek meg nem szűnnek.",
    "- Regenerációs beosztás addig marad, amíg a ló fáradtsága el nem éri",
    "  a 0 pontot; akkor a ló helye felszabadul.",
    "- Hivatalos verseny egyszeri: hét zárása után a nevezések megszűnnek.",
    "- Véletlenszerű esemény egyszeri és azonnali hatású.",
    "",
    "AUTOMATIKUS PIHENÉS",
    "-------------------",
    `- Alapból be van kapcsolva. Pihenési küszöb: ${CONFIG.autoRest.restThreshold}% erőnlét.`,
    `- Visszatérési küszöb: ${CONFIG.autoRest.resumeThreshold}% erőnlét.`,
    "- Ismétlődő munkát végző ló a pihenési küszöb elérésekor vagy alatta",
    "  a főistállóba megy pihenni. Eredeti helye fenntartva marad.",
    "- Pihenés közben nem dolgozik, nem termel bevételt és nem kap edzési",
    "  fejlődést. Normál ütemben regenerálódik.",
    "- A visszatérési küszöb elérésekor folytatja eredeti feladatát, ha az",
    "  még érvényes. Ha például közben elvették az oktatóját, szabaddá válik.",
    "- Nem foglal regenerációs istállóbeli helyet.",
    "- Nem töröl versenynevezést és nem mozgat vemhes kancát.",
    "- Kézi beosztással felülírható. A felülírás egy hétre szól.",
    "- A küszöbök a tulajdonosi házban állíthatók. A visszatérési küszöbnek",
    "  mindig magasabbnak kell lennie a pihenési küszöbnél.",
    "",
    "KORLÁTOZÁSOK",
    "------------",
    "- Vemhes kanca nem helyezhető át, nem versenyezhet és nem adható el.",
    "- Felnevelés alatt álló csikó nem edzhető, nem versenyezhet, nem",
    "  dolgozhat lovardában és nem tenyészthető.",
    "- Herélt ló nem használható tenyésztésre.",
    "- Tenyészpár első helyére kanca, második helyére mén kerülhet.",
    "- Nem elérhető alkalmazott nem osztható be és nem nevezhető versenyre.",
  );

  heading(lines, "4. ÉPÜLETEK, FÉRŐHELYEK ÉS ÉPÍTÉSI ÁRAK");
  lines.push(
    "Az épületek szintje 0-tól indulhat. A 0. szint azt jelenti: még nincs",
    "megépítve. Az építés és fejlesztés azonnali, nincs építési idő.",
    "",
    "ÁRKÉPLET",
    "--------",
    "Alapár × 1,75^(jelenlegi szint) × (1 − házkedvezmény) × (1 − eseménykedvezmény)",
    "",
    "- 0. szintről az alapár fizetendő.",
    "- 1. szintről 2.-ra az alapár 1,75-szöröse.",
    "- 2. szintről 3.-ra az alapár 1,75² = 3,0625-szöröse, és így tovább.",
    "- Tulajdonosi ház: 2. szinttől szintenként 6% kedvezmény más épületekre.",
    "  A ház saját fejlesztésére ez a kedvezmény nem vonatkozik.",
    "- Véletlenszerű eseményből 25% kedvezmény szerezhető a következő",
    "  építésre vagy fejlesztésre. Felhasználás után megszűnik.",
    "- Az ár egész dollárra kerekítődik.",
    "- Építeni csak akkor lehet, ha a kasszában elég pénz van. Hitelre nem megy.",
    "",
  );
  const buildingRows: Record<BuildingKey, string[]> = {
    stable: [
      `Férőhely szintenként: 1. szint ${stableCapacity(1)}, 2. szint ${stableCapacity(2)}, ` +
      `3. szint ${stableCapacity(3)}, 4. szint ${stableCapacity(4)}, ` +
      `5. szint ${stableCapacity(5)}, 6. szint ${stableCapacity(6)} ló.`,
      "A vemhes kancák leendő csikói is helyet foglalnak előre.",
    ],
    bunkhouse: [
      `Férőhely szintenként: 1. szint ${bunkCapacity(1)}, 2. szint ${bunkCapacity(2)}, ` +
      `3. szint ${bunkCapacity(3)}, 4. szint ${bunkCapacity(4)}, ` +
      `5. szint ${bunkCapacity(5)}, 6. szint ${bunkCapacity(6)} alkalmazott.`,
      "Jack nem foglal férőhelyet.",
    ],
    bigpen: [
      "Szintenként 1 ember és 2 ló. Maximum 5 ember és 10 ló.",
      "Edzésfejlődési szorzó: 1. szint 1,00; minden további szint +0,08.",
    ],
    smallpen1: [
      "Szintenként 1 ember és 2 ló. Maximum 3 ember és 6 ló.",
      "Edzésfejlődési szorzó: 1. szint 0,94; minden további szint +0,08.",
    ],
    smallpen2: [
      "Szintenként 1 ember és 2 ló. Maximum 3 ember és 6 ló.",
      "Edzésfejlődési szorzó: 1. szint 0,94; minden további szint +0,08.",
    ],
    regen: [
      `Férőhely szintenként: 1. szint ${regenCapacity(1)}, 2. szint ${regenCapacity(2)}, ` +
      `3. szint ${regenCapacity(3)}, 4. szint ${regenCapacity(4)}, ` +
      `5. szint ${regenCapacity(5)} ló. Felügyelői helyek: 1, 2, 2, 3, 3 —`,
      "egy felügyelőhöz legfeljebb két ló tartozik. Csoportok szintenként:",
      "1.: 2 ló + 1 ember; 2.: 2+1 és 1+1; 3.: két teljes 2+1 csoport;",
      "4.: 2+1, 2+1 és 1+1; 5.: három teljes 2+1 csoport.",
      "Fáradtságváltozás felügyelő nélkül: −42 − 3 × (szint − 1).",
      "A csoport felügyelőjével további −1,4 × állatkezelés pont, egészre",
      "kerekítve, csak a saját legfeljebb két lovának.",
    ],
    breeding: [
      "Összesen három szint: szintenként egy munkás és egy tenyészpár",
      "(kanca + mén), azaz 1., 2., majd 3. szinten 1, 2, illetve 3 pár.",
      "Lovat csak munkással ellátott párhelyre lehet beosztani.",
      "Fogantatási esély: 50% + 6% × (szint − 1) + 2,5% × a pár felügyelőjének",
      "állatkezelése, legfeljebb 92%.",
      "Sikeres vemhesség díja: 600 $ × (1 − 10% × (szint − 1)).",
    ],
    lovarda: [
      "Szintenként 1 ember és 2 ló. Maximum 3 ember és 6 ló.",
      "Vendéglovagoltatásból rendszeres heti bevétel származik.",
    ],
    house: [
      "Épületáttekintő, pénzügyek, hírnév, trófeaszoba, történet és",
      "automatikus pihenés beállítása.",
      "2. szinttől szintenként 6% építési kedvezmény más épületekre.",
    ],
  };
  for (const [key, def] of Object.entries(BUILDINGS) as [BuildingKey, typeof BUILDINGS[BuildingKey]][]) {
    lines.push(
      `${def.label}`,
      `  Maximum szint: ${def.maxLevel}. Alapár: ${money(def.baseCost)}.`,
      `  Leírás: ${def.desc}`,
      ...buildingRows[key].map((row) => `  ${row}`),
      "",
    );
  }
  lines.push(
    "TÖRTÉNETI ÉPÍTÉSI ZÁROLÁSOK",
    "--------------------------",
    "- Cowboybarakk: 10. fejezettől építhető.",
    "- Lovarda: 13. fejezettől építhető.",
    "- Tenyészistálló: 14. fejezettől építhető.",
    "- Kis körkarám I. és II.: 15. fejezettől építhető.",
    "- Regenerációs istálló: 23. fejezettől építhető.",
    "- A zárolás csak az első megépítésre vonatkozik. Ha egy épület már áll,",
    "  használható és fejleszthető.",
  );

  heading(lines, "5. LOVAK: KÉPESSÉGEK, POTENCIÁL, FAJTÁK, BECSLÉS ÉS PIACI ÉRTÉK");
  lines.push(
    "ALAPKÉPESSÉGEK",
    "--------------",
    "Minden lónak hét alapképessége van. Az aktuális érték és a rejtett",
    "potenciál is nagyjából 1–100 közötti skálán mozog, de a játékos nem",
    "látja a pontos számokat.",
    "",
  );
  for (const ability of ABILITIES) lines.push(`- ${ability.label}`);
  lines.push(
    "",
    "ERŐNLÉT ÉS FÁRADTSÁG",
    "--------------------",
    "- Fáradtság: 0 = teljesen kipihent, 100 = kimerült.",
    "- Erőnlét = 100 − fáradtság.",
    "- A fáradtság minden változás után 0 és 100 közé szorul.",
    "- Címkék: 0–24 fáradtság kipihent; 25–49 enyhén fáradt;",
    "  50–74 fáradt; 75–100 kimerült.",
    "",
    "REJTETT POTENCIÁL ÉS TEHETSÉGKERET",
    "---------------------------------",
    "Minden képességnek saját rejtett maximuma van. Edzéssel az aktuális érték",
    "nem lépheti túl ezt a maximumot. A hét potenciál összege sem lehet",
    "akármilyen magas: tehetségkeret korlátozza.",
    "",
  );
  for (const budget of TALENT_BUDGETS) {
    lines.push(
      `- ${budget.label}: potenciálösszeg ${budget.min}–${budget.max}, ` +
      `alapvalószínűség ${pct(budget.chance)}.`,
    );
  }
  lines.push(
    "",
    "Új ló generálásakor:",
    "- Véletlenszerűen kiválasztott két képesség erős potenciált kap:",
    "  64–90 + fajtahajlam.",
    "- Két képesség gyenge potenciált kap: 20–44 + fajtahajlam.",
    "- A maradék három közepes potenciált kap: 40–64 + fajtahajlam.",
    "- Minden potenciál 8 és 98 közé szorul, majd a tehetségkeret szükség",
    "  esetén főleg a legmagasabb értékekből von le.",
    "- Aktuális képesség = potenciál × véletlen 42–78%, egészre kerekítve.",
    "- Két rendszeres szakágban 4–20 XP kezdő jártasságot kap, a többiben 0-t.",
    "- Fáradtsága 0–28 pont között indul.",
    "- Neme véletlen: kanca 40%, mén 40%, herélt 20% eséllyel.",
    "- Újszülött csikó viszont soha nem herélt: kanca vagy mén lehet.",
    "",
    "FAJTÁK",
    "------",
    "A fajtahajlam a potenciál generálásakor adódik hozzá vagy vonódik le.",
    "A sorrend: Sebesség, Gyorsulás, Állóképesség, Erő, Ügyesség, Fegyelem,",
    "Bátorság. A presztízsszorzó a piaci értéket módosítja.",
    "",
  );
  for (const breed of BREEDS) {
    lines.push(
      `- ${breed.label}: hajlam [${breed.bias.join(", ")}], ` +
      `piaci presztízsszorzó ${dec(breed.prestige)}.`,
    );
  }
  lines.push(
    "",
    "KÉPESSÉGBECSLÉS ÉS ISMERT POTENCIÁLSÁV",
    "-------------------------------------",
    "A becslés pontosságát a farm legjobb lóismerete határozza meg. Sem az",
    "aktuális képesség, sem a potenciál pontos száma nem látszik: mindkettő",
    "csak a legjobb lóismeretnek megfelelő rendszerben jelenik meg.",
    "",
    "Minden képességhez két további érték tartozik:",
    "- Ismert minimum potenciál: ennél kisebb nem lehet a tényleges potenciál.",
    "- Ismert maximum potenciál: ennél nagyobb nem lehet a tényleges potenciál.",
    "Ismeretlen lónál az ismert minimum megegyezik az aktuális értékkel, az",
    "ismert maximum pedig 100. Ha az aktuális érték fejlődik, az ismert",
    "minimum legalább az új aktuális értékre emelkedik.",
    "",
    "Megjelenítés:",
    "- Lóismeret 0–3: Gyenge / Közepes / Kiváló kategória.",
    "  Gyenge: 1–33; Közepes: 34–66; Kiváló: 67–100. A kitöltött zöld",
    "  jelölés a jelenlegi kategória, a bordó keretes jelölések az ismert",
    "  lehetséges potenciál kategóriái.",
    "- Lóismeret 4–7: öt csillag, nulla csillag nincs.",
    "  1–20 = 1 csillag; 21–40 = 2; 41–60 = 3; 61–80 = 4; 81–100 = 5.",
    "  Az arany csillagok a jelenlegi értéket mutatják, a bordó keret az",
    "  ismert lehetséges potenciál csillagsávját.",
    "- Lóismeret 8–10: tízfokozatú skála. Érték = felfelé kerekített",
    "  (képesség / 10), 1 és 10 közé szorítva. A zöld jelölések a jelenlegi",
    "  értéket, a bordó keretes jelölések és a „pot.” felirat az ismert",
    "  lehetséges potenciál sávját mutatják.",
    "- Lóismeret 4-től szöveges szakértői vélemény is megjelenhet, de csak az",
    "  ismert potenciálsáv alapján; a tényleges potenciált nem árulja el.",
    "",
    "POTENCIÁL-MEGISMERÉSI PONTOK",
    "----------------------------",
    "Egy megismerési pont egy képességponttal szűkíti az ismert sáv",
    "szélességét: fele-fele arányban emeli az ismert minimumot és",
    "csökkenti az ismert maximumot. Ha az egyik oldal már elérte a",
    "tényleges potenciált, a maradék pont a másik oldalt szűkíti.",
    "Egyik határ sem léphet túl a",
    "tényleges potenciálon; amikor a minimum és maximum találkozik, a",
    "potenciál pontosan ismertté válik (de továbbra is csak becslési",
    "rendszerben látszik).",
    "",
    "A pontmennyiséget a lóhoz beosztott ember lóismerete szorozza:",
    "szorzó = 0,6 + 0,1 × Lóismeret.",
  );
  for (let knowledge = 1; knowledge <= 10; knowledge++) {
    lines.push(
      `- Lóismeret ${knowledge}: ${dec(potentialDiscoveryMultiplier(knowledge))}× szorzó.`,
    );
  }
  lines.push(
    "",
    `Egy EGYSÉG jelenleg ${dec(CONFIG.potentialDiscovery.unit)} megismerési pont.`,
    "",
    "Tevékenységek alap pontmennyisége és elosztása:",
    `- Verseny: 1 egység = ${dec(CONFIG.potentialDiscovery.competition)} megismerési pont. 70% a verseny`,
    "  szakági súlyainak megfelelően, 30% egyenletesen mind a hét képesség",
    "  között. A lovas lóismerete számít.",
    `- Képességedzés: 1,5 egység = ${dec(CONFIG.potentialDiscovery.abilityTraining)} megismerési pont. 70% az edzett`,
    "  képességre, 15–15% a két másodlagos képességre. A beosztott oktató",
    "  lóismerete számít.",
    `- Szakági edzés: 0,5 egység = ${dec(CONFIG.potentialDiscovery.disciplineTraining)} megismerési pont. Ugyanúgy oszlik el,`,
    "  mint versenyen: 70% szakági súly, 30% egyenletes. A beosztott oktató",
    "  lóismerete számít.",
    `- Felügyelt regeneráció: 0,5 egység = ${dec(CONFIG.potentialDiscovery.regeneration)} megismerési pont. Állóképesség 50%,`,
    "  Fegyelem 30%, Bátorság 20%. Csak akkor jár, ha alkalmazott vagy Jack",
    "  van beosztva a regenerációs istállóba; a beosztott ember lóismerete",
    "  számít. Felügyelet nélküli pihenés nem ad megismerési pontot.",
    "",
    "Képességedzés másodlagos képességei:",
  );
  for (const ability of ABILITIES) {
    const [first, second] = SECONDARY_ABILITIES[ability.key];
    lines.push(
      `- ${ability.label}: ${abilityLabel(first)}, ${abilityLabel(second)}.`,
    );
  }
  lines.push(
    "",
    "Példa: 6-os lóismeretű oktatóval végzett képességedzés alapja 1,5 egység,",
    "azaz 15 pont, szorzója 1,20×, tehát összesen 18 megismerési pont jár.",
    "Ebből az edzett képesség 12,60, a két másodlagos képesség egyenként",
    "2,70 pontot kap.",
    "",
    "PIACI ÉRTÉK",
    "-----------",
    "Átlagos aktuális képesség = a hét képesség átlaga.",
    "",
    "Piaci érték =",
    "  (átlagos képesség × 58",
    "   + legjobb szakági XP × 9",
    "   + győzelmek száma × 260",
    "   + eddigi versenydíj × 0,04)",
    "  × fajta presztízsszorzója,",
    "majd 10 dollárra kerekítve.",
    "",
    "- A rejtett potenciál szinte egyáltalán nem számít bele az árba.",
    "  Ezért lehet olcsón tehetséges lovat kifogni.",
    "- Azonnali eladás: piaci érték 50%-a, 10 dollárra kerekítve.",
    "- Újsághirdetés: három ajánlat, piaci érték 65–85%-a között.",
    "- Vevőhirdetés: megfelelő képesség esetén piaci érték × 1,25–1,55.",
    "- Rendőrségi vizsga sikere: piaci érték × 1,5 vételi ajánlat.",
  );

  heading(lines, "6. EMBEREK: KÉPESSÉGEK, FIZETÉS, XP ÉS FELVÉTEL");
  lines.push(
    "KÉPESSÉGEK",
    "----------",
    "Minden embernek nyolc képessége van, egyenként 1–10 közötti értékkel:",
    "",
  );
  for (const skill of STAFF_SKILLS) {
    const rider = RIDER_SKILLS.includes(skill.key)
      ? " Versenypontszámban is számít."
      : "";
    lines.push(`- ${skill.label}.${rider}`);
  }
  lines.push(
    "",
    "A versenyen számító öt lovasképesség sorrendje: Lovastudás, Reflex,",
    "Precizitás, Egyensúly, Taktika. Az Oktatókészség edzésnél, az",
    "Állatkezelés regenerációnál, lovardánál és tenyésztésnél, a Lóismeret",
    "pedig a képességbecslésnél és a potenciál-megismerési pontok",
    "szorzójánál fontos.",
    "",
    "ÚJ EMBER GENERÁLÁSA",
    "-------------------",
    "- Véletlenszerűen kiválasztott két képesség 5–7 között indul.",
    "- Két képesség 2–3 között indul.",
    "- A maradék négy képesség 3–5 között indul.",
    "- Minőségi bónusz esetén minden képességhez hozzáadódhat a bónusz,",
    "  de az érték 1 és 10 közé szorul.",
    "- Két szakágban 4–20 XP kezdő lovasjártasságot kap.",
    "- A név és a portré neme mindig egyezik.",
    "",
    "FIZETÉS",
    "-------",
    "A fizetés progresszív: a magas képességszintek egyre drágábbak.",
    "",
    "Képességszint ára:",
  );
  SKILL_SALARY_TABLE.forEach((price, index) => {
    lines.push(`- ${index + 1}. szint: ${price} pont.`);
  });
  lines.push(
    "",
    "Heti fizetés = kerekítve(60 + 1,6 × a nyolc képesség árának összege).",
    "",
    "Példa: ha valakinek minden képessége 5-ös, egy képesség ára 14 pont.",
    "Nyolc képesség összege 112. Fizetése: 60 + 1,6 × 112 = 239,2, vagyis",
    "239 $ hetente.",
    "",
    "- Jack fizetése 0 $.",
    "- A fizetés minden hét zárásakor levonódik, akkor is, ha az alkalmazott",
    "  éppen nem volt beosztva.",
    "- Képességpont elköltése után a fizetés azonnal az új képességek alapján",
    "  számolódik.",
    "",
    "XP ÉS KÉPESSÉGPONT",
    "------------------",
    `Következő szint XP-küszöbe = kerekítve(${CONFIG.xpBase} × ${dec(CONFIG.xpGrowth)}^(szint − 1)).`,
    "",
    "Példák:",
    "- 1. szintről 2.-ra: 70 XP.",
    "- 2. szintről 3.-ra: 92 XP.",
    "- 3. szintről 4.-re: 122 XP.",
    "- 4. szintről 5.-re: 161 XP.",
    "",
    "Minden szintlépés pontosan 1 szabad képességpontot ad. Egy képesség",
    "egy szinttel növelése pontosan 1 pontba kerül, maximum 10-es szintig.",
    "A pont szabadon elkölthető, nincs kötött foglalkozás.",
    "",
    "XP-források:",
    "- Edzés: lovanként 11 + 3 × intenzitás. Két lóval tehát kétszer jár.",
    "- Lovarda: alkalmazottanként 12 XP hetente, nem lovanként.",
    "- Regeneráció: lovanként 10 XP a csoport felügyelőjének (legfeljebb",
    "  két ló után, tehát legfeljebb 20 XP).",
    "- Tenyésztési kísérlet: 12 XP a pár felügyelőjének, siker esetén is,",
    "  sikertelenség esetén is, ha a kísérlet ténylegesen elindult.",
    "- Hivatalos verseny: 16 + 3 × max(0, 7 − helyezés).",
    "  1. hely 34 XP, 2. hely 31, 3. hely 28, 4. hely 25, 5. hely 22,",
    "  6. hely 19, 7. vagy rosszabb hely 16 XP.",
    "- Véletlenszerű esemény: eseménytől függően általában 14 vagy 16 XP.",
    "",
    "FELVÉTEL ÉS ELBOCSÁTÁS",
    "---------------------",
    "- Alkalmazott csak a 11. fejezettől vehető fel.",
    "- Cowboybarakk és szabad férőhely is kell.",
    "- Újságbeli álláskereső felvételi díja: heti fizetés × 1,4.",
    "- Saját álláshirdetésre jelentkező felvételi díja: heti fizetés × 1,2.",
    "- Véletlenszerű eseményből érkező jelentkező díja: heti fizetés × 1,1.",
    "- Felvételhez elég pénz kell a felvételi díjra.",
    "- Elbocsátáskor az ember beosztása és nevezése megszűnik. Csoportos",
    "  épületben a hozzá tartozó lovak is felszabadulnak.",
    "- Jack nem bocsátható el.",
  );

  heading(lines, "7. EDZÉS, SZAKÁGI JÁRTASSÁG, PIHENÉS, LOVARDA ÉS TENYÉSZTÉS");
  lines.push(
    "KÉT EDZÉSKATEGÓRIA",
    "------------------",
    "Minden körkarámnak saját, megmaradó programja van. Az oda beosztott",
    "összes ló ugyanazt a programot végzi.",
    "",
    "A. Képességedzés",
    "   Egy kiválasztott alapképességet fejleszt célzottan. Szakági XP-t nem ad.",
    "",
    "B. Szakági edzés",
    "   Egy kiválasztott versenyszámot gyakorol. A ló és az oktató lovas is",
    "   szakági XP-t kap. Alapképességet csak nagyon kis mértékben fejleszt.",
    "",
    "Fejlődési szorzók:",
    `- Képességedzés: alapképesség ${dec(CONFIG.growth.abilityTraining.base)}, ` +
      `szakági XP ${dec(CONFIG.growth.abilityTraining.discipline)}.`,
    `- Szakági edzés: alapképesség ${dec(CONFIG.growth.disciplineTraining.base)}, ` +
      `szakági XP ${dec(CONFIG.growth.disciplineTraining.discipline)}.`,
    `- Hivatalos verseny: alapképesség ${dec(CONFIG.growth.competition.base)}, ` +
      `szakági XP ${dec(CONFIG.growth.competition.discipline)}.`,
    "- Lovarda és pihenés: alapképesség és szakági XP szempontjából 0.",
    "",
    "INTENZITÁS",
    "----------",
    `- 1. könnyű: fejlődési szorzó ${dec(CONFIG.trainingGainScale[1] ?? 0.62)}, ` +
      `fáradtság +${CONFIG.trainingFatigue[1]}.`,
    `- 2. normál: fejlődési szorzó ${dec(CONFIG.trainingGainScale[2] ?? 1)}, ` +
      `fáradtság +${CONFIG.trainingFatigue[2]}.`,
    `- 3. kemény: fejlődési szorzó ${dec(CONFIG.trainingGainScale[3] ?? 1.55)}, ` +
      `fáradtság +${CONFIG.trainingFatigue[3]}.`,
    "",
    "ALAPKÉPESSÉG-FEJLŐDÉS KÉPLETE",
    "----------------------------",
    "Először a játék kiszámol egy alapfejlődést:",
    "",
    "fejlődési tartalék = clamp((potenciál − aktuális érték) / 45; 0,08; 1)",
    "csökkenő hozadék = 1 − aktuális érték / 140",
    "oktatószorzó = 0,5 + 0,085 × oktatókészség + 0,025 × lovastudás",
    "fáradtságszorzó = 1 − fáradtság / 260",
    "karámszorzó = nagy karámban 1 + 0,08 × (szint − 1);",
    "              kis karámban 0,94 + 0,08 × (szint − 1)",
    "",
    `alapfejlődés = ${dec(CONFIG.trainingBaseGain)} × intenzitásszorzó × fejlődési tartalék`,
    "              × csökkenő hozadék × oktatószorzó × fáradtságszorzó",
    "              × karámszorzó × véletlen 0,85–1,15",
    "",
    "Ha az aktuális érték már elérte a potenciált, a fejlődés 0.",
    "",
    "Képességedzésnél:",
    "  új érték = clamp(régi érték + alapfejlődés; 1; potenciál).",
    "",
    "Szakági edzésnél minden alapképességre külön:",
    "  növekedés = alapfejlődés × szakági súly / 100 × 0,05.",
    "",
    "Verseny után minden alapképességre külön:",
    "  növekedés = alapfejlődés × szakági súly / 100 × 0,05.",
    "  Versenynél az intenzitás a képletben normál, a karámszorzó 1,",
    "  az oktatószorzót pedig a lovas képességei adják.",
    "",
    "Példa: aktuális érték 40, potenciál 70, oktatókészség 5, lovastudás 6,",
    "fáradtság 20, normál intenzitás, 1. szintű nagy karám.",
    "- Fejlődési tartalék: (70 − 40) / 45 = 0,67.",
    "- Csökkenő hozadék: 1 − 40 / 140 = 0,71.",
    "- Oktatószorzó: 0,5 + 0,425 + 0,15 = 1,075.",
    "- Fáradtságszorzó: 1 − 20 / 260 = 0,92.",
    "- Alapfejlődés véletlen nélkül: kb. 0,83 pont egy hét képességedzésért.",
    "",
    "SZAKÁGI XP ÉS SZINTEK",
    "--------------------",
    `Egy teljes hét szakági edzés alapja ${CONFIG.disciplineXpBase} XP, ugyanannyi, mint`,
    "egy hivatalos versenyen való részvétel alapja.",
    "",
    "Szakági edzésnél:",
    "- Oktatószorzó = 0,6 + 0,08 × oktatókészség.",
    "- Ló XP-je = 8 × oktatószorzó.",
    "- Rokon szakágak XP-je = ló XP-je × 0,35.",
    "- Oktató lovas XP-je = ló XP-je × 0,8.",
    "",
    "Hivatalos versenyen:",
    "- Ló XP-je = 8 a versenyszámban.",
    "- Lovas XP-je = 8 a versenyszámban.",
    "- Ló rokon szakági XP-je = 8 × 0,35 = 2,8.",
    "- Lovas rokon szakági XP-t versenyen nem kap.",
    "- Ranch versatilityben a Reining, Cutting, Working cow horse és Trail",
    "  mindegyike +8 XP-t kap lónak és lovasnak is. Így az átlaguk is +8.",
    "",
    "Szakági szintek:",
  );
  DISCIPLINE_LEVELS.forEach((label, index) => {
    const threshold = DISCIPLINE_XP_THRESHOLDS[index] ?? 0;
    const next = DISCIPLINE_XP_THRESHOLDS[index + 1];
    lines.push(
      `- ${index}. szint, ${label}: ${threshold} XP-től` +
      `${next === undefined ? "." : ` ${next - 1} XP-ig.`}`,
    );
  });
  lines.push(
    "- Szakági XP maximuma 160.",
    "- Csak a 18 edzhető hivatalos szakág kap szakági XP-t.",
    "- Ranch versatilitynek nincs saját XP-je: négy szakág átlaga számít.",
    "- Eseményszakágaknak nincs szakági XP-jük.",
    "",
    "PIHENÉS ÉS REGENERÁCIÓ",
    "---------------------",
    `- Beosztás és nevezés nélküli ló: fáradtság ${CONFIG.restFatigue} pont hetente.`,
    "- Automatikus pihenésen lévő ló: szintén −30 pont hetente.",
    "- Regenerációs istálló felügyelő nélkül:",
    "  fáradtságváltozás = −42 − 3 × (szint − 1).",
    "- Regenerációs istálló a csoport felügyelőjével:",
    "  fáradtságváltozás = kerekítve(−42 − 3 × (szint − 1)",
    "                               − 1,4 × állatkezelés).",
    "  A gyorsítás csak a felügyelő saját csoportjának legfeljebb két",
    "  lovára érvényes; másik csoport lova alapütemben regenerálódik.",
    "- A regenerációs istálló ember nélkül is használható.",
    "- Ha a ló fáradtsága eléri a 0-t, regenerációs beosztása megszűnik.",
    "- Versenyre nevezett ló a verseny előtt nem kap normál pihenést.",
    "  A verseny fáradtsága a versenyszámtól függ.",
    "",
    "LOVARDA",
    "-------",
    "Lovardai ló csak akkor termel bevételt, ha van hozzá beosztott ember,",
    "és a ló nincs automatikus pihenésen.",
    "",
    "Bevétel lovanként =",
    `  kerekítve(${CONFIG.lovardaBaseIncome} + ((fegyelem + bátorság) / 2) × ` +
      `${dec(CONFIG.lovardaTemperamentIncome)} + állatkezelés × 2).`,
    "",
    `- Fáradtság: +${CONFIG.lovardaFatigue} pont lovanként hetente.`,
    `- Ember XP-je: ${CONFIG.lovardaStaffXp} XP hetente, nem lovanként.`,
    "- Alapképesség és szakági XP lovardában nem fejlődik.",
    "",
    "TENYÉSZTÉS",
    "---------",
    "- Kísérlethez kanca, mén és a pár saját munkása kell.",
    "  Munkás Jack is lehet; egy ember legfeljebb egy párhoz tartozhat.",
    "  Előbb a munkást kell beosztani: nélküle kanca és mén sem",
    "  osztható be, és a munkás levételekor a pár lovai felszabadulnak",
    "  (a vemhes kanca kivételével).",
    "- Hiányzó résztvevő esetén az adott párnál kísérlet nem indul;",
    "  a többi pár ettől függetlenül működhet.",
    "- Automatikus pihenésen lévő résztvevő esetén kísérlet nem indul.",
    "- Szabad vagy lefoglalható főistállóbeli hely is kell a csikónak.",
    "- Fogantatási esély:",
    "  clamp(50% + 6% × (tenyészistálló szintje − 1)",
    "        + 2,5% × a pár felügyelőjének állatkezelése; 0%; 92%).",
    "- Kísérletkor a kanca és a mén fáradtsága +12 pont.",
    "- Sikertelen kísérlet után mindenki a helyén marad, következő héten",
    "  automatikusan új kísérlet történik.",
    "- Sikeres fogantatáskor:",
    `  - vemhesség hossza ${CONFIG.pregnancyWeeks} hét;`,
    "  - tenyésztési díj fizetendő;",
    "  - kanca a tenyészistállóban marad és helyet foglal;",
    "  - csikónak főistállóbeli hely foglalódik;",
    "  - mén felszabadul;",
    "  - felügyelő felszabadul.",
    "- Vemhes kanca fáradtsága hetente −18 pont.",
    "- Elléskor a kanca felszabadul, a csikó a főistállóba kerül.",
    `- Csikó felnevelési ideje ${CONFIG.raisingWeeks} hét.`,
    `- Tenyésztési lehűlés ${CONFIG.breedingCooldownWeeks} hét.`,
    "- Újszülött csikó kanca vagy mén lehet, herélt soha.",
    "- Csikó fajtája 50% eséllyel az apáé, 50% eséllyel az anyáé.",
    "- Csikó aktuális képessége potenciáljának 30–45%-áról indul.",
    "- Csikó szakági XP-je minden szakágban 0.",
    "",
    "ÖRÖKLŐDÉS",
    "---------",
    "Minden képesség potenciálja külön öröklődik. A szülő potenciálja három",
    "sávba esik: alsó harmad 0–33, középső 34–66, felső 67–100.",
    "A csikó potenciálja a kisorsolt sávon belül véletlen:",
    "- alsó sáv: 10–33;",
    "- középső sáv: 34–66;",
    "- felső sáv: 67–97.",
    "",
    "Valószínűségek (alsó / középső / felső sáv):",
  );
  const inheritanceLabels: Record<string, string> = {
    "0,0": "alsó + alsó",
    "0,1": "alsó + középső",
    "0,2": "alsó + felső",
    "1,1": "középső + középső",
    "1,2": "középső + felső",
    "2,2": "felső + felső",
  };
  for (const [key, probs] of Object.entries(INHERITANCE)) {
    lines.push(
      `- ${inheritanceLabels[key] ?? key}: ${pct(probs[0])} / ${pct(probs[1])} / ${pct(probs[2])}.`,
    );
  }
  lines.push(
    "",
    "A tehetségkeret a szülőktől függetlenül sorsolódik. Legendás ló utódja",
    "sem örökli automatikusan a legendás keretet.",
  );

  heading(lines, "8. HÍRNÉV ÉS HIVATALOS VERSENYEK");
  lines.push(
    "HÍRNÉVSZINTEK",
    "-------------",
  );
  const weeklyOffers: Record<number, string> = {
    1: "2 verseny: 2× I. helyi",
    2: "3 verseny: 1× II. megyei, 2× I. helyi",
    3: "4 verseny: 1× III. állami, 1× II. megyei, 2× I. helyi",
    4: "5 verseny: 1× IV. regionális, 1× III. állami, 1× II. megyei, 2× I. helyi",
    5: "6 verseny: 1× V. országos, 1× IV. regionális, 1× III. állami, " +
      "1× II. megyei, 2× I. helyi",
  };
  for (const level of REPUTATION_LEVELS) {
    lines.push(
      `- ${level.level}. szint, ${level.label}: ${level.threshold} ponttól. ` +
      `Heti versenyhelyek: ${weeklyOffers[level.level]}.`,
    );
  }
  lines.push(
    "",
    "- A hírnévszint egyben a legmagasabb elérhető presztízsszint, de a",
    "  hírnév önmagában nem elég (lásd a győzelmi feltételt lentebb).",
    "- Egyes szakágaknak külön minimum hírnévszintjük is van.",
    "- A kisebb versenyek magasabb szinten is megmaradnak.",
    "- A hírnév idővel nem csökken. Csak egyes eseménydöntések csökkenthetik.",
    "- Hivatalos versenyre az 5. fejezettől lehet nevezni. Utána nincs",
    "  történeti plafon a presztízsszinteken.",
    "",
    "GYŐZELMI FELTÉTEL SZAKÁGANKÉNT",
    "-----------------------------",
    "Rangosabb szintre csak akkor nevezhetsz egy versenyszámban, ha ugyan-",
    "abban a versenyszámban már van legalább egy győzelmed az eggyel",
    "alacsonyabb kategóriában. A feltétel minden szakágban külön számít:",
    "",
    "- Megyei galopp: megnyert helyi galopp kell hozzá.",
    "- Állami galopp: megnyert megyei galopp kell hozzá.",
    "- Regionális galopp: megnyert állami galopp kell hozzá.",
    "- Országos galopp: megnyert regionális galopp kell hozzá.",
    "- Ugyanez érvényes minden más versenyszámra is (Quarter, díjugratás,",
    "  reining stb.). Másik szakág győzelme nem nyitja meg a szintet.",
    "- Helyi versenyhez nem kell előzetes győzelem.",
    "- A győzelmeket a játék szakáganként és szintenként nyilvántartja;",
    "  régebbi mentésben a farmtrófeákból töltődik fel a nyilvántartás.",
    "- Ha egy rangosabb heti versenyhelyre még nincs győzelmi feltételt",
    "  teljesítő szakág, a helyet alacsonyabb szintű, lehetőleg még meg",
    "  nem nyert szakágú verseny tölti ki, hogy megszerezhesd a hiányzó",
    "  győzelmet. Zárolt szakágú rangosabb kártyát nem kapsz.",
    "- Az első, következő szintet megnyitó győzelemről a heti jelentés",
    "  külön sorban értesít.",
    "",
    "HÍRNÉV HIVATALOS VERSENYEN",
    "--------------------------",
    "Hírnév = helyezési alap × presztízsszint.",
    "",
  );
  REPUTATION_GAIN_BY_PLACE.forEach((gain, index) => {
    lines.push(`- ${index + 1}. hely: alap ${gain} pont.`);
  });
  lines.push(
    "- 5. vagy rosszabb hely: 0 pont.",
    "",
    "Példák:",
    "- Helyi győzelem: 4 × 1 = 4 pont.",
    "- Megyei második hely: 3 × 2 = 6 pont.",
    "- Állami győzelem: 4 × 3 = 12 pont.",
    "- Regionális harmadik hely: 2 × 4 = 8 pont.",
    "- Országos győzelem: 4 × 5 = 20 pont.",
    "- Ha több saját páros indul ugyanazon vagy különböző versenyeken,",
    "  mindegyik helyezés külön hírnevet adhat.",
    "",
    "PRESZTÍZSSZINTEK",
    "----------------",
  );
  for (const prestige of PRESTIGE_LEVELS) {
    const tier = prestige.tier as PrestigeTier;
    const data = TIER_DATA[tier];
    lines.push(
      `${prestige.roman}. ${prestige.label} (${prestige.english})`,
      `  Minimum hírnév: ${REPUTATION_LEVELS[tier - 1]?.threshold ?? 0} pont.`,
      tier <= 1
        ? "  Győzelmi feltétel: nincs."
        : `  Győzelmi feltétel: legalább egy győzelem ugyanabban a szakágban ` +
          `${PRESTIGE_LEVELS[tier - 2]?.label.toLowerCase() ?? "alacsonyabb"} szinten.`,
      `  Nevezési díj: ${money(data.entryFee)} párosonként.`,
      `  Alap díjalap: ${money(data.prizePool)}.`,
      `  Ellenfél-erősség célértéke: ${data.opponentLevel}, versenyenként ±3 pont.`,
      `  Győzelmi trófea: ${prestige.trophyDesc}.`,
      "",
    );
  }
  lines.push(
    "DÍJALAP MÓDOSÍTÁSA",
    "------------------",
    "Tényleges díjalap = kerekítve(alap díjalap × (1 + hírnév / 500)).",
    "",
    "Példa: 100 hírnévpontnál a szorzó 1,20, vagyis a díjalap 20%-kal nagyobb.",
    "Bajnokságon a díjalap további 1,5-szörös, a nevezési díj 1,15-szörös,",
    "10 dollárra kerekítve.",
    "",
    "DÍJAK ELOSZTÁSA",
    "---------------",
  );
  PRIZE_SHARES.forEach((share, index) => {
    lines.push(`- ${index + 1}. hely: díjalap ${pct(share)}-a.`);
  });
  lines.push(
    "- 7. vagy rosszabb hely: nincs pénzdíj.",
    "- A díj egész dollárra kerekítődik.",
    "- Ha több saját páros végez díjazott helyen, mindegyik megkapja a díját.",
    "",
    "NEVEZÉS",
    "-------",
    `- Egy versenyre legfeljebb ${CONFIG.maxEntriesPerCompetition} saját ló–lovas páros nevezhető.`,
    "- Ugyanaz a ló és ugyanaz az ember egy héten csak egy versenyen indulhat.",
    "- Különböző lovakkal és lovasokkal több versenyre is lehet nevezni.",
    "- A nevezés akkor teljes, ha ló és lovas is van a párosban.",
    "- A nevezési díj a teljes páros összeállásakor levonódik.",
    "- Nevezés visszavonásakor a díj visszajár.",
    "- Hiányos nevezés díja hét zárásakor visszajár.",
    "- A nevezési díj hitelre is levonható: negatív kasszával is lehet nevezni.",
    "- Vemhes vagy felnevelés alatt álló ló nem nevezhető.",
    "- A verseny a hét zárásakor fut le. Hét közben a nevezés módosítható.",
  );

  heading(lines, "9. VERSENYPONTSZÁM, ELLENFELEK, DÍJAK ÉS ESÉLYJELZÉS");
  lines.push(
    "LÓ SZAKÁGI PONTSZÁMA",
    "--------------------",
    "Ló pontszáma = a hét alapképesség súlyozott átlaga.",
    "",
    "Képlet:",
    "  (Sebesség × súly + Gyorsulás × súly + Állóképesség × súly + Erő × súly",
    "   + Ügyesség × súly + Fegyelem × súly + Bátorság × súly) / 100.",
    "",
    "A súlyok szakáganként eltérnek, összegük hivatalos versenyen 100.",
    "",
    "LOVAS SZAKÁGI PONTSZÁMA",
    "-----------------------",
    "Lovas pontszáma = az öt lovasképesség súlyozott átlaga, 0–100 skálára",
    "átszámítva.",
    "",
    "Képlet:",
    "  (Lovastudás × 10 × súly + Reflex × 10 × súly",
    "   + Precizitás × 10 × súly + Egyensúly × 10 × súly",
    "   + Taktika × 10 × súly) / 100.",
    "",
    "Példa: ha minden lovasképesség 5-ös, a lovas pontszáma 50, bármelyik",
    "szakágban. Ha minden képesség 10-es, a pontszám 100.",
    "",
    "SZAKÁGI KIKÉPZETTSÉG PONTSZÁMA",
    "------------------------------",
    "Kiképzettségi pontszám =",
    "  (ló szakági szintje × 0,65 + lovas szakági szintje × 0,35) × 20.",
    "",
    "- Szakági szint 0–4 között lehet.",
    "- Maximum kiképzettségi pontszám: 80.",
    "- Ranch versatilityben ló és lovas szintje is a négy összetevő szakág",
    "  átlagos XP-jéből számolódik.",
    "",
    "TELJES VERSENYPONTSZÁM",
    "----------------------",
    "Alap pontszám =",
    "  ló pontszáma × lóarány",
    "  + lovas pontszáma × lovasarány",
    "  + kiképzettségi pontszám × kiképzettségi arány",
    "  + véletlen pontszám × véletlenarány.",
    "",
    "Végső pontszám = alap pontszám × (1 − fáradtság / 200).",
    "",
    "- A véletlen pontszám egyenletesen 0 és 100 között sorsolódik.",
    "- Legtöbb szakágban az arány: ló 40%, lovas 35%, kiképzettség 20%,",
    "  véletlen 5%.",
    "- Quarter szakágban: ló 48%, lovas 30%, kiképzettség 17%, véletlen 5%.",
    "- 0 fáradtságnál nincs pontlevonás.",
    "- 20 fáradtságnál a pontszám 90%-a marad meg.",
    "- 50 fáradtságnál a pontszám 75%-a marad meg.",
    "- 100 fáradtságnál a pontszám fele marad meg.",
    "- A mezőny sorrendjét a végső pontszám dönti el, nagyobb a jobb.",
    "",
    "Példa:",
    "- Ló pontszáma 55, lovas pontszáma 50.",
    "- Ló szakági szintje 2, lovasé 1.",
    "- Kiképzettségi pontszám: (2 × 0,65 + 1 × 0,35) × 20 = 33.",
    "- Véletlen pontszám 60, arányok 40/35/20/5.",
    "- Alap: 55×0,40 + 50×0,35 + 33×0,20 + 60×0,05 = 49,1.",
    "- 20 fáradtságnál végső pontszám: 49,1 × 0,90 = 44,19.",
    "",
    "RIVÁLIS RANCHOK",
    "---------------",
    "Nyolc állandó rivális ranch van. Mindegyiknek tíz lova és négy lovasa van.",
    "Nem indul mindenki mindenhol: versenyenként ranchenként legfeljebb egy",
    "nevezés érkezik.",
    "",
  );
  for (const rival of RIVAL_DEFS) {
    lines.push(
      `- ${rival.name}: erősségbónusz +${rival.strength}; specializáció: ` +
      `${rival.specialization.map((key) => disciplineLabel(key)).join(", ")}.`,
    );
  }
  lines.push(
    "",
    `Rivális lovak célzott átlagos képessége: ${RIVAL_HORSE_TIERS.join(", ")}.`,
    "Ehhez adódik a ranch erősségbónusza. Minden egyes képesség a célérték",
    "körül ±11 pontot szóródik, 5 és 97 közé szorítva.",
    "",
    "Rivális ló szakági XP-je:",
    "- Alap: (átlagos képesség − 26) × 1,15 + véletlen −6 és +10 között,",
    "  0 és 110 közé szorítva.",
    "- Specializációs szakágban további +26 és véletlen 0–18 XP, maximum 150.",
    "",
    "Rivális lovas képességei:",
    "- Négy lovas van ranchenként, gyengébbtől erősebbig.",
    "- Képesség = 3 + lovas sorszáma + kerekített(ranch erőssége / 2)",
    "  + véletlen −1, 0 vagy +1, 1 és 10 közé szorítva.",
    "- Evelyn Blackwood külön erős profil: Lovastudás 8, Reflex 7,",
    "  Precizitás 7, Egyensúly 8, Taktika 7, Oktatókészség 5,",
    "  Állatkezelés 6, Lóismeret 6.",
    "",
    "RIVÁLIS NEVEZÉS KIVÁLASZTÁSA",
    "----------------------------",
    "Ellenfél-erősség célértéke presztízsszintenként:",
    "- I. helyi: 40.",
    "- II. megyei: 50.",
    "- III. állami: 57.",
    "- IV. regionális: 64.",
    "- V. országos: 71.",
    "",
    "A szintek átfednek: a kiválasztott ló célértéke versenyenként ±6 pontot",
    "szóródik, specializációs szakágban további +2 ponttal. Ezért egy szinttel",
    "feljebb nem minden ellenfél sokkal jobb, a helyi mezőny viszont nem",
    "nyerhető meg automatikusan.",
    "",
    "Részvételi alapvalószínűség ranchenként:",
    "- I. helyi: 55%.",
    "- II. megyei: 65%.",
    "- III. állami: 75%.",
    "- IV. regionális: 85%.",
    "- V. országos: 95%.",
    "",
    "Módosítók:",
    "- Specializációs szakág: +15 százalékpont.",
    "- Helyi versenyen erős ranch: −6 százalékpont erősségpontonként.",
    "- Regionális vagy országos versenyen erős ranch:",
    "  +2 százalékpont erősségpontonként.",
    "- Végső valószínűség 15% és 98% közé szorul.",
    "- Egy versenyre 5–8 ellenfelet tervez a játék, de a tényleges mezőny",
    "  kisebb is lehet. Legalább négy ellenfél mindig indul, ha van elég ranch.",
    "- Ugyanaz a rivális ló vagy lovas egy héten csak egy versenyen indulhat.",
    "",
    "Rivális lovas kiválasztása:",
    "- Helyi versenyen a ranch leggyengébb elérhető lovasa ül fel.",
    "- Megyein a második leggyengébb.",
    "- Államin a harmadik leggyengébb.",
    "- Regionális és országos versenyen a legerősebb.",
    "",
    "ESÉLYJELZÉS A VERSENYABLAKBAN",
    "-----------------------------",
    "A győzelmi százalék és várható helyezés becslés, nem garancia. A játék",
    "a saját pontszámot az adott szint várható ellenfél-pontszámához hasonlítja.",
    "",
    "Várható ellenfél-pontszám:",
    "  ellenfél-erősség × lóarány",
    "  + várható lovaspontszám × lovasarány",
    "  + várható kiképzettség × kiképzettségi arány",
    "  + 50 × véletlenarány + 0,4.",
    "",
    "- Várható lovaspontszám: 24 + 9 × presztízsszint, 30 és 72 közé szorítva.",
    "- Várható kiképzettség: (ellenfél-erősség − 30) × 1,15,",
    "  8 és 62 közé szorítva.",
    "- Saját teljesítmény szórása a becslésben: 2,2 pont.",
    "- Ellenfél teljesítményének szórása: 4,8 pont.",
    "- A becslés normális eloszlással számol, ezért eltérhet a tényleges",
    "  riválisválasztástól és a verseny véletlenjétől.",
    "",
    "SZAKÁGI ISMERET FELFEDEZÉSE",
    "---------------------------",
    "A versenyablak fokozatosan mutatja meg, mely képességek fontosak.",
    "",
    "- 0 indulás: egy ló-képesség fontossága sem látszik.",
    "- 1 indulás után: a legfontosabb ló-képesség látszik.",
    "- 3 indulás után: a három legfontosabb ló-képesség látszik.",
    "- 6 indulás után: mind a hét ló-képesség látszik.",
    "- 8 indulás után: a két legfontosabb lovasképesség látszik.",
    "- 12 indulás után: mind az öt lovasképesség látszik.",
    "",
    "Fontossági címkék súly alapján:",
    "- 30 vagy több: nagyon fontos.",
    "- 18–29: fontos.",
    "- 8–17: közepesen fontos.",
    "- 1–7: kevésbé fontos.",
    "- 0: nem számít.",
    "",
    "TRÓFEÁK",
    "-------",
    "- Trófea csak hivatalos verseny megnyeréséért jár.",
    "- A trófea a farmhoz tartozik, nem az egyes lóhoz vagy lovashoz.",
    "- Típusa a presztízsszinttől függ.",
    "- 48 hetes naptári ciklusonként külön gyűjteményben szerepel.",
  );

  heading(lines, "10. HIVATALOS VERSENYSZÁMOK TÁBLÁZATA");
  lines.push(
    `Összesen ${OFFICIAL_DISCIPLINES.length} hivatalos versenyszám van. Ebből ` +
    `${TRAINABLE_DISCIPLINES.length} kap saját szakági képzettséget.`,
    "A Ranch versatility rendes hivatalos verseny, de nincs saját szakági",
    "képzettsége: a Reining, Cutting, Working cow horse és Trail átlaga számít.",
    "",
    "Rendszeres szakágak minden héten bekerülhetnek a kínálatba. Időszakos",
    "szakágak tervezett versenyként jelennek meg a naptárban, és az egyik heti",
    "versenyhelyet foglalják el.",
    "",
  );
  for (const def of OFFICIAL_DISCIPLINES) {
    lines.push(...disciplineBlock(def), "");
  }

  heading(lines, "11. CSAK ESEMÉNYKÉNT SZEREPLŐ LOVAS DOLGOK");
  lines.push(
    `Összesen ${EVENT_DISCIPLINES.length} ilyen lovas dolog van. Ezek nem hivatalos versenyek,`,
    "nincs szakági képzettségük, nem szerepelnek előre a naptárban, és nem",
    "lehet rájuk körkarámban szakági edzést beállítani.",
    "",
    "Három csoportjuk van:",
    "",
    "A. Csak lovat kérnek, a ló képességei döntenek:",
    "   Lovasíjászat, Lovastorna, Trükklovaglás, Pólótorna, Súlyhúzó verseny.",
    "   A szervezők adják a lovast vagy kezelőt; Jack és az alkalmazottak",
    "   nem űzik ezeket a sportokat.",
    "",
    "B. Lovat és lovast kérnek, képesség nem számít:",
    "   Vándorcirkusz, Westernfilm-forgatás, Wild West Show, Városi",
    "   felvonulás, Marhaterelés. A megjelenésért garantált díj jár.",
    "",
    "C. Rendőrségi alkalmassági vizsga:",
    "   Csak lovat kér. Pénzdíj nincs. Siker esetén vételi ajánlat érkezik",
    "   a piaci érték másfélszereséért, plusz 3 hírnévpont jár.",
    "",
    "KÉPESSÉG ALAPJÁN DÖNTŐ ESEMÉNYEK MATEKJA",
    "---------------------------------------",
    "Eseménypontszám = ló súlyozott képességpontszáma",
    "                  − fáradtság × 0,04",
    "                  + véletlen −8 és +8 között.",
    "",
    "- A ló fáradtsága az esemény költségével még a pontszámítás előtt nő,",
    "  ezért a képletben már az esemény utáni fáradtság szerepel.",
    "- Siker, ha az eseménypontszám eléri a szakág küszöbét.",
    "- Kiemelkedő siker, ha legalább küszöb + 12 pontot ér el.",
    "- Kiemelkedő sikernél a pénzdíj 1,5-szörös, a hírnév +2 ponttal több.",
    "- Kudarc esetén költségtérítés jár: alapdíj 20%-a, 10 dollárra kerekítve.",
    "- Rendőrségi vizsgán kudarc esetén nincs ajánlat és nincs költségtérítés.",
    "- Az eseményablakban mutatott százalék becslés. Logisztikus képlettel",
    "  készül: 1 / (1 + e^(−(pontszám − küszöb) / 4)), 3% és 97% közé szorítva.",
    "  A tényleges sorsolás egyenletes −8 és +8 közötti véletlent használ,",
    "  ezért a mutatott százalék közelítő érték.",
    "",
    "MEGJELENÉSES ESEMÉNYEK",
    "----------------------",
    "- Ló és ember együtt kell.",
    "- Sem ló-, sem emberképesség nem számít.",
    "- A díj és hírnév garantált.",
    "- Az ember 14 XP-t kap.",
    "- A ló fáradtsága az esemény táblázatában szereplő értékkel nő.",
    "- A normál heti beosztás megmarad.",
    "",
  );
  for (const def of EVENT_DISCIPLINES) {
    lines.push(...disciplineBlock(def), "");
  }

  heading(lines, "12. VÉLETLENSZERŰ ESEMÉNYEK");
  lines.push(
    "GYAKORISÁG ÉS IDŐZÍTÉS",
    "---------------------",
    `- Minden héten ${pct(CONFIG.randomEventChancePerWeek)} eséllyel történik véletlenszerű esemény.`,
    "- Ha történik, a hét 15–85%-a közötti véletlen pillanatban jelenik meg.",
    "- Szünet alatt nem generálódik.",
    "- Egyszerre csak egy esemény lehet aktív.",
    "- Az esemény nem szerepel előre a naptárban.",
    "- Azonnal dönteni kell róla; nem tehető félre.",
    "- A résztvevők normál heti beosztása megmarad.",
    "- Az esemény hatása azonnali, hét zárásakor nem ismétlődik.",
    "",
    "MELYIK ESEMÉNY JÖN?",
    "-------------------",
    "- Ha van elérhető eseményszakág, 55% eséllyel abból sorsol a játék.",
    "- Az elérhető eseményszakágak közül egyenletesen választ.",
    "- Eseményszakág csak akkor jöhet, ha a farm hírnévszintje eléri a",
    "  szakág minimumát, és van legalább egy ló.",
    "- Rendőrségi vizsga csak akkor jöhet, ha a lóeladás már fel van oldva,",
    "  vagyis a 9. fejezet küldetése már felvehető vagy teljesült.",
    "- Ha nem eseményszakág jön, általános esemény sorsolódik.",
    "",
    "ÁLTALÁNOS ESEMÉNYEK",
    "-------------------",
    "Az általános események közül egyenletesen választ a játék. A rivális",
    "ajánlata csak akkor szerepel a lehetőségek között, ha van alkalmazott.",
    "",
    "- Helyi lovasrendezvény: ló és ember kell. +350 $, +4 hírnév,",
    "  ló fáradtsága +10, ember +14 XP.",
    "- Szomszéd kérése: ember kell. +520 $, ember +16 XP.",
    "- Kedvezményes építkezés: következő építés vagy fejlesztés 25%-kal",
    "  olcsóbb. A kedvezmény felhasználásig megmarad.",
    "- Különleges lóajánlat: jó minőségű ló kerül az újságba piaci értéke",
    "  62%-áért, két hétre.",
    "- Ígéretes alkalmazott jelentkezik: minőségi bónusszal generált ember",
    "  kerül az álláskeresők közé, felvételi díja fizetése 1,1-szerese,",
    "  két hétig elérhető.",
    "- Váratlan kiadás: javítás −450 $. Halogatáskor −2 hírnév.",
    "- Rivális ajánlata: marasztaló bónusz −500 $. Ha nem fizetsz, 55%",
    "  eséllyel a legjobb alkalmazott egy hétig nem elérhető, beosztása és",
    "  nevezése megszűnik. Jack nem csábítható el.",
    "- Nyugodt nap: minden ló fáradtsága −12 pont.",
    "",
    "Kihagyáskor a legtöbb eseménynél nincs büntetés. Kivétel a váratlan",
    "kiadás halogatása és a rivális ajánlata.",
  );

  heading(lines, "13. ÚJSÁG, LÓVÉTEL, LÓELADÁS, ÁLLÁSKERESŐK ÉS VEVŐK");
  lines.push(
    "ELADÓ LOVAK AZ ÚJSÁGBAN",
    "-----------------------",
    "- Egyszerre legfeljebb öt eladó ló szerepel.",
    "- Minden hirdetés 1–3 hétig marad.",
    "- Hét zárásakor a lejárt hirdetések eltűnnek, és új lovak érkeznek,",
    "  amíg újra öt hirdetés nem lesz.",
    "- Ló minőségi bónusza általában véletlen −3 és +6 között van.",
    "- 3. hírnévszinttől 30% eséllyel további +5 minőségi bónuszt kap.",
    "- Ár = piaci érték × véletlen 0,72–1,32, 10 dollárra kerekítve.",
    "- Lóvétel a 9. fejezettől lehetséges.",
    "- Vételhez szabad főistállóbeli hely és elég pénz kell.",
    "  A vemhes kancák csikóhely-foglalásai is számítanak.",
    "",
    "LÓELADÁS",
    "--------",
    "- Lóeladás a 9. fejezettől lehetséges.",
    "- Vemhes kanca nem adható el és nem hirdethető meg.",
    "- Azonnali eladás: piaci érték 50%-a.",
    "- Újsághirdetés: három ajánlat érkezik.",
    "- Ajánlatok összege: piaci érték 65–85%-a, 10 dollárra kerekítve.",
    "- Érkezési késés: a 0, 1, 2, 3, 4 hetes lehetőségek közül három",
    "  különböző érték sorsolódik.",
    "- Ajánlat elfogadható vagy elutasítható. Hirdetés visszavonható.",
    "- Eladáskor a ló beosztása, nevezése és hirdetése megszűnik.",
    "- Ugyanaz a ló nem adható el kétszer.",
    "",
    "VEVŐK HIRDETÉSEI",
    "----------------",
    "- Egyszerre legfeljebb három vevőhirdetés szerepel.",
    "- Egy hirdetés 2–4 hétig maradhat.",
    "- Felár: piaci érték × véletlen 1,25–1,55, 10 dollárra kerekítve.",
    "- Csak akkor adható el ló a vevőnek, ha a keresett képessége eléri",
    "  a minimumot.",
    "",
  );
  for (const buyer of BUYER_TEMPLATES) {
    lines.push(
      `- ${buyer.buyer}: ${abilityLabel(buyer.ability)} legalább ${buyer.minValue}. ` +
      `„${buyer.desc}”`,
    );
  }
  lines.push(
    "",
    "ÁLLÁSKERESŐK",
    "------------",
    "- Az újságban általában 4–5 álláskereső közül lehet választani.",
    "- Egy álláskereső hirdetése 2–4 hétig marad.",
    "- 3. hírnévszinttől 40% eséllyel minőségi bónuszt kap az új jelentkező.",
    "- Felvételi díj álláskeresőnél: heti fizetés × 1,4.",
    "",
    "SAJÁT ÁLLÁSHIRDETÉS",
    "------------------",
    `- Feladás ára: ${money(CONFIG.jobAdCost)}.`,
    "- Álláshirdetés a 11. fejezettől adható fel.",
    `- Aktív hirdetésnél minden hét zárásakor ${pct(CONFIG.jobApplicantChancePerWeek)} eséllyel érkezik jelentkező.`,
    "- Jelentkező három hétig elérhető.",
    "- Felvételi díja heti fizetése × 1,2.",
    "- Hirdetés bármikor visszavonható. A feladási díj nem jár vissza.",
    "",
    "HÍREK",
    "-----",
    "- A helyi hírek legfeljebb 24 bejegyzést őriznek meg.",
    "- Hír készül például hírnévszint-lépésről, győzelemről, csikó",
    "  születéséről, történeti fejezet teljesítéséről és rendőrségi ajánlatról.",
  );

  heading(lines, "14. PÉNZÜGYEK ÉS HETI ELŐREJELZÉS");
  lines.push(
    "HETI FIX KIADÁSOK",
    "-----------------",
    "- Alkalmazotti fizetések összege. Jack fizetése 0 $.",
    `- Lovak ellátása: lovanként ${money(CONFIG.horseUpkeepPerWeek)} hetente.`,
    "- Ellátást minden saját ló után fizetni kell, beosztástól függetlenül.",
    "",
    "HETI FIX BEVÉTEL",
    "----------------",
    "- Csak a lovardai vendéglovagoltatás számít fix bevételnek.",
    "- Csak emberrel ellátott, nem automatikus pihenésen lévő lovardai ló",
    "  termel bevételt.",
    "",
    "ELŐREJELZÉS KÉPLETE",
    "-------------------",
    "Heti haszon vagy veszteség = lovardai bevétel − fizetések − ellátás.",
    "Várható kassza = jelenlegi pénz + heti haszon vagy veszteség.",
    "",
    "Az előrejelzés nem tartalmazza:",
    "- versenydíjakat;",
    "- nevezési díjakat;",
    "- történeti jutalmakat;",
    "- lóvételt vagy lóeladást;",
    "- építést vagy fejlesztést;",
    "- felvételi díjat;",
    "- tenyésztési díjat;",
    "- véletlenszerű események pénzhatását.",
    "",
    "NEGATÍV KASSZA",
    "--------------",
    "- A kassza mehet mínuszba fizetések, ellátás vagy nevezési díj miatt.",
    "- Versenyre negatív kasszával is lehet nevezni, hitelre.",
    "- Építeni, lovat venni, alkalmazottat felvenni és álláshirdetést",
    "  feladni csak elég pénz esetén lehet.",
    "- Nincs külön kamat, hitelkeret vagy csődeljárás.",
    "",
    "PÉNZÜGYI NAPLÓ",
    "--------------",
    "- A legutóbbi 100 pénzügyi tétel marad meg.",
    "- Eredménynapló: legutóbbi 80 versenyeredmény.",
    "- Ló saját eredményei: legutóbbi 14.",
    "- Ember saját eredményei: legutóbbi 14.",
    "- Farmtrófeák: legutóbbi 400.",
  );

  heading(lines, "15. TÖRTÉNETI KÜLDETÉSEK ÉS ZÁROLÁSOK");
  lines.push(
    "A történet prológusból, 53 fejezetből és epilógusból áll. Minden",
    "fejezethez egy párbeszédes jelenet és egy játékmeneti küldetés tartozik.",
    "A párbeszéd megelőzi a feladatot. A válaszlehetőségek a reakciót",
    "változtatják, a történet végkimenetelét nem.",
    "",
    "MINDEN KÜLDETÉST KÜLÖN KELL TELJESÍTENI",
    "---------------------------------------",
    "- A küldetés haladása a fejezet párbeszédének lezárása után indul.",
    "- A játék ekkor rögzíti a kiinduló számlálókat. Ezt hívjuk baseline-nak.",
    "- Korábban elért edzés, versenyzés, győzelem, vásárlás, felvétel,",
    "  építés vagy megszerzett hírnévpont nem számít bele a számlálós célba.",
    "- Állapothoz kötött célnál, például épületszintnél vagy már elért",
    "  hírnévszintnél, a jelenlegi állapot számít. Ha már teljesült, a",
    "  küldetés akkor is kiíródik, és csak a következő hét zárásakor zárul",
    "  le jutalommal; nem tűnik el azonnal a párbeszéd után.",
    "- Felületi jelzőnél, például istálló vagy tulajdonosi ház megnyitásánál,",
    "  a megnyitást a küldetés felvétele után kell elvégezni.",
    "- A 17. fejezetben előbb hivatalos versenyt kell befejezni, utána kell",
    "  megnyitni a főistállót. A verseny előtti istállónyitás nem zárja ki",
    "  a verseny utáni regisztrálást.",
    "- A történet befejezése után korlátlan szabad játék következik.",
    "",
    "ZÁROLÁSOK",
    "---------",
    "- Hivatalos versenynevezés: 5. fejezettől. Utána presztízsszintet a",
    "  hírnév és a szakágankénti győzelmi feltétel szabályoz.",
    "- Ló vásárlása és eladása: 9. fejezettől.",
    "- Cowboybarakk megépítése: 10. fejezettől.",
    "- Alkalmazott felvétele és álláshirdetés: 11. fejezettől.",
    "- Lovarda megépítése: 13. fejezettől.",
    "- Tenyészistálló megépítése: 14. fejezettől.",
    "- Kis körkarámok megépítése: 15. fejezettől.",
    "- Regenerációs istálló megépítése: 23. fejezettől.",
    "- Épületzárolás csak az első megépítésre vonatkozik.",
    "",
    "FEJEZETEK, KÜLDETÉSEK ÉS JUTALMAK",
    "--------------------------------",
    "A párbeszédek teljes szövege külön fájlban van:",
    "ROCKRIDGE-RANCH-fokuldetesek.txt.",
    "",
  );
  for (const chapter of STORY_CHAPTERS) {
    lines.push(
      `${chapter.label} — ${chapter.title}`,
      `  Küldetés: ${chapter.objective}`,
      `  Jutalom: ${chapter.reward > 0 ? money(chapter.reward) : "—"}.`,
      "",
    );
  }

  heading(lines, "16. NAPTÁR, TERVEZETT VERSENYEK ÉS BAJNOKSÁGOK");
  lines.push(
    "IDŐSZAKOS VERSENYEK",
    "-------------------",
    "- A játék legfeljebb 16 hétre előre tervez időszakos versenyeket.",
    "- Két tervezett időszakos verseny között 3–6 hét telik el.",
    "- Csak hivatalos időszakos szakág terveződik.",
    "- A szakág minimum hírnévszintjének teljesülnie kell a tervezéskor.",
    "- Presztízsszint: véletlen 1 és a hírnév alapján elérhető maximum",
    "  között, de legfeljebb III. állami szint, és nem magasabb annál,",
    "  mint amit a szakágban elért győzelmek megengednek (megyei",
    "  időszakos verseny csak helyi győzelemmel terveződik).",
    "- Esedékességkor az időszakos verseny az egyik heti versenyhelyet",
    "  foglalja el, nem pluszban érkezik.",
    "- Ha több tervezett verseny esne ugyanarra a hétre, a rangosabb fut le.",
    "",
    "BAJNOKSÁGOK",
    "-----------",
    "- Bajnokság minden negyedik hónap W4 hetére terveződhet.",
    "- Legalább 3. hírnévszint (80 pont) kell hozzá.",
    "- Presztízse a hírnévszinttel nő: állami, regionális vagy országos.",
    "- Szakága rendszeres hivatalos szakágak közül sorsolódik, de csak",
    "  olyan szakág jöhet, ahol a győzelmi feltétel teljesül; ha a",
    "  legmagasabb szintre nincs ilyen szakág, eggyel alacsonyabb szintű",
    "  bajnokság terveződik.",
    "- Díjalapja 1,5-szörös, nevezési díja 1,15-szörös.",
    "- A bajnokság is az egyik heti versenyhelyet foglalja el.",
    "",
    "NAPTÁR",
    "------",
    "- A naptár a következő 12 hetet mutatja.",
    "- Látszanak a tervezett időszakos versenyek, bajnokságok és várható",
    "  ellések.",
    "- Véletlenszerű események nem szerepelnek előre a naptárban.",
  );

  heading(lines, "17. VÉLETLEN, KEREKÍTÉS, KORLÁTOK ÉS APRÓ SAJÁTOSSÁGOK");
  lines.push(
    "VÉLETLENSZÁM-GENERÁTOR",
    "----------------------",
    "- A játék saját, menthető állapotú véletlenszám-generátort használ.",
    "- Ezért ugyanabból a mentésből ugyanazokkal a döntésekkel sok sorsolás",
    "  megismételhető, de eltérő döntések eltérő sorrendben fogyaszthatják",
    "  a véletlen számokat.",
    "- Új játéknál a kezdőmag véletlen.",
    "",
    "KEREKÍTÉS",
    "---------",
    "- Pénzösszegek általában egész dollárra kerekítődnek.",
    "- Piaci érték, ajánlatok és rendőrségi ajánlat 10 dollárra kerekítődik.",
    "- Képességek és szakági XP tizedes értéket is őrizhet a háttérben,",
    "  még ha a felület csak becslést vagy szintet mutat.",
    "- Versenypontszám a felületen egy tizedesjegyre kerekítve látszik,",
    "  a sorrend a pontosabb érték alapján dől el.",
    "",
    "KORLÁTOK",
    "--------",
    `- Maximum ${CONFIG.maxHorses} ló, a főistálló férőhelyétől is függően.`,
    `- Maximum ${CONFIG.maxStaff} alkalmazott, a cowboybarakk férőhelyétől is függően.`,
    "- Emberképesség maximuma 10.",
    "- Szakági XP maximuma 160.",
    "- Fáradtság 0–100.",
    "- Lóképesség nem lépheti túl a saját rejtett potenciálját edzéssel.",
    "",
    "APRÓ SAJÁTOSSÁGOK, AMELYEKET ÉRDEMES TUDNI",
    "-----------------------------------------",
    "- A versenyablak győzelmi százaléka becslés, nem pontos szimuláció.",
    "- Eseményszakágnál a ló fáradtsága még a sikerpontszám előtt nő.",
    "- Rivális lovak fáradtsága induláskor 4–26 pont, és verseny után nem",
    "  változik úgy, mint a játékos lovaié. Ezért a pontszámukban ez állandó",
    "  hátrányként szerepel.",
    "- Rivális lovasok és lovak nem fejlődnek a játékoshoz hasonlóan minden",
    "  verseny után; erejüket a generált profiljuk adja.",
    "- A játékos lovainak és embereinek szakági XP-je viszont fejlődik.",
    "- A heti versenyek szakága rendszeres szakágak közül sorsolódik.",
    "  Időszakos szakág tervezett versenyként érkezik.",
    "- Ha egy tervezett verseny presztízse nem szerepel az adott heti",
    "  helyek között, a legalacsonyabb heti helyet foglalhatja el.",
    "- Rangosabb heti helyre csak győzelmi feltételt teljesítő szakág",
    "  kerülhet; különben alacsonyabb szintű, még meg nem nyert szakágú",
    "  verseny tölti ki a helyet.",
    "- A pénzügyi előrejelzés szándékosan csak fix tételeket tartalmaz.",
    "- A történeti jutalom pénz, hírnevet önmagában nem ad.",
  );

  heading(lines, "18. SZERKESZTHETŐ PARAMÉTERJEGYZÉK");
  lines.push(
    "Itt írhatod át vagy jegyezheted fel, mit szeretnél másképp. A „Saját",
    "érték / megjegyzés” sor üresen hagyható. Ha visszaküldöd a fájlt, ebből",
    "egyértelműen látszik, melyik számot mire kell módosítani a kódban.",
    "",
  );
  const params: [string, string, string][] = [
    ["Kezdő pénz", money(CONFIG.startMoney), "client/src/game.ts — CONFIG.startMoney"],
    ["Kezdő hírnév", `${CONFIG.startReputation} pont`, "client/src/game.ts — CONFIG.startReputation"],
    ["Ló ellátása hetente", money(CONFIG.horseUpkeepPerWeek), "client/src/game.ts — CONFIG.horseUpkeepPerWeek"],
    ["Normál idősebesség", `${dec(CONFIG.speedSecondsPerWeek[1] ?? 5)} másodperc/hét`, "client/src/game.ts — CONFIG.speedSecondsPerWeek"],
    ["Véletlenszerű esemény heti esélye", pct(CONFIG.randomEventChancePerWeek), "client/src/game.ts — CONFIG.randomEventChancePerWeek"],
    ["Maximum nevezés egy versenyre", `${CONFIG.maxEntriesPerCompetition} páros`, "client/src/game.ts — CONFIG.maxEntriesPerCompetition"],
    ["Képességedzés alapfejlődése", dec(CONFIG.trainingBaseGain), "client/src/game.ts — CONFIG.trainingBaseGain"],
    ["Szakági XP alapmennyisége", `${CONFIG.disciplineXpBase} XP`, "client/src/game.ts — CONFIG.disciplineXpBase"],
    ["Jack kezdő lóismerete", `${DEFAULT_PROTAGONIST.skills.knowledge}/10`, "client/src/game.ts — PROTAGONISTS"],
    ["Megismerési egység pontértéke", `${dec(CONFIG.potentialDiscovery.unit)} pont`, "client/src/game.ts — CONFIG.potentialDiscovery.unit"],
    ["Verseny megismerési pontja", `1 egység = ${dec(CONFIG.potentialDiscovery.competition)} pont`, "client/src/game.ts — CONFIG.potentialDiscovery.competition"],
    ["Képességedzés megismerési pontja", `1,5 egység = ${dec(CONFIG.potentialDiscovery.abilityTraining)} pont`, "client/src/game.ts — CONFIG.potentialDiscovery.abilityTraining"],
    ["Szakági edzés megismerési pontja", `0,5 egység = ${dec(CONFIG.potentialDiscovery.disciplineTraining)} pont`, "client/src/game.ts — CONFIG.potentialDiscovery.disciplineTraining"],
    ["Regeneráció megismerési pontja", `0,5 egység = ${dec(CONFIG.potentialDiscovery.regeneration)} pont`, "client/src/game.ts — CONFIG.potentialDiscovery.regeneration"],
    ["Megismerési szorzó alapja", dec(CONFIG.potentialDiscovery.knowledgeBase), "client/src/game.ts — CONFIG.potentialDiscovery.knowledgeBase"],
    ["Megismerési szorzó lóismeretenként", dec(CONFIG.potentialDiscovery.knowledgePerLevel), "client/src/game.ts — CONFIG.potentialDiscovery.knowledgePerLevel"],
    ["Könnyű edzés fáradtsága", `+${CONFIG.trainingFatigue[1]}`, "client/src/game.ts — CONFIG.trainingFatigue"],
    ["Normál edzés fáradtsága", `+${CONFIG.trainingFatigue[2]}`, "client/src/game.ts — CONFIG.trainingFatigue"],
    ["Kemény edzés fáradtsága", `+${CONFIG.trainingFatigue[3]}`, "client/src/game.ts — CONFIG.trainingFatigue"],
    ["Normál pihenés", `${CONFIG.restFatigue} fáradtság/hét`, "client/src/game.ts — CONFIG.restFatigue"],
    ["Regeneráció alapja", `${CONFIG.regenBaseFatigue} fáradtság/hét`, "client/src/game.ts — CONFIG.regenBaseFatigue"],
    ["Automatikus pihenés küszöbe", `${CONFIG.autoRest.restThreshold}% erőnlét`, "client/src/game.ts — CONFIG.autoRest"],
    ["Automatikus visszatérés küszöbe", `${CONFIG.autoRest.resumeThreshold}% erőnlét`, "client/src/game.ts — CONFIG.autoRest"],
    ["Lovardai alapbevétel", money(CONFIG.lovardaBaseIncome), "client/src/game.ts — CONFIG.lovardaBaseIncome"],
    ["Lovardai fáradtság", `+${CONFIG.lovardaFatigue}`, "client/src/game.ts — CONFIG.lovardaFatigue"],
    ["Fogantatás alapessélye", pct(CONFIG.breedingBaseChance), "client/src/game.ts — CONFIG.breedingBaseChance"],
    ["Tenyésztési díj alapja", money(CONFIG.breedingFee), "client/src/game.ts — CONFIG.breedingFee"],
    ["Vemhesség hossza", `${CONFIG.pregnancyWeeks} hét`, "client/src/game.ts — CONFIG.pregnancyWeeks"],
    ["Csikó felnevelése", `${CONFIG.raisingWeeks} hét`, "client/src/game.ts — CONFIG.raisingWeeks"],
    ["Tenyésztési lehűlés", `${CONFIG.breedingCooldownWeeks} hét`, "client/src/game.ts — CONFIG.breedingCooldownWeeks"],
    ["Azonnali lóeladás aránya", pct(CONFIG.instantSellRate), "client/src/game.ts — CONFIG.instantSellRate"],
    ["Hirdetési ajánlat minimuma", pct(CONFIG.offerRateMin), "client/src/game.ts — CONFIG.offerRateMin"],
    ["Hirdetési ajánlat maximuma", pct(CONFIG.offerRateMax), "client/src/game.ts — CONFIG.offerRateMax"],
    ["Álláshirdetés ára", money(CONFIG.jobAdCost), "client/src/game.ts — CONFIG.jobAdCost"],
    ["Jelentkező heti esélye", pct(CONFIG.jobApplicantChancePerWeek), "client/src/game.ts — CONFIG.jobApplicantChancePerWeek"],
    ["XP alapküszöb", `${CONFIG.xpBase} XP`, "client/src/game.ts — CONFIG.xpBase"],
    ["XP küszöbnövekedés", `${dec(CONFIG.xpGrowth)}× szintenként`, "client/src/game.ts — CONFIG.xpGrowth"],
  ];
  for (const level of REPUTATION_LEVELS.slice(1)) {
    params.push([
      `${level.level}. hírnévszint küszöbe (${level.label})`,
      `${level.threshold} pont`,
      "client/src/game.ts — REPUTATION_LEVELS",
    ]);
  }
  params.push([
    "Győzelmi feltétel rangosabb szinthez",
    "1 győzelem az eggyel alacsonyabb szinten, minden szakágban külön",
    "client/src/game.ts — competitionWinRequirementMet",
  ]);
  REPUTATION_GAIN_BY_PLACE.forEach((gain, index) => {
    params.push([
      `Hírnév ${index + 1}. helyért, presztízs szorzó nélkül`,
      `${gain} pont`,
      "client/src/game.ts — REPUTATION_GAIN_BY_PLACE",
    ]);
  });
  for (const prestige of PRESTIGE_LEVELS) {
    const data = TIER_DATA[prestige.tier as PrestigeTier];
    params.push(
      [`${prestige.label} nevezési díja`, money(data.entryFee), "client/src/game.ts — TIER_DATA"],
      [`${prestige.label} alap díjalapja`, money(data.prizePool), "client/src/game.ts — TIER_DATA"],
      [`${prestige.label} ellenfél-erőssége`, `${data.opponentLevel}`, "client/src/game.ts — TIER_DATA"],
    );
  }
  PRIZE_SHARES.forEach((share, index) => {
    params.push([
      `Díjalap ${index + 1}. helyért`,
      pct(share),
      "client/src/game.ts — PRIZE_SHARES",
    ]);
  });
  for (const [key, def] of Object.entries(BUILDINGS) as [BuildingKey, typeof BUILDINGS[BuildingKey]][]) {
    params.push([
      `${def.label} alapára`,
      money(def.baseCost),
      `client/src/game.ts — BUILDINGS.${key}.baseCost`,
    ]);
    params.push([
      `${def.label} maximum szintje`,
      `${def.maxLevel}`,
      `client/src/game.ts — BUILDINGS.${key}.maxLevel`,
    ]);
  }
  for (const def of DISCIPLINES) {
    params.push([
      `${def.label} fáradtsága`,
      `+${def.fatigue}`,
      `client/src/game.ts — DISCIPLINES, „${def.key}” szakág`,
    ]);
    if (def.eventThreshold !== undefined) {
      params.push([
        `${def.label} siker küszöbe`,
        `${def.eventThreshold} pont`,
        `client/src/game.ts — DISCIPLINES, „${def.key}” szakág`,
      ]);
    }
    if (def.category === "event") {
      params.push([
        `${def.label} alapdíja`,
        money(def.eventReward ?? 0),
        `client/src/game.ts — DISCIPLINES, „${def.key}” szakág`,
      ]);
    }
  }
  params.forEach(([name, value, location], index) => {
    lines.push(
      `${index + 1}. ${name}`,
      `   Jelenlegi érték: ${value}.`,
      `   Kód helye: ${location}.`,
      "   Saját érték / megjegyzés: ________________________________________",
      "",
    );
  });

  lines.push(
    line("="),
    "VÉGE",
    line("="),
    "",
    "Ha módosítást kérsz, elég a paraméterjegyzékben átírni a kívánt értéket,",
    "vagy a szövegben megjegyzést hagyni. A játék kódjában a megadott helyen",
    "kell átvezetni a változást, utána a letölthető szabályfájl új értéket fog",
    "mutatni.",
  );

  return `${lines.join("\n")}\n`;
}
