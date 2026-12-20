// ─────────────────────────────────────────────────────────────────────────────
// ROCKRIDGE RANCH — történeti rendszer adatai.
//
// A prológus Q00, a fejezetszám a küldetés száma (1–53), végül epilógus.
// A jelenet mindig megelőzi a feladatot. A címek szerkesztői címek.
// A válasz felirata Jack választott sorával azonos, és csak egyszer hangzik
// el: a párbeszédfelület a választás kattintásakor rögtön a másik szereplő
// reakciójával folytatja, a saját sort nem kell külön végigkattintani.
//
// Minden küldetést külön kell teljesíteni: a haladás a küldetés
// felvételekor (a fejezet jelenetének lezárásakor) indul nulláról, a
// korábban elért eredmények nem számítanak bele. Az állapothoz kötött
// céloknál (pl. „legyen legalább első szintű cowboybarakkod”) akkor is
// kiíródik a küldetés, ha már teljesült: ilyenkor a következő hét
// zárásáig látható marad, és csak utána zárul le jutalommal.
//
// Bizonyos lehetőségek a történet előrehaladásához kötöttek (lásd a
// game.ts storyLockMessage függvényét): például alkalmazott csak a
// 11. fejezetben, Earl feladatkiadása után vehető fel, így a küldetések
// akkor sem válnak megoldhatatlanná, ha a játékos előbb versenyezne.
// ─────────────────────────────────────────────────────────────────────────────

export type CharId =
  | "jack" | "bennett" | "earl" | "walt" | "caldwell" | "unknown"
  | "evelyn" | "mike" | "sarah" | "ruth";

export type Expression = "neutral" | "smile" | "serious" | "surprised";
export const EXPRESSION_COLUMN: Record<Expression, number> = {
  neutral: 0, smile: 1, serious: 2, surprised: 3,
};

export interface StoryCharacter {
  name: string;
  role: string;
  /** Portrélap és sor a lapon belül (oszlop = arckifejezés). Bennettnek
   *  külön négypaneles portrésávja van, hogy ne hasonlítson Caldwellre. */
  sheet: "a" | "b" | "c" | "bennett";
  row: number;
}

export const STORY_CHARACTERS: Record<CharId, StoryCharacter> = {
  jack: { name: "Jack Mercer", role: "A főszereplő — egykori autószerelő, a ranch új vezetője", sheet: "a", row: 0 },
  bennett: { name: "Thomas Bennett", role: "Walter régi ügyvédje", sheet: "bennett", row: 0 },
  earl: { name: "Earl Dawson", role: "Nyugdíjas cowboy, a család régi barátja", sheet: "a", row: 2 },
  walt: { name: "Walter „Walt” Mercer", role: "Jack nagybátyja, a Rockridge Ranch egykori tulajdonosa", sheet: "a", row: 3 },
  caldwell: { name: "Victor Caldwell", role: "A Frontier bankfiók vezetője", sheet: "b", row: 1 },
  unknown: { name: "Ismeretlen", role: "", sheet: "b", row: 3 },
  evelyn: { name: "Evelyn Blackwood", role: "A szomszédos Blackwood Ranch tulajdonosa, Jack gyerekkori ismerőse", sheet: "c", row: 0 },
  mike: { name: "Mike", role: "Jack volt munkatársa a városi autóműhelyben", sheet: "c", row: 1 },
  sarah: { name: "Dr. Sarah Collins", role: "Állatorvos", sheet: "c", row: 2 },
  ruth: { name: "Ruth Bell", role: "A bank egykori pénztárosa", sheet: "c", row: 3 },
};

export type StoryBackground = "office" | "frontier" | "town" | "arena" | "ranch" | "stable";

export interface DialogueLine {
  who: CharId;
  text: string;
  expr?: Expression;
}
export interface DialogueChoiceOption {
  label: string;
  lines: DialogueLine[];
}
export type DialogueNode =
  | DialogueLine
  | { choice: DialogueChoiceOption[] };

export interface StoryScene {
  id: string;
  title: string;
  bg: StoryBackground;
  /** A jelenet két fő beszélője (bal és jobb oldali portré). Háromszereplős
   *  jelenetben a harmadik beszélő portréja a jobb oldalon jelenik meg. */
  speakers: [CharId, CharId];
  /** Csak a főistálló megnyitásakor induljon el automatikusan. */
  trigger?: "stable";
  nodes: DialogueNode[];
}

/** Egy küldetésfeltétel-rész: számláló-haladás a felvétel óta, állapot,
 *  vagy felületi jelző (pl. épület megnyitása). */
export type ObjectiveOption =
  | { kind: "delta"; metric: string; target: number; label: string }
  | { kind: "state"; check: string; label: string }
  | { kind: "flag"; flag: string; label: string }
  | { kind: "always"; label: string };

/** A küldetés feltétele: „any” esetén bármelyik rész elég, „all” esetén
 *  mindegyik kell. A game.ts értékeli ki a farm állapota alapján. */
export type ObjectiveSpec =
  | { any: ObjectiveOption[] }
  | { all: ObjectiveOption[] };

const D = (metric: string, target: number, label: string): ObjectiveOption =>
  ({ kind: "delta", metric, target, label });
const S = (check: string, label: string): ObjectiveOption =>
  ({ kind: "state", check, label });
const F = (flag: string, label: string): ObjectiveOption =>
  ({ kind: "flag", flag, label });
const ANY = (...options: ObjectiveOption[]): ObjectiveSpec => ({ any: options });
const ALL = (...options: ObjectiveOption[]): ObjectiveSpec => ({ all: options });

export interface StoryChapter {
  id: string;
  label: string;
  title: string;
  /** A küldetés szövege, a játékosnak megfogalmazva. */
  objective: string;
  condition: ObjectiveSpec;
  /** A küldetés teljesítéséért járó jutalom ($). */
  reward: number;
  scenes: StoryScene[];
}

const L = (who: CharId, text: string, expr?: Expression): DialogueLine =>
  expr ? { who, text, expr } : { who, text };
const C = (...options: [string, DialogueLine[]][]): DialogueNode => ({
  choice: options.map(([label, lines]) => ({ label, lines })),
});
const SC = (
  id: string, title: string, bg: StoryBackground,
  speakers: [CharId, CharId], nodes: DialogueNode[], trigger?: "stable",
): StoryScene => ({ id, title, bg, speakers, nodes, ...(trigger ? { trigger } : {}) });

export const STORY_CHAPTERS: StoryChapter[] = [
  // ── Prológus (Q00) ────────────────────────────────────────────────────────
  {
    id: "prologue", label: "Prológus", title: "Az ügyvédi iroda",
    objective: "Érkezz meg a Rockridge Ranchra.",
    condition: ANY({ kind: "always", label: "Megérkezés a ranchra" }),
    reward: 0,
    scenes: [SC("prologue-office", "Az ügyvédi iroda", "office", ["jack", "bennett"], [
      L("bennett", "Mercer úr? Thomas Bennett vagyok. Sajnálom, hogy a műhelyben kellett keresnem."),
      L("jack", "A főnök csak annyit mondott, hogy Walt bácsival történt valami."),
      L("bennett", "A gép, amin utazott, a tengerbe zuhant. Megtalálták a roncs egy részét. A nagybátyját nem.", "serious"),
      L("jack", "És még keresik?"),
      L("bennett", "A parti őrség ma reggel leállította a keresést.", "serious"),
      C(
        ["Apa tudja már?", [
          L("jack", "Apa tudja már?"),
          L("bennett", "Igen. Henry megkért, hogy önt személyesen értesítsem."),
        ]],
        ["Biztos, hogy felszállt arra a gépre?", [
          L("jack", "Biztos, hogy felszállt arra a gépre?"),
          L("bennett", "A pilótát kimentették. Ő látta utoljára Waltert."),
        ]],
      ),
      L("jack", "Utoljára karácsonykor hívott. Azt mondtam, visszahívom."),
      L("bennett", "Ráérünk a többit később is."),
      L("jack", "Mondja csak."),
      L("bennett", "Walter önt nevezte meg egyetlen örökösének. Amíg nem tudjuk, mi történt vele, a vagyonkezelői megbízása alapján ön vezetheti a ranchot."),
      L("jack", "Én autószerelő vagyok."),
      L("bennett", "Akkor legalább a traktorral nem lesz gondja.", "smile"),
      L("jack", "Ki eteti a lovakat?"),
      L("bennett", "Earl Dawson. Azt mondta, egy lóval még elbír, de örülne, ha sietne."),
    ])],
  },

  // ── 1. fejezet ────────────────────────────────────────────────────────────
  {
    id: "ch01", label: "1. fejezet", title: "Hazatérés",
    objective: "Nyisd meg Rusty adatlapját a főistállóban.",
    condition: ANY(F("viewedRusty", "Rusty adatlapjának megnyitása a főistállóban")),
    reward: 100,
    scenes: [SC("ch01-homecoming", "Hazatérés", "ranch", ["jack", "earl"], [
      L("earl", "Hát a mindenit. Utoljára akkor láttalak, amikor még sámliról kellett felmásznod egy pónira.", "smile"),
      L("jack", "Reméltem, hogy legalább valaki örülni fog nekem."),
      L("earl", "A ló biztosan. Én takarítok utána, nekem már kevésbé őszinte a mosolyom."),
      L("jack", "Mi történt ezzel a hellyel?"),
      L("earl", "Ezt, fiam, én is szerettem volna megkérdezni a nagybátyádtól."),
      L("jack", "És ő volna az egész ménes?"),
      L("earl", "Rusty. A zsebedet nézi."),
      C(
        ["Van nálam egy alma.", [
          L("jack", "Van nálam egy alma."),
          L("earl", "Darabold fel neki. A másik felét úgyis megtalálja."),
        ]],
        ["Barátságos?", [
          L("jack", "Barátságos?"),
          L("earl", "Ha meg akar harapni, előtte általában szól."),
          L("jack", "Hogyan?"),
          L("earl", "Kinyitja a száját."),
        ]],
      ),
    ])],
  },

  // ── 2. fejezet ────────────────────────────────────────────────────────────
  {
    id: "ch02", label: "2. fejezet", title: "A sámli",
    objective: "Edzd Rustyt egy hétig a nagy körkarámban.",
    condition: ANY(D("rustyBigPenWeeks", 1, "Rusty edzéshete a nagy körkarámban")),
    reward: 150,
    scenes: [SC("ch02-stool", "A sámli", "stable", ["jack", "earl"], [
      L("jack", "Ezt a nyerget még én olajoztam be utoljára?"),
      L("earl", "A szaga alapján könnyen lehet. Mikor ültél utoljára lovon?"),
      L("jack", "Még megvolt a bajuszod."),
      L("earl", "Akkor először maradjatok a karámban."),
      L("jack", "Rusty miatt?"),
      L("earl", "Miattad."),
    ])],
  },

  // ── 3. fejezet ────────────────────────────────────────────────────────────
  {
    id: "ch03", label: "3. fejezet", title: "Az egyik irány",
    objective: "Végezz egy hét képességedzést bármelyik lóval.",
    condition: ANY(D("abilityTrainHorseWeeks", 1, "Képességedzés lóhétben")),
    reward: 150,
    scenes: [SC("ch03-direction", "Az egyik irány", "ranch", ["jack", "earl"], [
      L("earl", "Érezted, hogy bal kézen hogy rádől a körre?"),
      L("jack", "Azt hittem, én ülök ferdén."),
      L("earl", "Te is."),
      C(
        ["Ezt most hogy válasszam szét?", [
          L("jack", "Ezt most hogy válasszam szét?"),
          L("earl", "Figyeld meg szabadon, nyereg nélkül. Akkor kiderül, mennyi a te érdemed."),
        ]],
        ["Azt azért mondhattad volna odabent.", [
          L("jack", "Azt azért mondhattad volna odabent."),
          L("earl", "Mondtam. Kétszer is elmentél mellettem."),
        ]],
      ),
    ])],
  },

  // ── 4. fejezet ────────────────────────────────────────────────────────────
  {
    id: "ch04", label: "4. fejezet", title: "A műhelyből keresnek",
    objective: "Végezz egy hét szakági edzést egy választott versenyszámra.",
    condition: ANY(D("disciplineTrainHorseWeeks", 1, "Szakági edzés lóhétben")),
    reward: 200,
    scenes: [SC("ch04-workshop-call", "A műhelyből keresnek", "ranch", ["jack", "mike"], [
      L("mike", "Jack, itt Mike. Hol a hosszú dugókulcsod?"),
      L("jack", "A piros fiókban, a rongy alatt."),
      L("mike", "Megvan. Te hogy vagy?"),
      L("jack", "Reggel majdnem felhívtam az öreget, hogy megkérdezzem, melyik számban indítaná a lovát."),
      L("mike", "Aztán?"),
      L("jack", "Aztán ültem egy darabig a telefonnal a kezemben."),
      L("mike", "Próbáld ki, amelyiket te szeretted. Melyik volt az?"),
      L("jack", "Attól függött, melyikben nem indult a szomszéd kislány."),
    ])],
  },

  // ── 5. fejezet ────────────────────────────────────────────────────────────
  {
    id: "ch05", label: "5. fejezet", title: "A nevezési díj",
    objective: "Indulj el egy hivatalos versenyen.",
    condition: ANY(D("totalStarts", 1, "Hivatalos versenyindulás")),
    reward: 200,
    scenes: [SC("ch05-entry-fee", "A nevezési díj", "ranch", ["jack", "earl"], [
      L("jack", "Mi van, ha utolsók leszünk?"),
      L("earl", "Walt első versenyén a lova a tribünhöz ment a cél helyett."),
      L("jack", "Miért?"),
      L("earl", "Ott ült a gazdája egy zacskó almával."),
      C(
        ["És Walt mit szólt hozzá?", [
          L("jack", "És Walt mit szólt hozzá?"),
          L("earl", "Vett egy zacskóval ő is."),
        ]],
        ["Ezt most találtad ki.", [
          L("jack", "Ezt most találtad ki."),
          L("earl", "Kérdezd meg a gazdáját. Itt áll előtted."),
        ]],
      ),
    ])],
  },

  // ── 6. fejezet ────────────────────────────────────────────────────────────
  {
    id: "ch06", label: "6. fejezet", title: "A fiókigazgató",
    objective: "Legyen legalább 500 dollár a kasszában.",
    condition: ANY(S("money500", "Kassza legalább 500 $")),
    reward: 250,
    scenes: [SC("ch06-branch-manager", "A fiókigazgató", "town", ["jack", "caldwell"], [
      L("caldwell", "Jack Mercer? Victor Caldwell vagyok, én vezetem a Frontier itteni bankfiókját. Earl szerint magát érdekli egy használt lószállító."),
      L("jack", "Attól függ, mennyit kér érte."),
      L("caldwell", "Már elkelt. De ha megmondja, mennyit szánt rá, körbekérdezek."),
      L("jack", "Úgy ötszázat félre tudnék tenni."),
      L("caldwell", "Akkor azt hagyja is a bankban. Az enyém az év nagy részében a fészerben áll. Ha kell, elkérheti."),
      L("jack", "Mennyivel tartozom érte?"),
      L("caldwell", "Ha rájön, mi zörög a bal keréknél, kvittek vagyunk."),
    ])],
  },

  // ── 7. fejezet ────────────────────────────────────────────────────────────
  {
    id: "ch07", label: "7. fejezet", title: "A másik oldal",
    objective: "Zárj egy hetet magasabb egyenleggel, mint amennyivel kezdted.",
    condition: ANY(D("profitWeeks", 1, "Nyereséges hétzárás")),
    reward: 250,
    scenes: [SC("ch07-other-side", "A másik oldal", "town", ["jack", "caldwell"], [
      L("jack", "Megtaláltam a zörgést. Valaki egy villáskulcsot hagyott a dísztárcsa mögött."),
      L("caldwell", "Akkor már azt is tudom, melyik fiam cserélt kereket."),
      L("jack", "Maga is tart lovakat?"),
      L("caldwell", "Tartottam. Minden vasárnap beírtam a füzetembe, mennyit nyertem."),
      C(
        ["Megérte?", [
          L("jack", "Megérte?"),
          L("caldwell", "Egészen addig úgy tűnt, amíg a feleségem a másik oldalra be nem írta a kiadásokat."),
        ]],
        ["Walternek is volt ilyen füzete.", [
          L("jack", "Walternek is volt ilyen füzete."),
          L("caldwell", "Tudom. A kiadásoknak nála is rengeteg üres hely maradt."),
        ]],
      ),
    ])],
  },

  // ── 8. fejezet ────────────────────────────────────────────────────────────
  {
    id: "ch08", label: "8. fejezet", title: "A szomszéd kislány",
    objective: "Szerezz egy dobogós helyezést hivatalos versenyen.",
    condition: ANY(D("podiums", 1, "Dobogós helyezés")),
    reward: 300,
    scenes: [SC("ch08-neighbor-girl", "A szomszéd kislány", "arena", ["jack", "evelyn"], [
      L("evelyn", "Mercer úr. Azt hiszem, ez a maga kesztyűje."),
      L("jack", "Köszönöm. Ismerjük egymást?"),
      L("evelyn", "Egyszer belelökött az itatóba."),
      L("jack", "Evie?", "surprised"),
      L("evelyn", "Mostanában inkább Evelyn."),
      C(
        ["Azt hittem, elfelejtetted.", [
          L("jack", "Azt hittem, elfelejtetted."),
          L("evelyn", "A Blackwood családban elég jó a memóriánk."),
        ]],
        ["Te húztál be magaddal!", [
          L("jack", "Te húztál be magaddal!"),
          L("evelyn", "És maga még most is olyan sértetten mondja, mintha én kezdtem volna."),
        ]],
      ),
      L("jack", "Hogy van az édesapád?"),
      L("evelyn", "Apa négy éve meghalt."),
      L("jack", "Evelyn, sajnálom. Nem tudtam."),
      L("evelyn", "Gondoltam. A kesztyű másik felét a bíróknál keresse."),
    ])],
  },

  // ── 9. fejezet ────────────────────────────────────────────────────────────
  {
    id: "ch09", label: "9. fejezet", title: "A szabad boksz",
    objective: "Legyen legalább két saját lovad. Eladó lovakat az újságban találsz.",
    condition: ANY(S("horses2", "Saját lovak száma legalább 2")),
    reward: 300,
    scenes: [SC("ch09-free-stall", "A szabad boksz", "town", ["jack", "caldwell"], [
      L("caldwell", "Hány indulást hagyna ki, ha egy lovának pihenőt kellene adni?"),
      L("jack", "Még egyet is nehezen engednék meg magamnak."),
      L("caldwell", "Nézze meg a vasárnapi hirdetéseket. A tenyésztők olyankor viszik le az árakat, amikor tele az istálló."),
      L("jack", "És ha az enyém is megtelik?"),
      L("caldwell", "Akkor maga adja fel a hirdetést."),
    ])],
  },

  // ── 10. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch10", label: "10. fejezet", title: "A régi priccsek",
    objective: "Legyen legalább első szintű cowboybarakkod.",
    condition: ANY(S("building:bunkhouse:1", "Cowboybarakk szintje legalább 1")),
    reward: 350,
    scenes: [SC("ch10-old-bunks", "A régi priccsek", "ranch", ["jack", "earl"], [
      L("jack", "Earl, hol aludtatok annak idején?"),
      L("earl", "A barakkban. Az ablak melletti ágy az enyém volt. Miért?"),
      L("jack", "Ha idehívok valakit dolgozni, nem járhat ki mindennap a városból."),
      L("earl", "Akkor a tetővel kezdd. Esőben az ablak melletti ágy volt a legrosszabb."),
      L("jack", "Miért azt választottad?"),
      L("earl", "Én érkeztem utoljára."),
    ])],
  },

  // ── 11. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch11", label: "11. fejezet", title: "Még két kéz",
    objective: "Vegyél fel egy alkalmazottat az újságból.",
    condition: ANY(D("hires", 1, "Új alkalmazott felvétele")),
    reward: 350,
    scenes: [SC("ch11-two-more-hands", "Még két kéz", "ranch", ["jack", "earl"], [
      L("earl", "Ha te elmész versenyre, ki dolgozik addig az itthon maradt lovakkal?"),
      L("jack", "Attól tartok, aznap szabadnapjuk van."),
      L("earl", "Ideje volna kerítened valakit."),
      C(
        ["Te mennyit kérnél?", [
          L("jack", "Te mennyit kérnél?"),
          L("earl", "Heti ötezret, háromnapos munkahéttel. Dél előtt ne keress."),
          L("jack", "Ennyit én sem keresek."),
          L("earl", "Akkor lapozz az álláshirdetésekhez. Én már csak tanácsot adok, azt ingyen."),
        ]],
        ["Hol találok valakit, akire rá merem bízni őket?", [
          L("jack", "Hol találok valakit, akire rá merem bízni őket?"),
          L("earl", "Nézz körül az újságban. Aki azt írja, bármilyen lóval elboldogul, attól kérj egy nevet is, aki ezt látta."),
        ]],
        ["Jó, nézek valakit.", [
          L("jack", "Jó, nézek valakit."),
          L("earl", "Minél előbb, annál jobb. A jó lovasok hamar elkelnek."),
        ]],
      ),
    ])],
  },

  // ── 12. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch12", label: "12. fejezet", title: "Két nyereg",
    objective: "Egy héten két különböző ló eddzen, akár egy körkarámban.",
    condition: ANY(D("twoHorseTrainWeeks", 1, "Hét két edző lóval")),
    reward: 400,
    scenes: [SC("ch12-two-saddles", "Két nyereg", "ranch", ["jack", "mike"], [
      L("mike", "A főnököd azt kérdezi, mikor tudnál beugrani."),
      L("jack", "Mike, most én is beosztást írok."),
      L("mike", "Te?"),
      L("jack", "Mi van abban?"),
      L("mike", "Semmi. Csak szólj annak a szegény embernek, hogy a fizetését pénteken kérje, mielőtt elfelejted."),
    ])],
  },

  // ── 13. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch13", label: "13. fejezet", title: "Az első vendég",
    objective: "Legyen működő lovardád, és ossz be oda egy lovat egy hétre.",
    condition: ALL(
      S("building:lovarda:1", "Lovarda szintje legalább 1"),
      D("lovardaHorseWeeks", 1, "Lovardai lóhét"),
    ),
    reward: 400,
    scenes: [SC("ch13-first-guest", "Az első vendég", "town", ["jack", "caldwell"], [
      L("caldwell", "A lányom lovagolni tanulna. Kit ajánlana?"),
      L("jack", "Earl biztos tud valakit."),
      L("caldwell", "Én arra gondoltam, hogy magukat."),
      C(
        ["Még sosem tanítottam gyereket.", [
          L("jack", "Még sosem tanítottam gyereket."),
          L("caldwell", "Akkor előnyt élvez. Ő még sosem ült lovon."),
        ]],
        ["Fél a lovaktól?", [
          L("jack", "Fél a lovaktól?"),
          L("caldwell", "Egyelőre csak én."),
        ]],
      ),
      L("caldwell", "A szülők akkor is fizetnek az óráért, ha vasárnap elviszi a szél a versenysátrat."),
    ])],
  },

  // ── 14. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch14", label: "14. fejezet", title: "A csikó helye",
    objective: "Teljesíts két lóhetet a lovardában, vagy szerezz egy hivatalos győzelmet.",
    condition: ANY(
      D("lovardaHorseWeeks", 2, "Lovardai lóhét"),
      D("totalWins", 1, "Hivatalos győzelem"),
    ),
    reward: 450,
    scenes: [SC("ch14-foal-place", "A csikó helye", "stable", ["jack", "earl"], [
      L("jack", "Miért volt mindig egy üres boksz a kancák mellett?"),
      L("earl", "Ha pároztattok, legyen hozzá embered is. Utána már mehet vissza a dolgára. Walt előre helyet csinált a csikónak. Különben mire megérkezett, Bill már vett volna oda valamit."),
      L("jack", "William Blackwood?"),
      L("earl", "Együtt vitték az egészet. Bill szedte a pénzt az órák után, Walt meg elköltötte, mire Bill beért vele a házba."),
      L("jack", "Miért mentek szét?"),
      L("earl", "Utoljára egy Whiskey Sunrise nevű lovon vesztek össze. Én akkoriban jobban szerettem odakint dolgozni."),
    ])],
  },

  // ── 15. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch15", label: "15. fejezet", title: "Külön munka",
    objective: "Legyen legalább egy kis körkarámod, vagy végezz három szakági edzést.",
    condition: ANY(
      S("building:smallpenAny:1", "Kis körkarám szintje legalább 1"),
      D("disciplineTrainHorseWeeks", 3, "Szakági edzés lóhétben"),
    ),
    reward: 450,
    scenes: [SC("ch15-separate-work", "Külön munka", "ranch", ["jack", "caldwell"], [
      L("caldwell", "Ha kétféle munkát akar végeztetni, ahhoz két karám kell. Van helyük a nagy mellett?"),
      L("jack", "Hely van. A kerítés viszi el a pénzt."),
      L("caldwell", "A fűrésztelepen hivatkozzon rám. És ha már kiszállnak, kérjen árat a bővítésre is."),
      L("jack", "Azt hittem, az ötszázhoz ne nyúljak."),
      L("caldwell", "Akkor még nem tudtam, mire képes."),
    ])],
  },

  // ── 16. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch16", label: "16. fejezet", title: "Nagyobb tervek",
    objective: "Legyen három lovad vagy két alkalmazottad.",
    condition: ANY(
      S("horses3", "Saját lovak száma legalább 3"),
      S("employees2", "Alkalmazottak száma legalább 2"),
    ),
    reward: 500,
    scenes: [SC("ch16-bigger-plans", "Nagyobb tervek", "ranch", ["jack", "caldwell"], [
      L("caldwell", "A patakon túli legelőn hány lovat tudna tartani?"),
      L("jack", "A Millerekén? Mérget vehetek rá, hogy Tom nem adja bérbe."),
      L("caldwell", "Bérbe valóban nem. Vásárláson gondolkodott már?"),
      L("jack", "Előbb a saját istállómat tölteném meg."),
      L("caldwell", "Helyes. És legyen, aki dolgozik is benne. A többit bízza rám."),
    ])],
  },

  // ── 17. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch17", label: "17. fejezet", title: "A patakon túl",
    objective: "Fejezz be egy hivatalos versenyt, majd nyisd meg a főistállót.",
    condition: ALL(
      D("totalStarts", 1, "Hivatalos verseny befejezése"),
      F("viewedStableAfterComp", "Főistálló megnyitása a verseny után"),
    ),
    reward: 500,
    scenes: [SC("ch17-across-creek", "A patakon túl", "town", ["jack", "caldwell"], [
      L("caldwell", "Megvan az ár. A Miller birtokért ennyiért máskor csak a legelőt kapná."),
      L("jack", "A bank ennyit adna nekem?"),
      L("caldwell", "A teljes vételárat, a Rockridge fedezetével. Tomék rendezhetnék a tartozásukat, még maradna is valamijük."),
      C(
        ["Tom kért meg, hogy keressen vevőt?", [
          L("jack", "Tom kért meg, hogy keressen vevőt?"),
          L("caldwell", "Én vetettem fel. Azt kérte, hagyjak neki időt a családdal beszélni."),
        ]],
        ["És a házuk?", [
          L("jack", "És a házuk?"),
          L("caldwell", "Az is benne van az árban. A költözésre kapnának haladékot."),
        ]],
      ),
      L("jack", "Ha ezzel Tomék is jól járnak… Hozza ki a szerződést. A verseny után az istállóban leszek."),
    ])],
  },

  // ── 18. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch18", label: "18. fejezet", title: "A heveder",
    objective: "Végezz egy hét edzést Jackkel.",
    condition: ANY(D("jackTrainWeeks", 1, "Jack edzéshete")),
    reward: 550,
    scenes: [SC("ch18-girth", "A heveder", "stable", ["jack", "unknown"], [
      L("unknown", "Rosszul csinálod."),
      L("jack", "Tessék?"),
      L("unknown", "Még egy lyukat húzol azon a hevederen, szegény jószág a saját fülén fog levegőt venni."),
      L("jack", "Maga meg kicsoda, hogy csak úgy bejön az istállómba?"),
      L("walt", "A te istállódba? Na, ez azért erős."),
      L("jack", "Walt bácsi?", "surprised"),
      L("walt", "Utoljára még így hívtak."),
      L("jack", "Te meghaltál."),
      L("walt", "Hallottam. Még az újságban is benne volt."),
      C(
        ["Hadd nézzelek már meg közelebbről.", [
          L("jack", "Hadd nézzelek már meg közelebbről."),
          L("walt", "Gyere ide, kölyök. Csak a bal oldalamat óvatosan.", "smile"),
        ]],
        ["Hol voltál eddig?!", [
          L("jack", "Hol voltál eddig?!"),
          L("walt", "Hadd fújjam ki magam. Még mindig úgy érzem, hogy mozog alattam a padló."),
        ]],
      ),
      L("walt", "A motor állt le. Egy lakatlan szigetre sodródtam. Ha azok a halászok nem vesznek észre…"),
      L("jack", "Earl tudja?"),
      L("walt", "Még nem. Előbb látni akartalak a nyeregben."),
      L("walt", "Szép munkát végeztél, kölyök.", "smile"),
    ], "stable")],
  },

  // ── 19. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch19", label: "19. fejezet", title: "A toll",
    objective: "Nyisd meg a tulajdonosi házat.",
    condition: ANY(F("viewedHouse", "Tulajdonosi ház megnyitása")),
    reward: 550,
    scenes: [SC("ch19-pen", "A toll", "ranch", ["jack", "walt"], [
      L("walt", "Beszéltem Bennett-tel. Te vezeted tovább a ranchot. Én majd szólok, ha valamit rosszul csinálsz."),
      L("jack", "Akkor az elsőt mindjárt meg is beszélhetjük. A papírokat még nem írtam alá."),
      L("walt", "Milyen papírokat?"),
      L("jack", "Megvehetnénk a patak túloldalát. Tomék eladják."),
      L("walt", "Beszéltél Tommal?"),
      L("jack", "Caldwell intézi. A Rockridge lenne a fedezet."),
      L("walt", "Akkor te a saját házadra veszel fel hitelt, hogy Tomot kitehessék az övéből?", "serious"),
      L("jack", "Azt mondta, a család is így akarja."),
      L("walt", "Add ide a telefont. A számukat még tudom."),
    ])],
  },

  // ── 20. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch20", label: "20. fejezet", title: "Amit Tom mondott",
    objective: "Zárj egy hetet nyereséggel, vagy gyűjts 500 dollár versenydíjat.",
    condition: ANY(
      D("profitWeeks", 1, "Nyereséges hétzárás"),
      D("prizeMoney", 500, "Versenydíj dollárban"),
    ),
    reward: 600,
    scenes: [SC("ch20-what-tom-said", "Amit Tom mondott", "ranch", ["jack", "caldwell"], [
      L("caldwell", "Walter! Örömmel hallottam, hogy épségben hazatért."),
      L("walt", "Tom Millerrel beszéltem, Victor."),
      L("jack", "Én úgy értettem, hogy Tomék el akarják adni a birtokot."),
      L("caldwell", "Azt mondtam, hogy a birtok hamarosan eladó lesz."),
      L("jack", "A kettő nem ugyanaz."),
      L("caldwell", "Tom három hónapja nem fizet. Ha maga nem veszi meg, akad más érdeklődő."),
      L("walt", "Tom ma reggel bevitte a pénzt. Miért küldte haza?"),
      L("caldwell", "A részletet vitte be. A bank most már az egész összeget kéri."),
      C(
        ["Vigye vissza a szerződést.", [
          L("jack", "Vigye vissza a szerződést."),
          L("caldwell", "Rendben. A fuvarosnak szóljon, hogy a fát ezentúl előre kell kifizetnie."),
        ]],
        ["És ha Tom talál másik bankot?", [
          L("jack", "És ha Tom talál másik bankot?"),
          L("caldwell", "Akkor remélem, gyorsabban dönt, mint maga."),
        ]],
      ),
      L("jack", "Kölcsönt sem kérek, Victor."),
      L("walt", "Jack, a tollad."),
      L("jack", "Hadd vigye."),
    ])],
  },

  // ── 21. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch21", label: "21. fejezet", title: "Earl beszéde",
    objective: "Indíts egy alkalmazottat hivatalos versenyen.",
    condition: ANY(D("employeeStarts", 1, "Alkalmazott versenyindulása")),
    reward: 600,
    scenes: [SC("ch21-earl-speech", "Earl beszéde", "ranch", ["jack", "earl"], [
      L("jack", "Earl, ülj le egy percre. Van itt valaki."),
      L("walt", "Szervusz, Earl."),
      L("earl", "Én beszédet mondtam a búcsúztatódon.", "surprised"),
      L("walt", "Szépet?"),
      L("earl", "Nagyon szépet. Most már bánom."),
      L("jack", "Magatokra hagyjalak?"),
      L("earl", "Ugyan. Küldj ki valakit helyetted a versenyre. Te is hallgasd meg, mi mindent összehordtam erről az emberről."),
    ])],
  },

  // ── 22. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch22", label: "22. fejezet", title: "A bejelentés",
    objective: "A saját lovaid átlagos erőnléte érje el a 80%-ot.",
    condition: ANY(S("avgFitness80", "Lovak átlagos erőnléte legalább 80%")),
    reward: 650,
    scenes: [SC("ch22-report", "A bejelentés", "ranch", ["jack", "sarah"], [
      L("sarah", "Sarah Collins vagyok, állatorvos. Túlterhelésről kaptunk bejelentést. Megnézhetem a lovakat?"),
      C(
        ["Ki tett bejelentést?", [
          L("jack", "Ki tett bejelentést?"),
          L("sarah", "Nem hagyott nevet. Annyit tudok, hogy a versenyeken látta őket."),
        ]],
        ["Mutassam, hol tartjuk a nyergeket?", [
          L("jack", "Mutassam, hol tartjuk a nyergeket?"),
          L("sarah", "Köszönöm, előbb megnézném őket kötőfék nélkül, ahogy maguktól járnak."),
        ]],
        ["És ha valamelyik épp edzésről jön?", [
          L("jack", "És ha valamelyik épp edzésről jön?"),
          L("sarah", "Akkor megvárom, amíg kifújja magát. Van időm."),
        ]],
      ),
      L("jack", "Kávét?"),
      L("sarah", "Ha maga főzi. Walterét már kóstoltam.", "smile"),
    ])],
  },

  // ── 23. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch23", label: "23. fejezet", title: "A hűvös boksz",
    objective: "Legyen legalább első szintű regenerációs istállód.",
    condition: ANY(S("building:regen:1", "Regenerációs istálló szintje legalább 1")),
    reward: 650,
    scenes: [SC("ch23-cool-stall", "A hűvös boksz", "stable", ["jack", "sarah"], [
      L("sarah", "Az ellenőrzést lezártam. Nem találtam okot további intézkedésre."),
      L("jack", "Azért visszajönne máskor is?"),
      L("sarah", "Persze. Mi aggasztja?"),
      L("jack", "Amikor sorra érnek haza a versenyről, a fáradtabbak is fel-alá járnak a zajban."),
      L("sarah", "A hátsó istállórészben délután is hűvös van. Ott nyugodtan pihenhetnének."),
    ])],
  },

  // ── 24. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch24", label: "24. fejezet", title: "Csendes műszak",
    objective: "Ossz be egy lovat és egy alkalmazottat együtt a regenerációs istállóba egy hétre.",
    condition: ANY(D("regenPairWeeks", 1, "Regenerációs hét lóval és alkalmazottal")),
    reward: 700,
    scenes: [SC("ch24-quiet-shift", "Csendes műszak", "stable", ["jack", "sarah"], [
      L("jack", "Mire figyeljen az, aki bent marad velük?"),
      L("sarah", "Például arra, hogy mindegyik iszik-e. A tele vödör néha többet mond, mint egy üres."),
      L("jack", "Ezt felírom."),
      L("sarah", "Azt is írja oda, hogy előbb nézzen bele. Egyszer fél délelőtt kerestük a bajt, mire valaki kihalászott belőle egy gyerekcipőt."),
    ])],
  },

  // ── 25. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch25", label: "25. fejezet", title: "Másik bank",
    objective: "Gyűjts 1 000 dollárt versenydíjakból.",
    condition: ANY(D("prizeMoney", 1000, "Versenydíj dollárban")),
    reward: 700,
    scenes: [SC("ch25-other-bank", "Másik bank", "office", ["jack", "bennett"], [
      L("bennett", "Tom Miller megkért, hogy adjam át a köszönetét. A szomszéd megyében átvállalták a hitelét. A ház és a föld is marad."),
      L("jack", "Akkor mire kellett olyan sürgősen a válaszom?"),
      L("bennett", "Ezt én is megkérdeztem a banktól. Tudja, kinek kínálták fel a földet maga után?"),
      L("jack", "Kinek?"),
      L("bennett", "A Valley Landnek. A címük egy postafiók. Három másik birtok ügyében is oda írtam.", "serious"),
    ])],
  },

  // ── 26. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch26", label: "26. fejezet", title: "Gerald",
    objective: "Indulj két különböző versenyszámban, vagy teljesíts három nevezést.",
    condition: ANY(
      D("distinctDisciplines", 2, "Különböző versenyszám"),
      D("totalStarts", 3, "Hivatalos versenyindulás"),
    ),
    reward: 750,
    scenes: [SC("ch26-gerald", "Gerald", "ranch", ["jack", "walt"], [
      L("jack", "Earl szerint volt valami Gerald is a szigeten."),
      L("walt", "Sirály. Esett az eső, ketten álltunk egy szikla alatt. Onnantól minden reggel jött a haláért."),
      C(
        ["Hiányzik?", [
          L("jack", "Hiányzik?"),
          L("walt", "Főleg evés közben. Megszoktam, hogy valaki nagyon figyel."),
        ]],
        ["És a hajón mivel kínáltak meg?", [
          L("jack", "És a hajón mivel kínáltak meg?"),
          L("walt", "Hallal. Azt hittem, Earl valahogy előre szólt."),
        ]],
      ),
      L("jack", "Kihez repültél egyáltalán?"),
      L("walt", "A parton volt egy árverés. Csak nézelődni mentem volna."),
      L("jack", "Ezt a részt Earlnek is így mesélted?"),
      L("walt", "Ő se hitte el."),
    ])],
  },

  // ── 27. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch27", label: "27. fejezet", title: "A kerítés",
    objective: "Szerezz 20 hírnévpontot versenyeken, vagy érd el a megyei szintet.",
    condition: ANY(
      D("reputation", 20, "Hírnévpont versenyeken"),
      S("repLevel2", "Hírnévszint legalább 2 (megyei versenyek)"),
    ),
    reward: 750,
    scenes: [SC("ch27-fence", "A kerítés", "ranch", ["jack", "evelyn"], [
      L("evelyn", "A nagybátyja jobban van?"),
      L("jack", "Már kifogásolta a harmadik kerítésoszlopot."),
      L("evelyn", "Akkor jobban van. Apám minden tavasszal kiegyenesítette azt az oszlopot."),
      L("jack", "Azt hittem, sose jött át hozzánk."),
      L("evelyn", "Amikor még együtt jártak versenyre, az az oldal is a miénk volt."),
      L("jack", "Evie, te meddig akarsz még magázni?"),
      L("evelyn", "Azt vártam, mikor veszed észre, hogy csak én csinálom.", "smile"),
    ])],
  },

  // ── 28. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch28", label: "28. fejezet", title: "Megyei mezőny",
    objective: "Fejezz be egy megyei vagy rangosabb versenyt.",
    condition: ANY(D("startsTier2", 1, "Megyei vagy rangosabb indulás")),
    reward: 800,
    scenes: [SC("ch28-county-field", "Megyei mezőny", "arena", ["jack", "walt"], [
      L("walt", "A megyei pályán mindig a vasút mellett melegítettünk be."),
      L("jack", "Attól tartasz, hogy megijed a ló?"),
      L("walt", "Whiskey Sunrise szerette a vonatot. Ha meglátta, ment volna utána."),
      C(
        ["Ő volt az, akin Billel összevesztetek?", [
          L("jack", "Ő volt az, akin Billel összevesztetek?"),
          L("walt", "Bill el akarta adni. Én az országosra készültem vele. Mind a ketten már a pénzt költöttük, csak én még meg se nyertem."),
        ]],
        ["Emlékezhetek rá gyerekkoromból?", [
          L("jack", "Emlékezhetek rá gyerekkoromból?"),
          L("walt", "Inkább a vonatokra. Felültél a kerítésre, és számoltad a kocsikat."),
        ]],
      ),
      L("walt", "Egyszer végig kellett néznem, ahogy elmegy egy tehervonat, mert nem voltál hajlandó leszállni."),
    ])],
  },

  // ── 29. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch29", label: "29. fejezet", title: "Az üres hely",
    objective: "Végezz összesen három képességedzést, akár több lóval.",
    condition: ANY(D("abilityTrainHorseWeeks", 3, "Képességedzés lóhétben")),
    reward: 800,
    scenes: [SC("ch29-empty-place", "Az üres hely", "stable", ["jack", "earl"], [
      L("jack", "Hogy lehet eltüntetni egy lovat innen úgy, hogy senki se látja?"),
      L("earl", "Látták. Még segítettek is felvezetni a kocsira."),
      L("jack", "Kicsoda?"),
      L("earl", "Én. A fuvaros hozta Bill aláírt megbízását. Tudtam, hogy jó árat kínáltak a lóért."),
      L("jack", "Mit mondott Walt?"),
      L("earl", "Először azt kérdezte, tettem-e fel szénát az útra. Csak utána kezdett kiabálni."),
    ])],
  },

  // ── 30. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch30", label: "30. fejezet", title: "Kettős nevezés",
    objective: "Egy héten két különböző lovad fejezzen be hivatalos versenyt.",
    condition: ANY(D("twoHorseCompWeeks", 1, "Hét két versenyző lóval")),
    reward: 850,
    scenes: [SC("ch30-double-entry", "Kettős nevezés", "arena", ["jack", "evelyn"], [
      L("evelyn", "Ha két lovat viszel egyszerre, fogadjunk, te is mindig a másodiknak felejtesz el vizet pakolni."),
      L("jack", "Earl még a fuvarosnak is szénát adott Whiskey mellé."),
      L("evelyn", "Milyen fuvarosnak?"),
      L("jack", "Akit apád küldött."),
      L("evelyn", "Apa akkor a nővérénél volt. Mire hazaért, Walter már kiürítette a bokszot. Legalábbis ezt mesélte."),
      L("jack", "Ezt jobb, ha elölről kezdjük."),
    ])],
  },

  // ── 31. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch31", label: "31. fejezet", title: "Fél ló ára",
    objective: "Érj el dobogót megyei vagy magasabb szinten.",
    condition: ANY(D("podiumsTier2", 1, "Megyei vagy rangosabb dobogó")),
    reward: 850,
    scenes: [SC("ch31-half-horse-price", "Fél ló ára", "arena", ["jack", "evelyn"], [
      L("evelyn", "Apa ki akart szállni. Azt kérte, Walt fizesse ki a részét, ha már nem engedi eladni Whiskeyt."),
      L("jack", "És amikor eltűnt a ló?"),
      L("evelyn", "A bankban azt mondták, Walt készpénzben kérte a vételárat. Így a fele se járt volna apának, ha nem tudja bizonyítani, mennyit kapott."),
      C(
        ["Látta apád az elszámolást?", [
          L("jack", "Látta apád az elszámolást?"),
          L("evelyn", "Csak egy másolatot kapott. Megvan még valahol az irodában."),
        ]],
        ["Miért nem kérdezte meg Waltot?", [
          L("jack", "Miért nem kérdezte meg Waltot?"),
          L("evelyn", "Megkérdezte. A fél megye hallotta, annyira ordítottak."),
        ]],
      ),
      L("evelyn", "Előkeresem azt a másolatot. Te kérdezd meg, mit látott a nagybátyád."),
    ])],
  },

  // ── 32. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch32", label: "32. fejezet", title: "Az utolsó szó",
    objective: "Teljesíts két edzéshétnek megfelelő munkát Jackkel, bármelyik körkarámban.",
    condition: ANY(D("jackTrainWeeks", 2, "Jack edzéshete")),
    reward: 900,
    scenes: [SC("ch32-last-word", "Az utolsó szó", "ranch", ["jack", "walt"], [
      L("jack", "Bill azt hitte, te tetted el a pénzt."),
      L("walt", "Tudom. A képembe mondta. Én meg megmutattam neki a fuvarlevelet az aláírásával."),
      L("jack", "Mit szólt hozzá?"),
      L("walt", "Hogy ilyen rondán még bal kézzel se ír. Azt mondtam, addig ne jöjjön vissza, amíg nem látom a pénzem."),
      L("jack", "Visszajött?"),
      L("walt", "Egyszer. Kint voltam a karámban. Intett, hogy menjek oda."),
      L("jack", "És?"),
      L("walt", "Még egy kört kértem a lótól. Aztán még egyet."),
    ])],
  },

  // ── 33. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch33", label: "33. fejezet", title: "A piros fiók",
    objective: "Szerezz két dobogós helyezést tetszőleges versenyeken.",
    condition: ANY(D("podiums", 2, "Dobogós helyezés")),
    reward: 900,
    scenes: [SC("ch33-red-drawer", "A piros fiók", "ranch", ["jack", "mike"], [
      L("mike", "A főnök hajlandó megadni, amit tavaly kértél. A sarokban lévő emelőt is megkapnád."),
      L("jack", "Az ablak mellettit?"),
      L("mike", "Azt. És ha a húgod megint behozza azt a zöld autót, a tiéd a javítás."),
      C(
        ["Mondd meg neki, hogy köszönöm, de maradok.", [
          L("jack", "Mondd meg neki, hogy köszönöm, de maradok."),
          L("mike", "Jó. Akkor a szerszámaidat elküldöm Lucyval."),
        ]],
        ["Mike, elcsomagolnád a szerszámaimat?", [
          L("jack", "Mike, elcsomagolnád a szerszámaimat?"),
          L("mike", "Már be is csomagoltam. Csak meg akartam várni, hogy te mondd ki."),
        ]],
      ),
      L("jack", "A hosszú dugókulcsot megtarthatod."),
      L("mike", "Az jó, mert azt nem találom."),
    ])],
  },

  // ── 34. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch34", label: "34. fejezet", title: "Egy rossz vétel",
    objective: "Legyen 2 000 dollár tartalékod, vagy nyerj 1 500 dollárt versenyeken.",
    condition: ANY(
      S("money2000", "Kassza legalább 2 000 $"),
      D("prizeMoney", 1500, "Versenydíj dollárban"),
    ),
    reward: 950,
    scenes: [SC("ch34-bad-buy", "Egy rossz vétel", "ranch", ["jack", "walt"], [
      L("jack", "Apa üzeni, hogy örül, hogy a Miller-üzletből nem lett semmi."),
      L("walt", "Fogadjunk, hogy a végén még szóba került egy ló."),
      L("jack", "Azt mondta, egyszer kölcsönadta neked a megtakarításukat. Tartozásokat kellett volna rendezned."),
      L("walt", "Azt hittem, megtaláltam a következő Whiskeyt."),
      L("jack", "Jó ló volt?"),
      L("walt", "Gyönyörű."),
      L("jack", "Nem ezt kérdeztem."),
      L("walt", "Tudom."),
    ])],
  },

  // ── 35. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch35", label: "35. fejezet", title: "A vasárnapi órák",
    objective: "Teljesíts négy lovardai lóhetet vagy két hivatalos indulást Jackkel.",
    condition: ANY(
      D("lovardaHorseWeeks", 4, "Lovardai lóhét"),
      D("jackStarts", 2, "Jack hivatalos indulása"),
    ),
    reward: 950,
    scenes: [SC("ch35-sunday-lessons", "A vasárnapi órák", "ranch", ["jack", "earl"], [
      L("jack", "Apa végül visszakapta a pénzét?"),
      L("earl", "Az utolsó centig. A végén Walt már vasárnap este is órákat adott."),
      L("jack", "Akkor miért nem békültek ki?"),
      L("earl", "Mire kifizette, te már az iskolát fejezted be. Walt helyet ígért neked a csapatban."),
      L("jack", "Apa meg beíratott szerelőnek."),
      L("earl", "Henry azt kérdezte tőle, miből fog neked fizetni. Walt azóta is adós a válasszal."),
    ])],
  },

  // ── 36. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch36", label: "36. fejezet", title: "Amit apád látott",
    objective: "Egy héten eddzen egy alkalmazott, miközben Jack versenyez.",
    condition: ANY(D("employeeTrainJackCompWeeks", 1, "Hét alkalmazotti edzéssel és Jack versenyével")),
    reward: 1000,
    scenes: [SC("ch36-what-father-saw", "Amit apád látott", "ranch", ["jack", "walt"], [
      L("jack", "Tényleg felvettél volna iskola után?"),
      L("walt", "Persze. A te kezed alatt az ideges ló is megállt."),
      L("jack", "Akkor miért nem mondtad ezt apának?"),
      L("walt", "Mondtam. Azt is, hogy semmi köze hozzá, mi lesz a fiából."),
      C(
        ["Erre mit mondott?", [
          L("jack", "Erre mit mondott?"),
          L("walt", "Hogy akkor a tandíjadat is intézzem én. Jogos volt."),
        ]],
        ["Azért írhattál volna.", [
          L("jack", "Azért írhattál volna."),
          L("walt", "Írhattam volna. Mire rászántam magam, már azt se tudtam, hol dolgozol."),
        ]],
      ),
      L("jack", "Egyszer eljöhetnél megnézni, hogy megy, amikor másra bízom a karámot."),
      L("walt", "Ott szoktam állni a fák alatt. Onnan jobban látni."),
    ])],
  },

  // ── 37. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch37", label: "37. fejezet", title: "A másolat",
    objective: "Nyisd meg a tulajdonosi házat.",
    condition: ANY(F("viewedHouse", "Tulajdonosi ház megnyitása")),
    reward: 1000,
    scenes: [SC("ch37-copy", "A másolat", "ranch", ["jack", "evelyn"], [
      L("evelyn", "Megtaláltam a banki elszámolást. A hátuljára apa felírta, ki hozta ki neki."),
      L("jack", "Ki volt?"),
      L("evelyn", "A bank egyik pénztárosa. Ruth Bell. Ismered?"),
      L("jack", "Bennett talán tudja, hol keressük."),
      C(
        ["Odaadhatom neki?", [
          L("jack", "Odaadhatom neki?"),
          L("evelyn", "Ezért hoztam. A hátulját is mutasd meg."),
        ]],
        ["Nem bánod, ha ebbe más is belelát?", [
          L("jack", "Nem bánod, ha ebbe más is belelát?"),
          L("evelyn", "Jack, én húsz évig csak az egyik oldalát ismertem. Vidd el."),
        ]],
      ),
    ])],
  },

  // ── 38. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch38", label: "38. fejezet", title: "Két példány",
    objective: "Gyűjts 30 hírnévpontot, vagy rendelkezz állami indulási jogosultsággal.",
    condition: ANY(
      D("reputation", 30, "Hírnévpont"),
      S("repLevel3", "Hírnévszint legalább 3 (állami versenyek)"),
    ),
    reward: 1050,
    scenes: [SC("ch38-two-copies", "Két példány", "office", ["jack", "bennett"], [
      L("bennett", "Ruth Bell emlékszik a kifizetésre. Pontosabban arra, hogy nem volt ilyen kifizetés."),
      L("jack", "Akkor mit vitt el Williamnek?"),
      L("bennett", "Lezárt borítékot. Azt hitte, a bank szokásos havi értesítője."),
      L("jack", "Meg tudja mondani, kitől kapta?"),
      L("bennett", "Azt kérte, előbb hadd beszéljen a saját ügyvédjével. Ezt a tanácsot én is megadtam volna neki."),
    ])],
  },

  // ── 39. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch39", label: "39. fejezet", title: "Az itató",
    objective: "Gyűjts három lóhétnyi szakági edzést.",
    condition: ANY(D("disciplineTrainHorseWeeks", 3, "Szakági edzés lóhétben")),
    reward: 1050,
    scenes: [SC("ch39-water-trough", "Az itató", "ranch", ["jack", "evelyn"], [
      L("evelyn", "Megvan még az a rozsdás itató a kis karám mellett?"),
      L("jack", "Attól függ. Tanúkat keresel?"),
      L("evelyn", "Arra emlékszel, miért löktél bele?"),
      C(
        ["Mert csaltál.", [
          L("jack", "Mert csaltál."),
          L("evelyn", "Azt mondtad, az nyer, aki előbb ér a kapuhoz. Én előbb értem oda."),
        ]],
        ["Valami verseny volt, ugye?", [
          L("jack", "Valami verseny volt, ugye?"),
          L("evelyn", "A kapuig. Te még mindig a kengyelt igazgattad, amikor én már visszafelé jöttem."),
        ]],
      ),
      L("jack", "Abban egyeztünk meg, hogy lóval."),
      L("evelyn", "Ebben máig nem vagyok biztos."),
    ])],
  },

  // ── 40. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch40", label: "40. fejezet", title: "Earl emlékezete",
    objective: "Érj el két megyei vagy rangosabb dobogót.",
    condition: ANY(D("podiumsTier2", 2, "Megyei vagy rangosabb dobogó")),
    reward: 1100,
    scenes: [SC("ch40-earl-memory", "Earl emlékezete", "ranch", ["jack", "earl"], [
      L("jack", "Emlékszel még a fuvaros nevére?"),
      L("earl", "Nem. Azt viszont tudom, hol találod."),
      L("jack", "Hogyhogy?"),
      L("earl", "A megyei pályán ő mérte a nyergeket. Hiányzik a bal kisujja. Annak idején a mérlegre fogta."),
      L("jack", "Legközelebb megkérdezem a bírókat."),
      L("earl", "Inkább majd én. Ha te odamész kisujjakat számolni, még eltiltanak."),
    ])],
  },

  // ── 41. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch41", label: "41. fejezet", title: "A másik végállomás",
    objective: "Fejezz be három hivatalos indulást legalább két különböző lóval.",
    condition: ALL(
      D("totalStarts", 3, "Hivatalos indulás"),
      D("distinctHorsesStarted", 2, "Különböző induló ló"),
    ),
    reward: 1100,
    scenes: [SC("ch41-other-terminus", "A másik végállomás", "ranch", ["jack", "earl"], [
      L("earl", "Megvan az ember. Semmi baja a kisujjának, csak mindig maga alá hajtja. Nekem meg húsz éve meséli ezt a mérleges dolgot."),
      L("jack", "Hová vitte Whiskeyt?"),
      L("earl", "Egy kis árverésre, a hegy túloldalára. A papíron más név szerepelt. Azt hitte, rossz lovat adtam fel."),
      L("jack", "Miért nem hívott fel?"),
      L("earl", "Felhívta azt, aki fizette a fuvart. Azt mondták, vigye csak tovább. Bennett már beszél vele."),
    ])],
  },

  // ── 42. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch42", label: "42. fejezet", title: "Két rajt között",
    objective: "Egy heti záráskor legyen legalább 80% az átlagos erőnlét.",
    condition: ANY(D("fitness80Weeks", 1, "Hétzárás legalább 80% átlagos erőnléttel")),
    reward: 1150,
    scenes: [SC("ch42-between-starts", "Két rajt között", "ranch", ["jack", "sarah"], [
      L("sarah", "Tudja, ki érdeklődött nálam, hogy rendben találtam-e az itteni lovakat?"),
      L("jack", "Mondja, hogy nem megint valami bejelentés."),
      L("sarah", "Evelyn. Azt mondta, maga néha hamarabb észreveszi, ha egy ló fáradt, mint ha saját maga."),
      C(
        ["Erre mit felelt?", [
          L("jack", "Erre mit felelt?"),
          L("sarah", "Hogy a második felével forduljon a háziorvosához."),
        ]],
        ["Ezt most bóknak vegyem?", [
          L("jack", "Ezt most bóknak vegyem?"),
          L("sarah", "Én annak vettem volna.", "smile"),
        ]],
      ),
      L("jack", "Ha legközelebb látja, mondja meg neki, hogy alszom is néha."),
    ])],
  },

  // ── 43. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch43", label: "43. fejezet", title: "Az állami mezőny",
    objective: "Fejezz be egy legalább háromcsillagos versenyt.",
    condition: ANY(D("startsTier3", 1, "Legalább háromcsillagos (állami) indulás")),
    reward: 1150,
    scenes: [SC("ch43-state-field", "Az állami mezőny", "arena", ["jack", "evelyn"], [
      L("evelyn", "Az állami pályán van egy rossz deszka a kijáratnál. Ha rálép egy ló, akkorát csattan, hogy a többi is megugrik."),
      L("jack", "Minden ellenfelednek szólsz?"),
      L("evelyn", "Szóltam a rendezőknek is. Azt mondták, szerelő kell hozzá."),
      L("jack", "Van nálam szerszám."),
      L("evelyn", "Tudom. Ezért szóltam neked."),
    ])],
  },

  // ── 44. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch44", label: "44. fejezet", title: "A hordozható műhely",
    objective: "Szerezz állami vagy magasabb szinten dobogós helyezést.",
    condition: ANY(D("podiumsTier3", 1, "Állami vagy rangosabb dobogó")),
    reward: 1200,
    scenes: [SC("ch44-portable-workshop", "A hordozható műhely", "arena", ["jack", "mike"], [
      L("mike", "Kivágtunk az újságból. A Rockridge neve alatt ott volt a tiéd is."),
      L("jack", "És most hol vagyok?"),
      L("mike", "Az öltöző falán. A tavalyi naptár helyén."),
      C(
        ["Az volt a kedvenced.", [
          L("jack", "Az volt a kedvenced."),
          L("mike", "A többiek leszavaztak."),
        ]],
        ["Azért a dátumot néha írjátok át.", [
          L("jack", "Azért a dátumot néha írjátok át."),
          L("mike", "Majd Lucy bejön és megcsinálja. Egyébként apád két példányt vett."),
        ]],
      ),
      L("jack", "Kettőt?"),
      L("mike", "Az egyiket nekünk hozta."),
    ])],
  },

  // ── 45. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch45", label: "45. fejezet", title: "A célegyenes",
    objective: "Nyerj egy legalább háromcsillagos hivatalos versenyt bármelyik lóval és lovassal.",
    condition: ANY(D("winsTier3", 1, "Legalább háromcsillagos (állami) győzelem")),
    reward: 1200,
    scenes: [SC("ch45-home-stretch", "A célegyenes", "arena", ["jack", "walt"], [
      L("walt", "Ha egyszer az államin elsőnek mondják be a Rockridge nevét, figyeld meg Earlt."),
      L("jack", "Mit csinál?"),
      L("walt", "Leveszi a kalapját. Még akkor is, ha otthon hallgatja a rádiót."),
      C(
        ["Te honnan tudod?", [
          L("jack", "Te honnan tudod?"),
          L("walt", "Egyszer végigültem nála egy egész közvetítést. Az utolsó számban indultunk."),
        ]],
        ["És te mit szoktál csinálni?", [
          L("jack", "És te mit szoktál csinálni?"),
          L("walt", "Én csak azért veszem le, mert ő is."),
        ]],
      ),
    ])],
  },

  // ── 46. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch46", label: "46. fejezet", title: "A kalap",
    objective: "Teljesíts egy edzéshetet bármelyik lóval.",
    condition: ANY(D("trainingWeeks", 1, "Edzéshét")),
    reward: 1250,
    scenes: [SC("ch46-hat", "A kalap", "ranch", ["jack", "earl"], [
      L("jack", "Earl, hallottad, hogy a Rockridge nyert?"),
      L("earl", "Hogy hallottam-e? Walt úgy megszorította a karomat, hogy még most is látszik."),
      L("jack", "Ő mesélt a kalapodról."),
      L("earl", "Arról is mesélt, hogy ő kezdte? Bill egyszer vett neki egy számmal kisebbet. Az izgalomtól mindig megfájdult benne a feje."),
      L("jack", "Ma bent lesztek az edzésen?"),
      L("earl", "Az öreg már kint van. Hoztam neki egy széket, de eddig csak a kalapját tette rá."),
    ])],
  },

  // ── 47. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch47", label: "47. fejezet", title: "A postafiók",
    objective: "Nyisd meg a tulajdonosi házat.",
    condition: ANY(F("viewedHouse", "Tulajdonosi ház megnyitása")),
    reward: 1250,
    scenes: [SC("ch47-po-box", "A postafiók", "office", ["jack", "bennett"], [
      L("bennett", "Ruth Bell vallomást tett. Caldwell adta át neki a borítékot. Ő rendelte meg a fuvart is, a Valley Land nevében."),
      L("jack", "Az a cég, amelyik Tomékra várt?"),
      L("bennett", "Igen. Caldwell a tulajdonosa. A bank most sorra átnézi, kiknek a földje került hozzá."),
      L("jack", "És Bill aláírása?"),
      L("bennett", "A fuvaros megőrizte a másodpéldányt. Ruth látta, ahogy Caldwell rámásolja egy korábbi megbízásról.", "serious"),
      C(
        ["Miért éppen Whiskey?", [
          L("jack", "Miért éppen Whiskey?"),
          L("bennett", "Ruth szerint arra számított, hogy a két társ külön már könnyebben eladja a földjét."),
        ]],
        ["A bank is tudott erről?", [
          L("jack", "A bank is tudott erről?"),
          L("bennett", "A központ most tőlem kérdezi, mit tudok még a saját fiókjukról."),
        ]],
      ),
      L("bennett", "A bank felfüggesztette Caldwellt. Ha felkeresi, semmit se írjon alá.", "serious"),
    ])],
  },

  // ── 48. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch48", label: "48. fejezet", title: "Pár száz dollár",
    objective: "Fejezz be egy hetet legalább egy pihenő lóval.",
    condition: ANY(D("restingWeeks", 1, "Hét legalább egy pihenő lóval")),
    reward: 1300,
    scenes: [SC("ch48-few-hundred", "Pár száz dollár", "ranch", ["jack", "caldwell"], [
      L("caldwell", "Eljöttem a lószállító kulcsáért, Mercer úr."),
      L("jack", "A kulcsot megkapja. Mi lett a lóval?"),
      L("caldwell", "Melyikkel?"),
      L("jack", "Whiskey Sunrise-zal."),
      L("caldwell", "Ó, igen. A nagybátyja nagy büszkesége."),
      L("jack", "Hová vitték az árverés után?"),
      L("caldwell", "Valami családhoz. Már nem emlékszem a nevükre."),
      L("jack", "Eladták?"),
      L("caldwell", "Pár száz dollárért, ha jól emlékszem. Az apuka születésnapi ajándékot keresett a gyerekeinek."),
      L("jack", "Pár száz dollárért?", "serious"),
      L("caldwell", "Gondoljon csak bele, Mercer úr. Az a csodálatos versenyló, amelyért annak idején egy kisebb vagyont ajánlottak, végül néhány elkényeztetett kölyök játékszere lett."),
    ])],
  },

  // ── 49. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch49", label: "49. fejezet", title: "A gyerekek",
    objective: "Teljesíts két lovardai lóhetet vagy két edzést.",
    condition: ANY(
      D("lovardaHorseWeeks", 2, "Lovardai lóhét"),
      D("trainHorseWeeks", 2, "Edzés lóhétben"),
    ),
    reward: 1300,
    scenes: [SC("ch49-children", "A gyerekek", "ranch", ["jack", "walt"], [
      L("jack", "Bill nem adta el Whiskeyt. Caldwell hamisította a megbízást. Bennettnek megvan a tanúja is."),
      L("walt", "Bill azt mondta, nézzem meg jobban az aláírást."),
      L("jack", "Caldwell azt is elmondta, hová került Whiskey."),
      L("walt", "Hová?"),
      L("jack", "Egy család vette meg. A gyerekeknek. Pár száz dollárért."),
      L("walt", "…"),
      L("jack", "Sajnálom, Walt bácsi."),
      L("walt", "Mit?"),
      L("jack", "Hát… hogy így végezte."),
      L("walt", "Whiskey szerette a gyerekeket. Te is felmásztál rá egyszer, amikor még olyan kicsi voltál, hogy a lábad se ért át rajta."),
      L("jack", "Erre nem is emlékszem."),
      L("walt", "Én igen."),
      L("walt", "Remélem, elkényeztették.", "smile"),
    ])],
  },

  // ── 50. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch50", label: "50. fejezet", title: "A régi nyereg",
    objective: "Fejezz be egy heti edzést Jackkel.",
    condition: ANY(D("jackTrainWeeks", 1, "Jack edzéshete")),
    reward: 1350,
    scenes: [SC("ch50-old-saddle", "A régi nyereg", "stable", ["jack", "walt"], [
      L("jack", "Evelyn, elmondtam Waltnak, mit talált Bennett. Azt kérte, maradjak itt."),
      L("evelyn", "Jó. Én meg elhoztam apa nyergét. Hátha lehet még használni."),
      L("walt", "Baloldalt van rajta egy jókora karcolás."),
      L("evelyn", "Azt mondta, leesett vele egy kerítésről."),
      L("walt", "Én karcoltam meg. Kölcsönvettem, és amikor meglátta, azt mondtam, már úgy volt."),
      L("evelyn", "Tudta."),
      L("walt", "Tessék?", "surprised"),
      L("evelyn", "Nekem is elmesélte. Csak azt mondta, ne szóljak magának."),
      L("walt", "Az a vén csibész."),
      L("walt", "Sok mindenért kellene bocsánatot kérnem tőle, Evelyn."),
      L("evelyn", "Tudom."),
      L("walt", "Bárcsak még egyszer beszélhetnék vele."),
      L("evelyn", "Velem beszélhet."),
    ])],
  },

  // ── 51. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch51", label: "51. fejezet", title: "Vasárnapi ebéd",
    objective: "Zárj egy hetet úgy, hogy egy alkalmazottad edz, Jack pedig nincs beosztva.",
    condition: ANY(D("employeeTrainJackIdleWeeks", 1, "Hét alkalmazotti edzéssel, Jack beosztás nélkül")),
    reward: 1350,
    scenes: [SC("ch51-sunday-lunch", "Vasárnapi ebéd", "ranch", ["jack", "walt"], [
      L("walt", "Beszéltem apáddal. Vasárnap átjönnek anyáddal. Lucy is, ha nem dolgozik."),
      L("jack", "Te hívtad fel?"),
      L("walt", "Igen."),
      C(
        ["Mit mondtál neki?", [
          L("jack", "Mit mondtál neki?"),
          L("walt", "Hogy igaza volt. Én se engedtem volna a fiamat egy olyan emberhez dolgozni, aki a saját öccsének is alig tud fizetni."),
        ]],
        ["Hogy fogadta?", [
          L("jack", "Hogy fogadta?"),
          L("walt", "Amikor azt mondtam, igaza volt, először azt hitte, Earl szórakozik a telefonnal."),
        ]],
      ),
      L("walt", "Egyébként büszke vagyok rád, Jack. Ezt neki már mondtam, neked még nem.", "smile"),
      L("walt", "Akad, aki helyettesítsen? Henryvel ketten nem fogjuk megenni, amit anyád hoz."),
    ])],
  },

  // ── 52. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch52", label: "52. fejezet", title: "Rockridge",
    objective: "Fejezz be egy hivatalos versenyt a Rockridge színeiben, bármilyen helyezéssel.",
    condition: ANY(D("totalStarts", 1, "Hivatalos verseny befejezése")),
    reward: 1400,
    scenes: [SC("ch52-rockridge", "Rockridge", "office", ["jack", "bennett"], [
      L("bennett", "Ma reggel letartóztatták Caldwellt. A bank átadta a hatóságoknak a többi földügy iratait is."),
      L("jack", "Most mi lesz?"),
      L("bennett", "Valószínűleg drágább ügyvédet fogad, mint amilyen én vagyok."),
      L("jack", "Ez lehetséges?"),
      L("bennett", "Mercer úr, kezd egyre jobban hasonlítani a nagybátyjára.", "smile"),
      L("bennett", "Még valami. Walter véglegesítette az átadást. Most már a saját nevében írhatja alá a közös gazdaság szerződését."),
      L("jack", "Milyen közös gazdaságét?"),
      L("bennett", "Ó. Ezek szerint előbb kellett volna hagynom, hogy Miss Blackwood beszéljen magával."),
    ])],
  },

  // ── 53. fejezet ───────────────────────────────────────────────────────────
  {
    id: "ch53", label: "53. fejezet", title: "Közös nevezés",
    objective: "Zárj egy hetet legalább egy ló edzésével.",
    condition: ANY(D("trainingWeeks", 1, "Edzéshét")),
    reward: 1400,
    scenes: [SC("ch53-joint-entry", "Közös nevezés", "ranch", ["jack", "evelyn"], [
      L("evelyn", "Bennett elszólta magát, ugye?"),
      L("jack", "Csak a közös gazdaságig jutott."),
      L("evelyn", "A két birtokot újra egyben vezetnénk. Te viszed tovább a Rockridge istállóját, én a miénket. A közös ügyekben együtt döntünk. Mit szólsz?"),
      C(
        ["Akkor mostantól csapattársak vagyunk?", [
          L("jack", "Akkor mostantól csapattársak vagyunk?"),
          L("evelyn", "Üzlettársak. A különbséget majd észreveszed a pályán."),
        ]],
        ["Az itatót ki kapja?", [
          L("jack", "Az itatót ki kapja?"),
          L("evelyn", "Közös marad. De ha még egyszer belelöksz, viszlek magammal."),
        ]],
      ),
      L("jack", "Benne vagyok. És lenne még valami, amit már a megyei óta kérdezni akarok."),
      L("evelyn", "Hogy miért várlak meg mindig edzés után?"),
      L("jack", "Azt hittem, Earllel jársz haza."),
      L("evelyn", "Jack, Earl a másik irányban lakik."),
      L("jack", "Akkor ha most megcsókollak, nem ér meglepetés?"),
      L("evelyn", "Az lepne meg, ha megint elengednél egyedül.", "smile"),
    ])],
  },

  // ── Epilógus ──────────────────────────────────────────────────────────────
  {
    id: "epilogue", label: "Epilógus", title: "Megérdemelt pihenés",
    objective: "A történet véget ért. A gazdaságot és a versenyzést szabadon folytathatod.",
    condition: ANY({ kind: "always", label: "A történet lezárása" }),
    reward: 0,
    scenes: [SC("epilogue-rest", "Megérdemelt pihenés", "ranch", ["jack", "walt"], [
      L("jack", "Tessék, két kávé. Evelyn azt üzeni, hogy ha még egy széket kihozunk, ő is ideköltözik a verandára."),
      L("earl", "A barátnődnek bármikor átadom a helyem."),
      L("jack", "Maradj csak, Earl. Én ideülök a lépcsőre."),
      L("earl", "Egész pofás lett ez a hely."),
      L("walt", "Egész pofás."),
      L("earl", "A kölyök azért tud valamit."),
      L("walt", "Tőlem tanulta."),
      L("earl", "Persze. Főleg azt, hogyan kell pénzt keresni."),
      L("walt", "Szerinted Bill mit szólna hozzá?"),
      L("earl", "Először biztosan találna valamit, amibe beleköthet."),
      L("walt", "Az biztos."),
      L("earl", "Aztán leülne ide közénk."),
      L("walt", "Igen. Azt hiszem, leülne."),
      L("earl", "Na és most mihez kezdesz?"),
      L("walt", "Gondoltam, élvezem egy kicsit az életet."),
      L("earl", "Horgászat?"),
      L("walt", "Csak ha te horgászol. Én viszem a kávét.", "smile"),
    ])],
  },
];

export const STORY_SCENE_INDEX: Record<string, { chapter: StoryChapter; scene: StoryScene }> =
  Object.fromEntries(
    STORY_CHAPTERS.flatMap((chapter) =>
      chapter.scenes.map((scene) => [scene.id, { chapter, scene }])),
  );

export function chapterById(id: string): StoryChapter | undefined {
  return STORY_CHAPTERS.find((c) => c.id === id);
}

export function sceneById(sceneId: string): { chapter: StoryChapter; scene: StoryScene } | undefined {
  for (const chapter of STORY_CHAPTERS) {
    const scene = chapter.scenes.find((s) => s.id === sceneId);
    if (scene) return { chapter, scene };
  }
  return undefined;
}

/** A főküldetések teljes szövege szerkeszthető szöveges fájlként. */
export const storySceneCount = STORY_CHAPTERS.reduce((n, c) => n + c.scenes.length, 0);
export const storyChoiceCount = STORY_CHAPTERS.reduce(
  (n, c) => n + c.scenes.reduce(
    (m, scene) => m + scene.nodes.filter((node) => "choice" in node).length, 0),
  0,
);

export function storyTextExport(): string {
  const lines: string[] = [
    "ROCKRIDGE RANCH — FŐKÜLDETÉSEK ÉS PÁRBESZÉDEK",
    "==============================================",
    "A prológus Q00. A fejezetszám a küldetés száma. A jelenet megelőzi a feladatot.",
    "A címek szerkesztői címek. A válasz felirata Jack választott sorával azonos, csak egyszer hangozzon el.",
    "",
  ];
  for (const chapter of STORY_CHAPTERS) {
    lines.push("=".repeat(70));
    lines.push(`${chapter.label} — ${chapter.title}`);
    lines.push("=".repeat(70));
    lines.push(`Küldetés: ${chapter.objective}`);
    lines.push(`Jutalom: ${chapter.reward > 0 ? `${chapter.reward} $` : "—"}`);
    lines.push("");
    for (const scene of chapter.scenes) {
      lines.push("-".repeat(70));
      lines.push(`Jelenet: ${scene.title}`);
      const speakers = [...new Set(scene.nodes.flatMap((n) =>
        "choice" in n ? n.choice.flatMap((o) => o.lines.map((l) => l.who)) : [n.who]))];
      const ordered = [scene.speakers[0], ...speakers.filter((s) => s !== scene.speakers[0])];
      lines.push(`Szereplők: ${ordered.map((s) => STORY_CHARACTERS[s].name).join(", ")}`);
      lines.push("");
      for (const node of scene.nodes) {
        if ("choice" in node) {
          lines.push("Válaszlehetőségek:");
          node.choice.forEach((option, i) => {
            lines.push(`  ${i + 1}. ${option.label}`);
            for (const line of option.lines) {
              lines.push(`     ${STORY_CHARACTERS[line.who].name}: ${line.text}`);
            }
          });
          lines.push("");
        } else {
          lines.push(`${STORY_CHARACTERS[node.who].name}: ${node.text}`);
        }
      }
      lines.push("");
    }
  }
  return lines.join("\n");
}
