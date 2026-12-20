import { describe, expect, test } from "bun:test";
import {
  ABILITY_KEYS, BUILDINGS, CONFIG, DEFAULT_PROTAGONIST, DISCIPLINES, EVENT_DISCIPLINES,
  FEMALE_STAFF_NAMES, INHERITANCE, MALE_STAFF_NAMES, OFFICIAL_DISCIPLINES,
  PRESTIGE_LEVELS, SECONDARY_ABILITIES, TALENT_BUDGETS, TRAINABLE_DISCIPLINES,
  abilityTrainingDiscoveryWeights, acceptSaleOffer, applyPotentialDiscovery,
  applyRandomEvent, arrivedOffers, assignHorse, assignStaff, bestKnowledge,
  breedFoal, breedingStatus, buildingSlots, clearEntrySlot, clearHorseTask,
  clearStaffTask, competitionOutlook, competitionScore, competitionUnlocked,
  competitionWinRequirementMet, disciplineDiscoveryWeights, disciplineTierWinCount,
  highestUnlockedCompetitionTier, effectiveDisciplineXp, employeeCount,
  ensureWeeklyCompetitionOffer, eventHorseOutlook, genderForName,
  estimateAbility, evaluateAutoRest, fireStaff, fitnessOf, freeStablePlaces,
  generateHorse, generateRandomEvent, generateStaff, hireCandidate,
  horseSlotActive, instantSellHorse, instantSellPrice, isAutoResting,
  listHorseForSale, listingOfHorse, lovardaIncomeFor, makeCompetition,
  marketValue, maxCompetitionTierForReputation, migrateSave, newGame,
  normalizeWeeklyCards, placeEntryHorse, placeEntryStaff, postJobAd,
  potentialDiscoveryMultiplier, prestigeLabel, regenerationDiscoveryWeights,
  rejectCandidate, rejectSaleOffer, reputationGainForPlace, reservedFoalPlaces,
  advanceStory, completeStoryScene, currentStoryChapter, markStoryFlag, storyProgressLabel,
  resolveWeek, salaryForStaff, selectRivalEntries, setAutoRestSettings, skillPointCost,
  staffSalary, storyCompetitionTierCap, storyLockMessage, upgradeCost,
  validateHorseAssignment, weeklyCompetitionTiers, weeklyCosts, weeklyForecast,
  withdrawSaleListing, xpForLevel,
  type GameState,
} from "../client/src/game";
import { STORY_CHAPTERS, storyChoiceCount, storySceneCount, storyTextExport } from "../client/src/story";
import { rulesTextExport } from "../client/src/rules";

// A mechanikatesztek feloldott történettel indulnak (szabad játék), hogy a
// történeti zárolások ne akadályozzák őket; a történettesztek newGame()-et
// használnak. A heti versenyeket ilyenkor újra generáljuk, mert új játékban
// az 5. fejezetig nincs hivatalos verseny.
const fresh = (): GameState => {
  const s = newGame();
  s.story.finished = true;
  s.story.chapterIndex = STORY_CHAPTERS.length;
  s.story.pendingScenes = [];
  s.story.startedChapterId = null;
  s.story.objectiveBaselineChapterId = null;
  const regular = DISCIPLINES.filter((d) => d.category === "regular");
  s.competitions = weeklyCompetitionTiers(s.reputation)
    .map((tier, i) => makeCompetition(regular[i % regular.length]!.key, tier, s.reputation));
  return s;
};
const player = (s: GameState) => s.staff.find((x) => x.isPlayer)!;
const addHorse = (s: GameState, name: string, sex: "kanca" | "mén" | "herélt" = "mén") => {
  const h = generateHorse(name);
  h.sex = sex;
  s.horses.push(h);
  return h;
};
const addStaff = (s: GameState, name: string) => {
  const p = generateStaff(name);
  s.staff.push(p);
  return p;
};

describe("konfiguráció és súlyok", () => {
  test("minden hivatalos szakág súlyvektorainak összege 100", () => {
    for (const d of DISCIPLINES.filter((x) => x.category !== "event")) {
      expect(d.horseWeights.reduce((a, b) => a + b, 0)).toBe(100);
      expect(d.riderWeights.reduce((a, b) => a + b, 0)).toBe(100);
      expect(d.horseWeights).toHaveLength(7);
      expect(d.riderWeights).toHaveLength(5);
      expect(Math.abs(d.mix.reduce((a, b) => a + b, 0) - 1)).toBeLessThan(0.001);
    }
    expect(DISCIPLINES.filter((d) => d.category === "regular")).toHaveLength(6);
    expect(DISCIPLINES.filter((d) => d.category === "periodic")).toHaveLength(13);
    expect(DISCIPLINES.filter((d) => d.category === "event")).toHaveLength(11);
  });
  test("öröklési valószínűségek összege 1, tehetségkeretek valószínűsége 1", () => {
    for (const probs of Object.values(INHERITANCE)) {
      expect(Math.abs(probs.reduce((a, b) => a + b, 0) - 1)).toBeLessThan(0.0001);
    }
    expect(Math.abs(TALENT_BUDGETS.reduce((s, b) => s + b.chance, 0) - 1)).toBeLessThan(0.0001);
  });
  test("idősebességek: szünet, 5 mp, 2,5 mp, 1,25 mp hét", () => {
    expect(CONFIG.speedSecondsPerWeek).toEqual([0, 5, 2.5, 1.25]);
  });
  test("fejlődési szorzók a specifikáció szerint", () => {
    expect(CONFIG.growth.abilityTraining).toEqual({ base: 1, discipline: 0 });
    expect(CONFIG.growth.disciplineTraining).toEqual({ base: 0.05, discipline: 1 });
    expect(CONFIG.growth.competition).toEqual({ base: 0.05, discipline: 1 });
    expect(CONFIG.growth.lovarda).toEqual({ base: 0, discipline: 0 });
    expect(CONFIG.growth.rest).toEqual({ base: 0, discipline: 0 });
    expect(CONFIG.autoRest).toEqual({ enabled: true, restThreshold: 25, resumeThreshold: 90 });
  });
  test("képességpont: minden szint 1 pont, maximumra nem költhető; XP-küszöb nő", () => {
    for (let v = 1; v < 10; v++) expect(skillPointCost(v)).toBe(1);
    expect(skillPointCost(10)).toBe(Number.POSITIVE_INFINITY);
    expect(xpForLevel(2)).toBeGreaterThan(xpForLevel(1));
    expect(xpForLevel(5)).toBeGreaterThan(xpForLevel(4));
    const base = { riding: 3, reflex: 3, precision: 3, balance: 3, tactics: 3, teaching: 3, handling: 3, knowledge: 3 };
    const lowGain = staffSalary({ ...base, riding: 4 }) - staffSalary(base);
    const highGain = staffSalary({ ...base, riding: 10 }) - staffSalary({ ...base, riding: 9 });
    expect(highGain).toBeGreaterThan(lowGain * 3);
  });
  test("becslési sávok a specifikáció szerint", () => {
    expect(estimateAbility(33, 2)).toEqual({ kind: "category", label: "Gyenge", tier: 0 });
    expect(estimateAbility(34, 2)).toEqual({ kind: "category", label: "Közepes", tier: 1 });
    expect(estimateAbility(67, 2)).toEqual({ kind: "category", label: "Kiváló", tier: 2 });
    // Csillagos rendszerben öt állapot van: a legkisebb érték egy csillag.
    expect(estimateAbility(1, 5)).toEqual({ kind: "stars", stars: 1 });
    expect(estimateAbility(20, 5)).toEqual({ kind: "stars", stars: 1 });
    expect(estimateAbility(21, 5)).toEqual({ kind: "stars", stars: 2 });
    expect(estimateAbility(40, 5)).toEqual({ kind: "stars", stars: 2 });
    expect(estimateAbility(41, 5)).toEqual({ kind: "stars", stars: 3 });
    expect(estimateAbility(60, 5)).toEqual({ kind: "stars", stars: 3 });
    expect(estimateAbility(61, 5)).toEqual({ kind: "stars", stars: 4 });
    expect(estimateAbility(80, 5)).toEqual({ kind: "stars", stars: 4 });
    expect(estimateAbility(81, 5)).toEqual({ kind: "stars", stars: 5 });
    expect(estimateAbility(10, 9)).toEqual({ kind: "scale", value: 1 });
    expect(estimateAbility(91, 9)).toEqual({ kind: "scale", value: 10 });
  });
  test("erőnlét pontosan 100 − fáradtság", () => {
    const h = generateHorse("Próba");
    for (const fitness of [0, 25, 50, 77, 100]) {
      h.fatigue = 100 - fitness;
      expect(fitnessOf(h)).toBe(fitness);
    }
  });
});

describe("kezdő farm és épületek", () => {
  test("új játék: csak tulajdonosi ház, főistálló és nagy körkarám áll", () => {
    const s = newGame();
    expect(s.version).toBe(12);
    expect(s.horses).toHaveLength(1);
    expect(s.horses[0]!.name).toBe("Rusty");
    expect(s.staff).toHaveLength(1);
    // Előre definiált főszereplő, karakteralkotás nélkül.
    expect(player(s).id).toBe(DEFAULT_PROTAGONIST.id);
    expect(player(s).name).toBe(DEFAULT_PROTAGONIST.name);
    expect(player(s).portrait).toBe(DEFAULT_PROTAGONIST.portrait);
    expect(player(s).skills).toEqual(DEFAULT_PROTAGONIST.skills);
    expect(s.player?.protagonistId).toBe(DEFAULT_PROTAGONIST.id);
    expect(s.campaignId).toBe(DEFAULT_PROTAGONIST.campaignId);
    expect(s.autoRest).toEqual({ enabled: true, restThreshold: 25, resumeThreshold: 90 });
    expect(s.restingHorseIds).toEqual([]);
    expect(employeeCount(s)).toBe(0);
    expect(weeklyCosts(s).salaries).toBe(0);
    expect(s.buildings).toEqual({
      stable: 1, bunkhouse: 0, bigpen: 1, smallpen1: 0, smallpen2: 0,
      regen: 0, breeding: 0, lovarda: 0, house: 1,
    });
    expect(s.pens.bigpen.mode).toBe("discipline"); // alapértelmezett szakági gyakorlás
    // Hivatalos verseny csak az 5. fejezettől érhető el.
    expect(s.competitions).toHaveLength(0);
    expect(s.rivals).toHaveLength(8);
  });
  test("meg nem épített épület nem használható", () => {
    const s = fresh();
    for (const b of ["smallpen1", "smallpen2", "regen", "breeding", "lovarda"] as const) {
      expect(buildingSlots(s, b).built).toBe(false);
      expect(assignHorse(s, b, 0, s.horses[0]!.id)).not.toBeNull();
      expect(assignStaff(s, b, 0, player(s).id)).not.toBeNull();
    }
    expect(s.horseTasks).toHaveLength(0);
    expect(s.staffTasks).toHaveLength(0);
  });
  test("kapacitások szintenként: nagy karám 5/10, kis karám és lovarda 3/6", () => {
    const s = fresh();
    for (let lvl = 1; lvl <= 5; lvl++) {
      s.buildings.bigpen = lvl;
      const slots = buildingSlots(s, "bigpen");
      expect(slots.staffSlots).toBe(lvl);
      expect(slots.horseSlots).toBe(lvl * 2);
    }
    for (const b of ["smallpen1", "smallpen2", "lovarda"] as const) {
      for (let lvl = 1; lvl <= 3; lvl++) {
        s.buildings[b] = lvl;
        const slots = buildingSlots(s, b);
        expect(slots.staffSlots).toBe(lvl);
        expect(slots.horseSlots).toBe(lvl * 2);
      }
    }
  });
  test("minden épület fejleszthető a központi állapotból (tulajdonosi ház)", () => {
    const s = fresh();
    s.money = 1_000_000;
    for (const key of ["stable", "bunkhouse", "bigpen", "smallpen1", "smallpen2", "lovarda", "regen", "breeding", "house"] as const) {
      const before = s.buildings[key];
      const cost = upgradeCost(s, key);
      expect(cost).toBeGreaterThan(0);
      s.money -= cost;
      s.buildings[key] += 1;
      expect(s.buildings[key]).toBe(before + 1);
    }
  });
});

describe("csoportos beosztás körkarámban és lovardában", () => {
  test("ember pontosan két lóhelyet aktivál; ember nélkül inaktív", () => {
    const s = fresh();
    s.buildings.bigpen = 2;
    const h2 = addHorse(s, "Második");
    const h3 = addHorse(s, "Harmadik");
    // Ember nélkül egyik lóhely sem használható.
    expect(horseSlotActive(s, "bigpen", 0)).toBe(false);
    expect(assignHorse(s, "bigpen", 0, s.horses[0]!.id)).not.toBeNull();
    expect(s.horseTasks).toHaveLength(0);
    // A játékos beosztása két helyet aktivál, a másik csoport inaktív marad.
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(horseSlotActive(s, "bigpen", 0)).toBe(true);
    expect(horseSlotActive(s, "bigpen", 1)).toBe(true);
    expect(horseSlotActive(s, "bigpen", 2)).toBe(false);
    expect(assignHorse(s, "bigpen", 0, s.horses[0]!.id)).toBeNull();
    expect(assignHorse(s, "bigpen", 1, h2.id)).toBeNull();
    expect(assignHorse(s, "bigpen", 2, h3.id)).not.toBeNull(); // harmadik ló nem fér a csoportba
    // Ember eltávolítása felszabadítja a két lovát.
    clearStaffTask(s, player(s).id);
    expect(s.horseTasks).toHaveLength(0);
    expect(horseSlotActive(s, "bigpen", 0)).toBe(false);
  });
  test("ugyanez lovardában; másik csoport változatlan marad", () => {
    const s = fresh();
    s.buildings.lovarda = 2;
    const ella = addStaff(s, "Ella Hart");
    const h2 = addHorse(s, "Második");
    const h3 = addHorse(s, "Harmadik");
    const h4 = addHorse(s, "Negyedik");
    expect(assignHorse(s, "lovarda", 0, s.horses[0]!.id)).not.toBeNull();
    expect(assignStaff(s, "lovarda", 0, player(s).id)).toBeNull();
    expect(assignStaff(s, "lovarda", 1, ella.id)).toBeNull();
    expect(assignHorse(s, "lovarda", 0, s.horses[0]!.id)).toBeNull();
    expect(assignHorse(s, "lovarda", 1, h2.id)).toBeNull();
    expect(assignHorse(s, "lovarda", 2, h3.id)).toBeNull();
    expect(assignHorse(s, "lovarda", 3, h4.id)).toBeNull();
    clearStaffTask(s, player(s).id);
    const remaining = s.horseTasks.map((t) => t.subjectId).sort();
    expect(remaining).toEqual([h3.id, h4.id].sort());
  });
  test("körkarámok független edzésprogramot használnak", () => {
    const s = fresh();
    s.buildings.smallpen1 = 1;
    s.pens.bigpen.mode = "discipline";
    s.pens.bigpen.discipline = "galopp";
    s.pens.smallpen1.mode = "ability";
    s.pens.smallpen1.ability = "speed";
    const restored = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(restored.pens.bigpen.mode).toBe("discipline");
    expect(restored.pens.bigpen.discipline).toBe("galopp");
    expect(restored.pens.smallpen1.mode).toBe("ability");
    expect(restored.pens.smallpen1.ability).toBe("speed");
  });
  test("lovarda bevételt termel, kis fáradtsággal és XP-vel", () => {
    const s = fresh();
    s.buildings.lovarda = 1;
    const horse = s.horses[0]!;
    horse.fatigue = 0;
    expect(assignStaff(s, "lovarda", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "lovarda", 0, horse.id)).toBeNull();
    const expected = lovardaIncomeFor(horse, player(s));
    expect(expected).toBeGreaterThan(0);
    const money0 = s.money;
    const { state, report } = resolveWeek(s);
    expect(state.horses[0]!.fatigue).toBe(CONFIG.lovardaFatigue);
    expect(report.income).toBeGreaterThanOrEqual(expected);
    expect(state.money).toBeGreaterThan(money0 - weeklyCosts(s).upkeep - 1);
    expect(player(state).xp + player(state).skillPoints * 1000).toBeGreaterThan(0);
  });
});

describe("heti kizárólagosság", () => {
  test("ló és ember maximum egy normál feladatot kaphat; áthelyezés megszünteti a régit", () => {
    const s = fresh();
    s.buildings.regen = 1;
    const horse = s.horses[0]!;
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, horse.id)).toBeNull();
    // Edzés → regeneráció: az edzés megszűnik.
    expect(assignHorse(s, "regen", 0, horse.id)).toBeNull();
    expect(s.horseTasks.filter((t) => t.subjectId === horse.id)).toHaveLength(1);
    expect(s.horseTasks[0]!.building).toBe("regen");
    // Ember áthelyezése is megszünteti a korábbit.
    expect(assignStaff(s, "regen", 0, player(s).id)).toBeNull();
    expect(s.staffTasks.filter((t) => t.subjectId === player(s).id)).toHaveLength(1);
    expect(s.staffTasks[0]!.building).toBe("regen");
  });
  test("nevezés teljes heti beosztás: megszünteti az épületi feladatot és fordítva", () => {
    const s = fresh();
    s.buildings.regen = 1;
    const horse = s.horses[0]!;
    const comp = s.competitions[0]!;
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, horse.id)).toBeNull();
    expect(placeEntryHorse(s, comp.id, 0, horse.id)).toBeNull();
    expect(s.horseTasks.some((t) => t.subjectId === horse.id)).toBe(false);
    expect(placeEntryStaff(s, comp.id, 0, player(s).id)).toBeNull();
    expect(s.staffTasks.some((t) => t.subjectId === player(s).id)).toBe(false);
    // Épületi feladat a nevezést szünteti meg, díjvisszafizetéssel.
    const moneyAfterEntry = s.money;
    expect(assignHorse(s, "regen", 0, horse.id)).toBeNull();
    expect(s.entries.some((e) => e.horseId === horse.id)).toBe(false);
    expect(s.money).toBe(moneyAfterEntry + comp.entryFee);
  });
  test("másik versenyre áthelyezés megszünteti a korábbi nevezést", () => {
    const s = fresh();
    const compA = s.competitions[0]!;
    const compB = s.competitions[1]!;
    const money0 = s.money;
    expect(placeEntryHorse(s, compA.id, 0, s.horses[0]!.id)).toBeNull();
    expect(placeEntryStaff(s, compA.id, 0, player(s).id)).toBeNull();
    expect(s.money).toBe(money0 - compA.entryFee);
    expect(placeEntryHorse(s, compB.id, 0, s.horses[0]!.id)).toBeNull();
    expect(placeEntryStaff(s, compB.id, 0, player(s).id)).toBeNull();
    expect(s.entries.filter((e) => e.horseId === s.horses[0]!.id)).toHaveLength(1);
    expect(s.entries[0]!.competitionId).toBe(compB.id);
    expect(s.money).toBe(money0 - compB.entryFee);
    clearEntrySlot(s, compB.id, 0);
    expect(s.money).toBe(money0);
    clearEntrySlot(s, compB.id, 0);
    expect(s.money).toBe(money0); // nincs kétszeres visszafizetés
  });
  test("mínuszban lévő kasszával is összeáll a ló–lovas páros (díj hitelre)", () => {
    // Regresszió: a heti költségek mínuszba vihetik a kasszát; ilyenkor a
    // páros második tagját a díjellenőrzés elutasította, így nem lehetett
    // egyszerre lovat és alkalmazottat versenyre nevezni.
    const s = fresh();
    const comp = s.competitions[0]!;
    s.money = -907;
    // Előbb a lovas, aztán a ló.
    expect(placeEntryStaff(s, comp.id, 0, player(s).id)).toBeNull();
    expect(placeEntryHorse(s, comp.id, 0, s.horses[0]!.id)).toBeNull();
    const entry = s.entries.find((e) => e.competitionId === comp.id && e.slot === 0)!;
    expect(entry.horseId).toBe(s.horses[0]!.id);
    expect(entry.staffId).toBe(player(s).id);
    expect(entry.feePaid).toBe(true);
    expect(s.money).toBe(-907 - comp.entryFee);
    // Fordított sorrendben is működik (másik lóval és lovassal).
    const horse2 = addHorse(s, "Második");
    const staff2 = addStaff(s, "Segéd");
    expect(placeEntryHorse(s, comp.id, 1, horse2.id)).toBeNull();
    expect(placeEntryStaff(s, comp.id, 1, staff2.id)).toBeNull();
    expect(s.money).toBe(-907 - 2 * comp.entryFee);
    // Visszavonáskor a hitelre levont díj visszajár.
    clearEntrySlot(s, comp.id, 0);
    expect(s.money).toBe(-907 - comp.entryFee);
  });
  test("érvénytelen áthelyezés nem törli a korábbi beosztást", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, horse.id)).toBeNull();
    // Meg nem épített épületbe és inaktív helyre is érvénytelen.
    expect(assignHorse(s, "regen", 0, horse.id)).not.toBeNull();
    expect(s.horseTasks).toHaveLength(1);
    expect(s.horseTasks[0]!.building).toBe("bigpen");
    expect(validateHorseAssignment(s, "lovarda", 0, horse.id)).not.toBeNull();
    expect(s.horseTasks).toHaveLength(1);
  });
  test("herélt nem tenyészthető, nemek helyhez kötöttek", () => {
    const s = fresh();
    s.buildings.stable = 2;
    s.buildings.breeding = 1;
    const mare = addHorse(s, "Kanca", "kanca");
    const gelding = addHorse(s, "Próba", "herélt");
    // Munkás nélkül lovat sem lehet beosztani.
    expect(assignHorse(s, "breeding", 0, mare.id)).not.toBeNull();
    expect(assignStaff(s, "breeding", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "breeding", 0, gelding.id)).not.toBeNull();
    expect(assignHorse(s, "breeding", 1, gelding.id)).not.toBeNull();
    expect(assignHorse(s, "breeding", 1, mare.id)).not.toBeNull();
    expect(assignHorse(s, "breeding", 0, mare.id)).toBeNull();
    expect(assignHorse(s, "breeding", 1, s.horses[0]!.id)).toBeNull();
  });
});

describe("pihenés és regeneráció", () => {
  test("beosztás nélküli ló automatikusan regenerálódik; istálló hatékonyabb", () => {
    const s = fresh();
    s.buildings.regen = 1;
    const tired = s.horses[0]!;
    tired.fatigue = 80;
    const other = addHorse(s, "Második");
    other.fatigue = 80;
    expect(assignHorse(s, "regen", 0, other.id)).toBeNull(); // ember nélkül is lehet
    const { state } = resolveWeek(s);
    const rested = state.horses.find((h) => h.id === tired.id)!;
    const regen = state.horses.find((h) => h.id === other.id)!;
    expect(rested.fatigue).toBe(80 + CONFIG.restFatigue);
    expect(regen.fatigue).toBeLessThan(rested.fatigue);
    expect(fitnessOf(regen)).toBeGreaterThan(fitnessOf(rested));
  });
});

describe("csoportos beosztás minden épületben (max. 2 ló/ember)", () => {
  test("regenerációs istálló öt szintje: 1+2, 2+3, 2+4, 3+5, 3+6 ember+ló", () => {
    const s = fresh();
    const expected: Record<number, { horses: number; staff: number }> = {
      1: { horses: 2, staff: 1 },
      2: { horses: 3, staff: 2 },
      3: { horses: 4, staff: 2 },
      4: { horses: 5, staff: 3 },
      5: { horses: 6, staff: 3 },
    };
    for (let lvl = 1; lvl <= 5; lvl++) {
      s.buildings.regen = lvl;
      const slots = buildingSlots(s, "regen");
      expect(slots.horseSlots).toBe(expected[lvl]!.horses);
      expect(slots.staffSlots).toBe(expected[lvl]!.staff);
    }
    // Tenyészistálló: összesen három szint, szintenként egy munkás + egy pár.
    expect(BUILDINGS.breeding.maxLevel).toBe(3);
    for (let lvl = 1; lvl <= 3; lvl++) {
      s.buildings.breeding = lvl;
      const slots = buildingSlots(s, "breeding");
      expect(slots.horseSlots).toBe(lvl * 2);
      expect(slots.staffSlots).toBe(lvl);
    }
    s.buildings.regen = 2;
    const second = addStaff(s, "Második Felügyelő");
    const third = addStaff(s, "Harmadik Felügyelő");
    // 2. szinten két felügyelői hely van (2+1 és 1+1 csoport), harmadik nincs.
    expect(assignStaff(s, "regen", 0, player(s).id)).toBeNull();
    expect(assignStaff(s, "regen", 1, second.id)).toBeNull();
    expect(assignStaff(s, "regen", 2, third.id)).not.toBeNull();
    s.buildings.regen = 4;
    expect(assignStaff(s, "regen", 2, third.id)).toBeNull();
  });
  test("regeneráció: csak a saját csoport felügyelője gyorsít, ember nélkül is működik", () => {
    const s = fresh();
    s.buildings.regen = 3; // 4 lóhely, két csoport; csak az elsőnek van felügyelője
    player(s).skills.handling = 10;
    const supervised = s.horses[0]!;
    const supervisedMate = addHorse(s, "Csoporttárs");
    const unsupervised = addHorse(s, "Felügyelet Nélküli");
    const unsupervisedMate = addHorse(s, "Felügyelet Nélküli Társ");
    for (const h of [supervised, supervisedMate, unsupervised, unsupervisedMate]) h.fatigue = 90;
    expect(assignStaff(s, "regen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "regen", 0, supervised.id)).toBeNull();
    expect(assignHorse(s, "regen", 1, supervisedMate.id)).toBeNull();
    // A második csoport lovai felügyelő nélkül is beoszthatók.
    expect(assignHorse(s, "regen", 2, unsupervised.id)).toBeNull();
    expect(assignHorse(s, "regen", 3, unsupervisedMate.id)).toBeNull();
    const { state } = resolveWeek(s);
    const byId = (id: string) => state.horses.find((h) => h.id === id)!;
    // 3. szint alapja −48; 10-es állatkezeléssel −62, csak a saját csoportnak.
    expect(byId(supervised.id).fatigue).toBe(28);
    expect(byId(supervisedMate.id).fatigue).toBe(28);
    expect(byId(unsupervised.id).fatigue).toBe(42);
    expect(byId(unsupervisedMate.id).fatigue).toBe(42);
  });
  test("régi mentés: 4. szintű tenyészistálló 3.-ra fordul, vemhes kanca érvényes helyre kerül", () => {
    const s = fresh();
    s.buildings.breeding = 4;
    s.buildings.regen = 2;
    const mare = addHorse(s, "Vemhes Kanca", "kanca");
    mare.pregnantWeeksLeft = 5;
    s.horseTasks.push({ subjectId: mare.id, building: "breeding", slot: 6 });
    const overflow = addHorse(s, "Túlcsorduló");
    s.horseTasks.push({ subjectId: overflow.id, building: "regen", slot: 3 });
    const migrated = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(migrated.buildings.breeding).toBe(3);
    const mareTask = migrated.horseTasks.find((t) => t.subjectId === mare.id);
    expect(mareTask?.building).toBe("breeding");
    expect(mareTask!.slot).toBeLessThan(6);
    // 2. szintű regenerációban csak 3 lóhely van: a 4. hely beosztása kiesik.
    expect(migrated.horseTasks.some((t) => t.subjectId === overflow.id)).toBe(false);
  });
  test("regenerációs felügyelő levételekor a lovak maradnak", () => {
    const s = fresh();
    s.buildings.regen = 3;
    const mate = addHorse(s, "Maradó");
    expect(assignStaff(s, "regen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "regen", 0, s.horses[0]!.id)).toBeNull();
    expect(assignHorse(s, "regen", 1, mate.id)).toBeNull();
    clearStaffTask(s, player(s).id);
    expect(s.horseTasks.filter((t) => t.building === "regen")).toHaveLength(2);
  });
  test("tenyésztés: munkás nélkül ló sem osztható be, minden párhoz saját munkás kell", () => {
    const s = fresh();
    s.buildings.breeding = 2;
    s.buildings.stable = 3;
    const mare1 = addHorse(s, "Első Kanca", "kanca");
    const stallion1 = s.horses[0]!;
    const mare2 = addHorse(s, "Második Kanca", "kanca");
    const stallion2 = addHorse(s, "Második Mén", "mén");
    for (const h of [mare1, stallion1, mare2, stallion2]) h.fatigue = 10;
    // Munkás nélkül egyik párhelyre sem tehető ló.
    expect(assignHorse(s, "breeding", 0, mare1.id)).not.toBeNull();
    expect(assignHorse(s, "breeding", 3, stallion2.id)).not.toBeNull();
    expect(s.horseTasks.filter((t) => t.building === "breeding")).toHaveLength(0);
    // Az első párhoz Jack kerül munkásnak: oda már beoszthatók a lovak,
    // a második pár továbbra is zárva van.
    expect(assignStaff(s, "breeding", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "breeding", 0, mare1.id)).toBeNull();
    expect(assignHorse(s, "breeding", 1, stallion1.id)).toBeNull();
    expect(assignHorse(s, "breeding", 2, mare2.id)).not.toBeNull();
    expect(breedingStatus(s).active).toBe(true);
    // A munkás levételekor a pár lovai is felszabadulnak.
    clearStaffTask(s, player(s).id);
    expect(s.horseTasks.filter((t) => t.building === "breeding")).toHaveLength(0);
    // Újra beosztva működik; a második párhoz saját munkás kell.
    expect(assignStaff(s, "breeding", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "breeding", 0, mare1.id)).toBeNull();
    expect(assignHorse(s, "breeding", 1, stallion1.id)).toBeNull();
    const second = addStaff(s, "Párfelügyelő");
    expect(assignStaff(s, "breeding", 1, second.id)).toBeNull();
    expect(assignHorse(s, "breeding", 2, mare2.id)).toBeNull();
    expect(assignHorse(s, "breeding", 3, stallion2.id)).toBeNull();
    expect(breedingStatus(s).completePairs).toBe(2);
  });
});

describe("játékos karaktere, XP és képességpont", () => {
  test("játékos alkalmazottak nélkül edzhet és versenyezhet, XP-t kap", () => {
    const s = fresh();
    expect(employeeCount(s)).toBe(0);
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, s.horses[0]!.id)).toBeNull();
    const xp0 = player(s).xp;
    const afterTraining = resolveWeek(s).state;
    expect(player(afterTraining).xp + player(afterTraining).skillPoints * 1000)
      .toBeGreaterThan(xp0);
    const comp = afterTraining.competitions[0]!;
    expect(placeEntryHorse(afterTraining, comp.id, 0, afterTraining.horses[0]!.id)).toBeNull();
    expect(placeEntryStaff(afterTraining, comp.id, 0, player(afterTraining).id)).toBeNull();
    const { report } = resolveWeek(afterTraining);
    expect(report.races).toHaveLength(1);
    expect(report.races[0]!.rows.some((r) => r.isPlayer)).toBe(true);
  });
  test("XP-küszöb elérésekor pontosan egy képességpont jár", () => {
    const s = fresh();
    const p = player(s);
    p.xp = xpForLevel(p.level) - 1;
    p.skillPoints = 0;
    expect(assignStaff(s, "bigpen", 0, p.id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, s.horses[0]!.id)).toBeNull();
    const { state } = resolveWeek(s);
    expect(player(state).skillPoints).toBe(1);
    expect(player(state).level).toBe(p.level + 1);
  });
  test("játékos nem bocsátható el", () => {
    const s = fresh();
    expect(fireStaff(s, player(s).id)).toContain("tulajdonos");
    expect(s.staff).toHaveLength(1);
  });
});

describe("lóeladás két módja", () => {
  test("azonnali eladás a piaci érték kb. 50%-áért, beosztás törlésével", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, horse.id)).toBeNull();
    const price = instantSellPrice(horse);
    expect(Math.abs(price / marketValue(horse) - 0.5)).toBeLessThan(0.03);
    const money0 = s.money;
    const result = instantSellHorse(s, horse.id);
    expect(result).not.toContain("!");
    expect(s.money).toBe(money0 + price);
    expect(s.horses.some((h) => h.id === horse.id)).toBe(false);
    expect(s.horseTasks.some((t) => t.subjectId === horse.id)).toBe(false);
    // Ugyanaz a ló nem adható el kétszer.
    expect(instantSellHorse(s, horse.id)).toContain("nincs");
  });
  test("hirdetésre 65–85%-os ajánlatok érkeznek 0–4 héten belül", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    const value = marketValue(horse);
    expect(listHorseForSale(s, horse.id)).not.toContain("!");
    const listing = listingOfHorse(s, horse.id)!;
    expect(listing.offers.length).toBeGreaterThanOrEqual(2);
    for (const offer of listing.offers) {
      expect(offer.amount / value).toBeGreaterThanOrEqual(0.63);
      expect(offer.amount / value).toBeLessThanOrEqual(0.87);
      expect(offer.arrivesAbsWeek - s.absWeek).toBeGreaterThanOrEqual(0);
      expect(offer.arrivesAbsWeek - s.absWeek).toBeLessThanOrEqual(4);
    }
    // A hirdetés önmagában nem távolítja el a lovat.
    expect(s.horses.some((h) => h.id === horse.id)).toBe(true);
    // Ajánlat elutasítása és hirdetés visszavonása.
    s.absWeek += 4;
    const arrived = arrivedOffers(s, listing);
    expect(arrived.length).toBe(listing.offers.length);
    rejectSaleOffer(s, listing.id, arrived[0]!.id);
    expect(arrivedOffers(s, listing)).toHaveLength(arrived.length - 1);
    expect(withdrawSaleListing(s, horse.id)).not.toContain("!");
    expect(listingOfHorse(s, horse.id)).toBeNull();
    expect(s.horses.some((h) => h.id === horse.id)).toBe(true);
  });
  test("ajánlat elfogadása eladja a lovat és érvényteleníti a többit", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    listHorseForSale(s, horse.id);
    const listing = listingOfHorse(s, horse.id)!;
    s.absWeek += 4;
    const offer = arrivedOffers(s, listing)[0]!;
    const money0 = s.money;
    expect(acceptSaleOffer(s, listing.id, offer.id)).not.toContain("!");
    expect(s.money).toBe(money0 + offer.amount);
    expect(s.horses.some((h) => h.id === horse.id)).toBe(false);
    expect(s.saleListings).toHaveLength(0);
    expect(acceptSaleOffer(s, listing.id, offer.id)).toContain("nem elérhető");
  });
});

describe("felvétel és elbocsátás", () => {
  test("felvétel csak megépült barakkba és szabad helyre", () => {
    const s = fresh();
    expect(s.candidates.length).toBeGreaterThan(0);
    const candidate = s.candidates[0]!;
    expect(hireCandidate(s, candidate.id)).toContain("cowboybarakk");
    s.buildings.bunkhouse = 1; // 2 férőhely
    expect(hireCandidate(s, candidate.id)).not.toContain("!");
    expect(employeeCount(s)).toBe(1);
    const second = s.candidates[0];
    if (second) {
      expect(hireCandidate(s, second.id)).not.toContain("!");
      expect(employeeCount(s)).toBe(2);
    }
    const third = generateStaff("Harmadik");
    s.candidates.push({ ...third, signingFee: 100, weeksLeft: 2, source: "ad" });
    expect(hireCandidate(s, third.id)).toContain("tele van");
  });
  test("saját álláshirdetésre jelentkező érkezhet, elfogadható és elutasítható", () => {
    const s = fresh();
    s.buildings.bunkhouse = 1;
    const money0 = s.money;
    expect(postJobAd(s)).not.toContain("!");
    expect(s.jobAdActive).toBe(true);
    expect(s.money).toBe(money0 - CONFIG.jobAdCost);
    // Több héten át legalább egyszer jelentkező érkezik (55%/hét).
    let applicant = s.candidates.find((c) => c.source === "application");
    for (let i = 0; i < 30 && !applicant; i++) {
      const next = resolveWeek(s);
      Object.assign(s, next.state);
      applicant = s.candidates.find((c) => c.source === "application");
    }
    expect(applicant).toBeDefined();
    expect(rejectCandidate(s, applicant!.id)).not.toContain("!");
    expect(s.candidates.some((c) => c.id === applicant!.id)).toBe(false);
  });
  test("elbocsátott beosztásai megszűnnek, csoportos lovai felszabadulnak", () => {
    const s = fresh();
    s.buildings.bunkhouse = 1;
    const ella = addStaff(s, "Ella Hart");
    const h2 = addHorse(s, "Második");
    expect(assignStaff(s, "bigpen", 0, ella.id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, s.horses[0]!.id)).toBeNull();
    expect(assignHorse(s, "bigpen", 1, h2.id)).toBeNull();
    expect(fireStaff(s, ella.id)).not.toContain("!");
    expect(s.staff.some((x) => x.id === ella.id)).toBe(false);
    expect(s.staffTasks.some((t) => t.subjectId === ella.id)).toBe(false);
    expect(s.horseTasks).toHaveLength(0);
    expect(horseSlotActive(s, "bigpen", 0)).toBe(false);
  });
});

describe("tenyésztés és vemhesség", () => {
  test("sok generáció után sem lesz mindenben maximális állomány", () => {
    let sire = generateHorse("Apa");
    sire.sex = "mén";
    let dam = generateHorse("Anya");
    dam.sex = "kanca";
    for (const k of ABILITY_KEYS) { sire.potential[k] = 95; dam.potential[k] = 95; }
    let maxSum = 0;
    for (let gen = 0; gen < 60; gen++) {
      const foal = breedFoal(sire, dam);
      const sum = ABILITY_KEYS.reduce((sum2, k) => sum2 + foal.potential[k], 0);
      maxSum = Math.max(maxSum, sum);
      expect(sum).toBeLessThanOrEqual(700);
      for (const k of ABILITY_KEYS) expect(foal.abilities[k]).toBeLessThan(foal.potential[k]);
      if (gen % 2 === 0) { sire = foal; sire.sex = "mén"; } else { dam = foal; dam.sex = "kanca"; }
    }
    expect(maxSum).toBeLessThan(665);
  });
  test("vemhes kanca ellésig a tenyészistállóban marad, mén felszabadul", () => {
    const s = fresh();
    s.buildings.stable = 2;
    s.buildings.breeding = 1;
    const mare = addHorse(s, "Willow", "kanca");
    const stallion = s.horses[0]!;
    expect(assignStaff(s, "breeding", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "breeding", 0, mare.id)).toBeNull();
    expect(assignHorse(s, "breeding", 1, stallion.id)).toBeNull();
    // Sikeres vemhesség szimulálása több hét próbálkozással.
    let state = s;
    for (let i = 0; i < 40 && state.horses.find((h) => h.id === mare.id)!.pregnantWeeksLeft === null; i++) {
      state = resolveWeek(state).state;
      const m = state.horses.find((h) => h.id === mare.id)!;
      const st = state.horses.find((h) => h.id === stallion.id)!;
      if (m.pregnantWeeksLeft === null && !state.staffTasks.some((t) => t.subjectId === player(state).id)) {
        assignStaff(state, "breeding", 0, player(state).id);
      }
      if (m.pregnantWeeksLeft === null && !state.horseTasks.some((t) => t.subjectId === mare.id)) {
        assignHorse(state, "breeding", 0, mare.id);
      }
      if (m.pregnantWeeksLeft === null && !state.horseTasks.some((t) => t.subjectId === stallion.id)) {
        st.breedCooldownWeeks = 0;
        assignHorse(state, "breeding", 1, stallion.id);
      }
    }
    const pregnantMare = state.horses.find((h) => h.id === mare.id)!;
    expect(pregnantMare.pregnantWeeksLeft).not.toBeNull();
    // A kanca a tenyészistállóban foglalja a helyet, nem helyezhető át.
    expect(state.horseTasks.some((t) => t.subjectId === mare.id && t.building === "breeding" && t.slot === 0)).toBe(true);
    expect(assignStaff(state, "bigpen", 0, player(state).id)).toBeNull();
    expect(assignHorse(state, "bigpen", 0, mare.id)).not.toBeNull();
    clearHorseTask(state, mare.id);
    expect(state.horseTasks.some((t) => t.subjectId === mare.id)).toBe(true);
    // A mén és a munkás felszabadult, csak a vemhes kanca maradt.
    expect(state.horseTasks.some((t) => t.subjectId === stallion.id)).toBe(false);
    expect(state.staffTasks.some((t) => t.subjectId === player(state).id && t.building === "breeding")).toBe(false);
    // Ellés: csikó a főistállóba, kanca felszabadul, hely újra használható.
    pregnantMare.pregnantWeeksLeft = 1;
    const before = state.horses.length;
    const { state: after, report } = resolveWeek(state);
    expect(after.horses.length).toBe(before + 1);
    expect(report.lines.some((l) => l.includes("Megszületett"))).toBe(true);
    const mareAfter = after.horses.find((h) => h.id === mare.id)!;
    expect(mareAfter.pregnantWeeksLeft).toBeNull();
    expect(after.horseTasks.some((t) => t.subjectId === mare.id)).toBe(false);
    const foal = after.horses[after.horses.length - 1]!;
    expect(foal.raisingWeeks).toBeGreaterThan(0);
  });
});

describe("riválisok, versenyek, eredmények, trófeák", () => {
  test("nyolc állandó rivális saját lovakkal, lovasokkal, specializációval", () => {
    const s = fresh();
    expect(s.rivals).toHaveLength(8);
    const names = new Set(s.rivals.map((r) => r.name));
    expect(names.size).toBe(8);
    for (const rival of s.rivals) {
      expect(rival.emblem.length).toBeGreaterThan(0);
      expect(rival.horses.length).toBeGreaterThanOrEqual(10);
      expect(rival.riders.length).toBeGreaterThanOrEqual(4);
      expect(rival.specialization.length).toBeGreaterThan(0);
      const averages = rival.horses.map(
        (h) => ABILITY_KEYS.reduce((a, k) => a + h.abilities[k], 0) / ABILITY_KEYS.length,
      );
      expect(Math.min(...averages)).toBeLessThan(45); // gyengébb ló
      expect(Math.max(...averages)).toBeGreaterThan(60); // kiemelkedő ló
    }
  });
  test("könnyű versenyre nem a legerősebb rivális lovak neveznek", () => {
    const s = fresh();
    const base = s.competitions[0]!;
    const easy = selectRivalEntries(s, { ...base, discipline: "galopp", tier: 1 }, new Set());
    const hard = selectRivalEntries(s, { ...base, discipline: "galopp", tier: 5 }, new Set());
    const avg = (rows: typeof easy) =>
      rows.reduce((a, r) => a + ABILITY_KEYS.reduce((x, k) => x + r.horse.abilities[k], 0) / 7, 0) / rows.length;
    expect(easy.length).toBeGreaterThan(0);
    expect(avg(easy)).toBeLessThan(avg(hard));
    expect(avg(easy)).toBeLessThan(52);
  });
  test("eredménytábla minden indulóval, ranchnevekkel, farmtrófeával", () => {
    const s = fresh();
    const comp = s.competitions[0]!;
    expect(placeEntryHorse(s, comp.id, 0, s.horses[0]!.id)).toBeNull();
    expect(placeEntryStaff(s, comp.id, 0, player(s).id)).toBeNull();
    const cycle = Math.floor(s.absWeek / 48);
    const { state, report } = resolveWeek(s);
    expect(report.races).toHaveLength(1);
    const race = report.races[0]!;
    expect(race.rows.length).toBeGreaterThan(3);
    expect(race.rows.map((r) => r.place)).toEqual(race.rows.map((_, i) => i + 1));
    for (const row of race.rows) {
      expect(row.horseName.length).toBeGreaterThan(0);
      expect(row.riderName.length).toBeGreaterThan(0);
      expect(row.ranchName.length).toBeGreaterThan(0);
    }
    expect(race.rows.some((r) => r.ranchName !== "Rockridge Ranch")).toBe(true);
    const own = race.rows.find((r) => r.isPlayer)!;
    if (own.place === 1) {
      expect(state.farmTrophies.some((t) => t.cycle === cycle && t.place === 1)).toBe(true);
      expect(race.trophy).not.toBeNull();
    } else {
      // Trófea csak győzelemért jár, dobogós helyezésért nem.
      expect(state.farmTrophies).toHaveLength(0);
      expect(race.trophy).toBeNull();
    }
    // Trófea csak farmhoz tartozik, egyéni adatlap-statisztika nincs növelve trófeaként.
    expect(state.horses[0]!.trophies).toHaveLength(0);
    // Nevezések hét végén megszűnnek.
    expect(state.entries).toHaveLength(0);
  });
  test("rangosabb versenyhez hírnév és szakágankénti győzelem kell", () => {
    // Hírnévküszöbök: megyei 25, állami 80, regionális 150, országos 400.
    expect(weeklyCompetitionTiers(12)).toEqual([1, 1]);
    expect(weeklyCompetitionTiers(24)).toEqual([1, 1]);
    expect(weeklyCompetitionTiers(25)).toEqual([2, 1, 1]);
    expect(weeklyCompetitionTiers(79)).toEqual([2, 1, 1]);
    expect(weeklyCompetitionTiers(80)).toEqual([3, 2, 1, 1]);
    expect(weeklyCompetitionTiers(149)).toEqual([3, 2, 1, 1]);
    expect(weeklyCompetitionTiers(150)).toEqual([4, 3, 2, 1, 1]);
    expect(weeklyCompetitionTiers(399)).toEqual([4, 3, 2, 1, 1]);
    expect(weeklyCompetitionTiers(400)).toEqual([5, 4, 3, 2, 1, 1]);
    // A helyek kínálata csak bővül: egyetlen szint darabszáma sem
    // csökkenhet a hírnév növekedésével (a kis versenyek megmaradnak).
    const offers = [0, 25, 80, 150, 400].map((rep) => weeklyCompetitionTiers(rep));
    for (let i = 1; i < offers.length; i++) {
      for (let tier = 1; tier <= 5; tier++) {
        const before = offers[i - 1]!.filter((t) => t === tier).length;
        const after = offers[i]!.filter((t) => t === tier).length;
        expect(after).toBeGreaterThanOrEqual(before);
      }
      expect(offers[i]!.length).toBeGreaterThan(offers[i - 1]!.length);
    }
    expect(maxCompetitionTierForReputation(24)).toBe(1);
    expect(maxCompetitionTierForReputation(25)).toBe(2);
    expect(maxCompetitionTierForReputation(80)).toBe(3);
    expect(maxCompetitionTierForReputation(150)).toBe(4);
    expect(maxCompetitionTierForReputation(400)).toBe(5);
    expect([1, 2, 3, 4, 5].map((place) => reputationGainForPlace(place, 1)))
      .toEqual([4, 3, 2, 1, 0]);
    expect(reputationGainForPlace(1, 2)).toBe(8);
    expect(reputationGainForPlace(3, 4)).toBe(8);

    let s = fresh();
    expect(s.plannedEvents.every((p) => p.tier === 1)).toBe(true);
    const locked = { ...s.competitions[0]!, id: "locked", tier: 5 as const };
    s.competitions.push(locked);
    const lockedMessage = placeEntryHorse(s, locked.id, 0, s.horses[0]!.id);
    expect(lockedMessage).toContain("400 hírnévpont");
    expect(lockedMessage).toContain("még 388 hiányzik");
    expect(lockedMessage).toContain("győzelem kell regionális bajnokság Galopp versenyen");
    s.competitions = s.competitions.filter((c) => c.id !== "locked");

    // 25 hírnévpont önmagában nem ad megyei versenyt: győzelem nélkül a
    // megyei helyet helyi, még meg nem nyert szakágú verseny tölti ki.
    s.reputation = 25;
    ensureWeeklyCompetitionOffer(s);
    expect(s.competitions).toHaveLength(3);
    expect(s.competitions.every((c) => c.tier === 1)).toBe(true);
    expect(s.competitions.every((c) => competitionUnlocked(s, c))).toBe(true);
    expect(competitionUnlocked(s, makeCompetition("galopp", 2, s.reputation))).toBe(false);

    // Megnyert helyi galopp után a megyei galopp megnyílik, de a megyei
    // hordókerülés nem: a győzelmi feltétel szakáganként külön számít.
    s.disciplineTierWins["galopp:1"] = 1;
    expect(competitionWinRequirementMet(s, 2, "galopp")).toBe(true);
    expect(competitionWinRequirementMet(s, 2, "barrel")).toBe(false);
    expect(competitionUnlocked(s, makeCompetition("galopp", 2, s.reputation))).toBe(true);
    const countyBarrel = makeCompetition("barrel", 2, s.reputation);
    expect(competitionUnlocked(s, countyBarrel)).toBe(false);
    s.competitions = [
      makeCompetition("galopp", 1, s.reputation),
      makeCompetition("barrel", 1, s.reputation),
    ];
    ensureWeeklyCompetitionOffer(s);
    expect(s.competitions.map((c) => c.tier).sort((a, b) => b - a)).toEqual([2, 1, 1]);
    expect(s.competitions.find((c) => c.tier === 2)?.discipline).toBe("galopp");
    expect(s.competitions.every((c) => competitionUnlocked(s, c))).toBe(true);

    // Állami galopphoz 80 pont és megyei galoppgyőzelem kell együtt.
    s.reputation = 80;
    expect(competitionUnlocked(s, makeCompetition("galopp", 3, s.reputation))).toBe(false);
    s.disciplineTierWins["galopp:2"] = 1;
    expect(competitionUnlocked(s, makeCompetition("galopp", 3, s.reputation))).toBe(true);
    expect(competitionUnlocked(s, makeCompetition("barrel", 3, s.reputation))).toBe(false);
    expect(highestUnlockedCompetitionTier(s, "galopp")).toBe(3);
    expect(highestUnlockedCompetitionTier(s, "barrel")).toBe(1);
    expect(disciplineTierWinCount(s, "galopp", 2)).toBe(1);
    s = resolveWeek(s).state;
    expect(Math.max(...s.competitions.map((c) => c.tier))).toBe(3);
    expect(s.competitions.find((c) => c.tier === 3)?.discipline).toBe("galopp");
    expect(s.competitions.some((c) => c.tier === 1)).toBe(true);
    expect(s.competitions.every((c) => competitionUnlocked(s, c))).toBe(true);
    // Tervezett verseny sem lehet zárolt szakágú rangosabb szint.
    expect(s.plannedEvents.every((p) =>
      competitionWinRequirementMet(s, p.tier, p.discipline))).toBe(true);
  });
});

describe("véletlenszerű események", () => {
  test("esemény nem törli a normál beosztást és nevezést", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, horse.id)).toBeNull();
    const event = generateRandomEvent(s);
    s.randomEvent = event;
    if (event.needsHorse) event.horseId = horse.id;
    if (event.needsStaff) event.staffId = player(s).id;
    const result = applyRandomEvent(s, event);
    expect(result.startsWith("Előbb")).toBe(false);
    expect(s.randomEvent).toBeNull();
    expect(s.horseTasks.some((t) => t.subjectId === horse.id && t.building === "bigpen")).toBe(true);
    expect(s.staffTasks.some((t) => t.subjectId === player(s).id && t.building === "bigpen")).toBe(true);
  });
});

describe("heti elszámolás és hosszú szimuláció", () => {
  test("december W4 után január W1; ciklus 48 hét", () => {
    const s = fresh();
    s.month = 11; s.week = 4;
    const abs0 = s.absWeek;
    const { state } = resolveWeek(s);
    expect(state.month).toBe(0);
    expect(state.week).toBe(1);
    expect(state.absWeek).toBe(abs0 + 1);
    let cur = fresh();
    const startAbs = cur.absWeek;
    for (let i = 0; i < 48; i++) cur = resolveWeek(cur).state;
    expect(cur.absWeek).toBe(startAbs + 48);
    expect(cur.month).toBe(fresh().month);
    expect(cur.week).toBe(fresh().week);
  });
  test("nincs kötelező heti jelentés verseny nélkül", () => {
    const s = fresh();
    const { report } = resolveWeek(s);
    expect(report.races).toHaveLength(0);
  });
  test("képességmaximum és fáradtsághatárok 160 hetes szimulációban", () => {
    let s = fresh();
    s.buildings.regen = 1;
    s.buildings.bunkhouse = 1;
    addHorse(s, "Willow", "kanca");
    addHorse(s, "Sierra", "kanca");
    addStaff(s, "Ella Hart");
    for (let week = 0; week < 160; week++) {
      s.money = Math.max(s.money, 6000); // a szimuláció a határokat ellenőrzi, nem a gazdaságot
      s.horseTasks = [];
      s.staffTasks = [];
      s.entries = [];
      s.randomEvent = null;
      const comp = s.competitions.find((c) => c.tier === 1) ?? s.competitions[0]!;
      s.staff.slice(0, 2).forEach((rider, i) => {
        const horse = s.horses[i % s.horses.length]!;
        placeEntryHorse(s, comp.id, i, horse.id);
        placeEntryStaff(s, comp.id, i, rider.id);
      });
      const third = s.horses[2];
      if (third) assignHorse(s, "regen", 0, third.id);
      s = resolveWeek(s).state;
      for (const h of s.horses) {
        expect(h.fatigue).toBeGreaterThanOrEqual(0);
        expect(h.fatigue).toBeLessThanOrEqual(100);
        for (const k of ABILITY_KEYS) {
          expect(h.abilities[k]).toBeLessThanOrEqual(h.potential[k] + 0.001);
          expect(h.abilities[k]).toBeGreaterThanOrEqual(1);
        }
      }
      expect(Number.isFinite(s.money)).toBe(true);
      expect(s.competitions.length).toBe(weeklyCompetitionTiers(s.reputation).length);
      expect(s.competitions.every((c) => competitionUnlocked(s, c))).toBe(true);
      expect(s.rivals).toHaveLength(8);
    }
    expect(s.totalStarts).toBeGreaterThan(200);
  });
  test("versenypontszám: fáradtság ront, kiképzettség javít", () => {
    const s = fresh();
    const horse = structuredClone(s.horses[0]!);
    const rider = player(s);
    horse.fatigue = 0;
    const freshScore = competitionScore(horse, rider, "sprint");
    horse.fatigue = 80;
    expect(competitionScore(horse, rider, "sprint")).toBeLessThan(freshScore * 0.75);
    horse.fatigue = 0;
    horse.disciplineXp["sprint"] = 100;
    expect(competitionScore(horse, rider, "sprint")).toBeGreaterThan(freshScore);
  });
});

describe("mentés és migráció", () => {
  test("v6 állapot JSON körút után azonos, új mechanikákkal együtt", () => {
    const s = fresh();
    s.buildings.lovarda = 1;
    s.buildings.bunkhouse = 1;
    expect(assignStaff(s, "lovarda", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "lovarda", 0, s.horses[0]!.id)).toBeNull();
    listHorseForSale(s, s.horses[0]!.id);
    postJobAd(s);
    s.farmTrophies.push({
      id: "t1", cycle: 0, title: "Helyi Galopp", discipline: "galopp",
      tier: 1, place: 1, horseName: "Rusty", riderName: "Tulajdonos", when: "Március W1",
    });
    const restored = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(restored.version).toBe(12);
    expect(restored.horses.map((h) => h.name)).toEqual(s.horses.map((h) => h.name));
    expect(restored.horseTasks).toEqual(s.horseTasks);
    expect(restored.staffTasks).toEqual(s.staffTasks);
    expect(restored.money).toBe(s.money);
    expect(restored.player).toEqual(s.player);
    expect(restored.rivals).toHaveLength(8);
    expect(restored.saleListings).toHaveLength(1);
    expect(restored.jobAdActive).toBe(true);
    expect(restored.farmTrophies).toHaveLength(1);
    expect(restored.buildings.lovarda).toBe(1);
  });
  test("v4 mentés v6-ra migrál: épületek megmaradnak, lovarda építhető", () => {
    const old = fresh() as unknown as Record<string, unknown>;
    old.version = 4;
    old.buildings = {
      stable: 0, bunkhouse: 0, bigpen: 0, smallpen1: 0, smallpen2: 0,
      regen: 1, breeding: 0, workshop: 1,
    };
    delete old.rivals;
    delete old.farmTrophies;
    delete old.saleListings;
    delete old.jobAdActive;
    delete old.randomEvent;
    const migrated = migrateSave(JSON.parse(JSON.stringify(old)))!;
    expect(migrated.version).toBe(12);
    expect(migrated.buildings.stable).toBe(1);
    expect(migrated.buildings.bigpen).toBe(1);
    expect(migrated.buildings.regen).toBe(1);
    expect(migrated.buildings.breeding).toBe(0);
    expect(migrated.buildings.lovarda).toBe(0);
    expect(migrated.buildings.house).toBe(2); // régi műhely szintje + 1
    expect(migrated.rivals).toHaveLength(8);
    expect(migrated.horses).toHaveLength(1);
  });
  test("v3 mentésben a regeneráció és tenyésztés megépítettként folytatódik", () => {
    const old = fresh();
    old.version = 3;
    old.player = null;
    old.buildings.regen = 0;
    old.buildings.breeding = 0;
    const migrated = migrateSave(JSON.parse(JSON.stringify(old)))!;
    expect(migrated.version).toBe(12);
    expect(migrated.buildings.regen).toBe(1);
    expect(migrated.buildings.breeding).toBe(1);
    expect(migrated.horses).toHaveLength(old.horses.length);
  });
  test("v2 mentés átmigrál: energia fáradtsággá, beosztás épülethellyé", () => {
    const old = {
      version: 2, money: 9000, reputation: 20, month: 5, week: 2, totalWeeks: 10,
      horses: [{
        id: "h1", name: "Rusty", sex: "mén", portrait: 0, coat: "Sárga",
        abilities: { speed: 50, acceleration: 55, stamina: 40, strength: 45, agility: 48, discipline: 42, courage: 44 },
        potential: { speed: 80, acceleration: 85, stamina: 60, strength: 65, agility: 70, discipline: 62, courage: 66 },
        energy: 30, disciplineXp: { sprint: 20 }, results: [], starts: 3, wins: 1,
      }],
      staff: [{
        id: "s1", name: "Ella Hart", portrait: 0,
        skills: { riding: 4, reflex: 4, precision: 4, balance: 4, tactics: 4, teaching: 6, handling: 6, knowledge: 5 },
        xp: 10, level: 2, skillPoints: 1,
      }],
      buildings: { stable: 1, bunkhouse: 0, roundpen: 2, regen: 1, breeding: 0, workshop: 0, trophy: 1 },
      assignments: [{ horseId: "h1", task: "train", staffId: "s1", ability: "speed", discipline: "galopp", intensity: 2, competitionId: null }],
      competitions: [], marketHorses: [], candidates: [], events: [], ledger: [], resultsLog: [],
      discount: 0, speed: 1, bestPrize: 500, totalWins: 1, totalStarts: 3,
    };
    const migrated = migrateSave(old)!;
    expect(migrated.version).toBe(12);
    expect(migrated.horses[0]!.fatigue).toBe(70);
    expect(migrated.buildings.bigpen).toBe(3);
    expect(migrated.buildings.lovarda).toBe(0);
    expect(migrated.horseTasks).toEqual([{ subjectId: "h1", building: "bigpen", slot: 0 }]);
    expect(migrated.staffTasks).toEqual([{ subjectId: "s1", building: "bigpen", slot: 0 }]);
    expect(migrated.money).toBe(9000);
    expect(migrated.rivals).toHaveLength(8);
  });
  test("régi mentés sok/zárolt kártyája kevés e heti versenyre szűkül, díjvisszafizetéssel", () => {
    const s = fresh();
    const money0 = s.money;
    const locked = {
      ...s.competitions[0]!, id: "locked-tier3", name: "Regionális Nagydíj",
      tier: 3 as const, entryFee: 480,
    };
    s.competitions.push(
      locked,
      { ...s.competitions[0]!, id: "extra-1" },
      { ...s.competitions[0]!, id: "extra-2" },
      { ...s.competitions[0]!, id: "extra-3" },
    );
    s.entries.push({ competitionId: locked.id, slot: 0, horseId: s.horses[0]!.id, staffId: player(s).id, feePaid: true });
    s.money -= locked.entryFee;
    s.plannedEvents.push(
      { absWeek: s.absWeek + 3, discipline: "galopp", name: "Bajnokság", tier: 3, special: "Bajnokság" },
    );
    const restored = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(restored.competitions).toHaveLength(2);
    expect(restored.competitions.every((c) => c.tier === 1 && competitionUnlocked(restored, c))).toBe(true);
    expect(restored.entries).toHaveLength(0);
    expect(restored.money).toBe(money0);
    expect(restored.plannedEvents.every((p) => p.tier === 1)).toBe(true);
    normalizeWeeklyCards(restored);
    expect(restored.competitions.length).toBeLessThanOrEqual(2);
  });
});

describe("előre definiált főszereplő", () => {
  test("nincs karakteralkotás: minden új játék ugyanazzal a főszereplővel indul", () => {
    const a = newGame();
    const b = newGame();
    expect(player(a).id).toBe(player(b).id);
    expect(player(a).name).toBe(player(b).name);
    expect(player(a).portrait).toBe(player(b).portrait);
    expect(player(a).skills).toEqual(player(b).skills);
    expect(Object.keys(player(a).skills)).toHaveLength(8);
  });
  test("főszereplő minden munkára beosztható, nem foglal férőhelyet", () => {
    const s = fresh();
    s.buildings.lovarda = 1;
    s.buildings.regen = 1;
    s.buildings.breeding = 1;
    s.buildings.stable = 2;
    const mare = addHorse(s, "Willow", "kanca");
    // Képességedzés és szakági edzés felügyelete.
    s.pens.bigpen.mode = "ability";
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, s.horses[0]!.id)).toBeNull();
    // Lovarda, regeneráció, tenyésztés felügyelete.
    expect(assignStaff(s, "lovarda", 0, player(s).id)).toBeNull();
    expect(assignStaff(s, "regen", 0, player(s).id)).toBeNull();
    expect(assignStaff(s, "breeding", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "breeding", 0, mare.id)).toBeNull();
    expect(assignHorse(s, "breeding", 1, s.horses[0]!.id)).toBeNull();
    expect(breedingStatus(s).active).toBe(true);
    // Verseny lovasként és véletlenszerű esemény résztvevőjeként.
    const comp = s.competitions[0]!;
    expect(placeEntryHorse(s, comp.id, 0, s.horses[0]!.id)).toBeNull();
    expect(placeEntryStaff(s, comp.id, 0, player(s).id)).toBeNull();
    expect(employeeCount(s)).toBe(0);
    expect(fireStaff(s, player(s).id)).toContain("tulajdonos");
  });
});

describe("két edzéskategória", () => {
  const controlled = () => {
    const s = fresh();
    const horse = s.horses[0]!;
    horse.fatigue = 0;
    for (const k of ABILITY_KEYS) {
      horse.abilities[k] = 40;
      horse.potential[k] = 90;
      horse.disciplineXp = { ...horse.disciplineXp, galopp: 0 };
    }
    player(s).skills.teaching = 5; // oktatói szorzó pontosan 1,0
    assignStaff(s, "bigpen", 0, player(s).id);
    assignHorse(s, "bigpen", 0, horse.id);
    return s;
  };
  test("képességedzés lényegesen hatékonyabb, szakági tapasztalatot nem ad", () => {
    const abilityState = controlled();
    abilityState.pens.bigpen.mode = "ability";
    abilityState.pens.bigpen.ability = "speed";
    const afterAbility = resolveWeek(abilityState).state.horses[0]!;
    const abilityGain = afterAbility.abilities.speed - 40;
    expect(abilityGain).toBeGreaterThan(0.5);
    expect(afterAbility.disciplineXp["galopp"]).toBe(0);
    // Csak a kiválasztott képesség fejlődik.
    expect(afterAbility.abilities.strength).toBe(40);

    const disciplineState = controlled();
    disciplineState.pens.bigpen.mode = "discipline";
    disciplineState.pens.bigpen.discipline = "galopp";
    const afterDiscipline = resolveWeek(disciplineState).state.horses[0]!;
    const disciplineGain = afterDiscipline.abilities.speed - 40;
    expect(disciplineGain).toBeGreaterThan(0);
    expect(abilityGain).toBeGreaterThan(disciplineGain * 10);
  });
  test("szakági edzés és versenyzés azonos alapmennyiségű szakági tapasztalatot ad", () => {
    const training = controlled();
    training.pens.bigpen.mode = "discipline";
    training.pens.bigpen.discipline = "galopp";
    const trained = resolveWeek(training).state.horses[0]!;
    expect(trained.disciplineXp["galopp"]).toBeCloseTo(CONFIG.disciplineXpBase, 5);

    const racing = controlled();
    racing.horseTasks = [];
    racing.staffTasks = [];
    const comp = racing.competitions.find((c) => c.discipline === "galopp")
      ?? { ...racing.competitions[0]!, discipline: "galopp" };
    racing.competitions = [comp];
    expect(placeEntryHorse(racing, comp.id, 0, racing.horses[0]!.id)).toBeNull();
    expect(placeEntryStaff(racing, comp.id, 0, player(racing).id)).toBeNull();
    const raced = resolveWeek(racing).state.horses[0]!;
    expect(raced.disciplineXp["galopp"]).toBeCloseTo(CONFIG.disciplineXpBase, 5);
    // Versenyzéssel az alapképesség csak elhanyagolhatóan fejlődik.
    expect(raced.abilities.speed - 40).toBeLessThan(0.2);
  });
  test("ismétlődő beosztások megmaradnak, versenynevezés egyszeri", () => {
    const s = controlled();
    s.pens.bigpen.mode = "ability";
    s.pens.bigpen.ability = "speed";
    const after = resolveWeek(s).state;
    expect(after.horseTasks.some((t) => t.building === "bigpen")).toBe(true);
    expect(after.staffTasks.some((t) => t.building === "bigpen")).toBe(true);
    expect(after.pens.bigpen.mode).toBe("ability");
    const comp = after.competitions[0]!;
    placeEntryHorse(after, comp.id, 0, after.horses[0]!.id);
    placeEntryStaff(after, comp.id, 0, player(after).id);
    const raced = resolveWeek(after).state;
    expect(raced.entries).toHaveLength(0);
    expect(raced.horseTasks.some((t) => t.subjectId === raced.horses[0]!.id)).toBe(false);
  });
});

describe("automatikus pihenés", () => {
  test("küszöbnél aktiválódik, hely fenntartva, visszatéréskor folytatja", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    horse.fatigue = 0;
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, horse.id)).toBeNull();
    s.pens.bigpen.mode = "ability";
    s.pens.bigpen.ability = "speed";
    const speed0 = horse.abilities.speed;
    horse.fatigue = 80; // erőnlét 20% ≤ 25% küszöb
    const week1 = resolveWeek(s);
    const h1 = week1.state.horses[0]!;
    expect(isAutoResting(week1.state, h1.id)).toBe(true);
    expect(week1.state.horseTasks.some((t) => t.subjectId === h1.id && t.building === "bigpen")).toBe(true);
    expect(h1.abilities.speed).toBe(speed0); // pihenés közben nem edz
    expect(h1.fatigue).toBe(50); // normál regeneráció
    expect(week1.report.lines.some((l) => l.includes("automatikus"))).toBe(true);
    const week2 = resolveWeek(week1.state);
    expect(isAutoResting(week2.state, h1.id)).toBe(true); // 80% < 90%
    expect(week2.state.horses[0]!.fatigue).toBe(20);
    const week3 = resolveWeek(week2.state);
    // 100% erőnlét: visszatér az eredeti feladatához.
    expect(isAutoResting(week3.state, h1.id)).toBe(false);
    expect(week3.state.horseTasks.some((t) => t.subjectId === h1.id && t.building === "bigpen")).toBe(true);
    const week4 = resolveWeek(week3.state);
    expect(week4.state.horses[0]!.abilities.speed).toBeGreaterThan(speed0);
  });
  test("beállítások: visszatérési küszöb mindig magasabb, kikapcsolható", () => {
    const s = fresh();
    setAutoRestSettings(s, { restThreshold: 60 });
    expect(s.autoRest.resumeThreshold).toBeGreaterThan(s.autoRest.restThreshold);
    setAutoRestSettings(s, { resumeThreshold: 50 });
    expect(s.autoRest.resumeThreshold).toBeGreaterThan(s.autoRest.restThreshold);
    setAutoRestSettings(s, { restThreshold: 25, resumeThreshold: 90 });
    expect(s.autoRest).toEqual({ enabled: true, restThreshold: 25, resumeThreshold: 90 });
    s.restingHorseIds = [s.horses[0]!.id];
    setAutoRestSettings(s, { enabled: false });
    expect(s.restingHorseIds).toEqual([]);
  });
  test("kézi felülbírálás és oktató nélküli szabaddá válás", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    horse.fatigue = 0;
    assignStaff(s, "bigpen", 0, player(s).id);
    assignHorse(s, "bigpen", 0, horse.id);
    horse.fatigue = 85;
    evaluateAutoRest(s, [], "start");
    expect(isAutoResting(s, horse.id)).toBe(true);
    // Saját helyére húzva kézzel munkába állítható.
    expect(assignHorse(s, "bigpen", 0, horse.id)).toBeNull();
    expect(isAutoResting(s, horse.id)).toBe(false);
    expect(horse.autoRestOverride).toBe(true);
    // Oktató eltávolításakor a pihenő ló szabaddá válik.
    horse.autoRestOverride = false;
    evaluateAutoRest(s, [], "start");
    expect(isAutoResting(s, horse.id)).toBe(true);
    clearStaffTask(s, player(s).id);
    expect(isAutoResting(s, horse.id)).toBe(false);
    expect(s.horseTasks.some((t) => t.subjectId === horse.id)).toBe(false);
  });
  test("nem töröl versenynevezést és nem mozgat vemhes kancát", () => {
    const s = fresh();
    s.buildings.stable = 2;
    s.buildings.breeding = 1;
    const mare = addHorse(s, "Willow", "kanca");
    assignStaff(s, "breeding", 0, player(s).id);
    assignHorse(s, "breeding", 0, mare.id);
    mare.pregnantWeeksLeft = 5;
    mare.fatigue = 95;
    const comp = s.competitions[0]!;
    s.horses[0]!.fatigue = 95;
    placeEntryHorse(s, comp.id, 0, s.horses[0]!.id);
    placeEntryStaff(s, comp.id, 0, player(s).id);
    evaluateAutoRest(s, [], "start");
    expect(s.entries.some((e) => e.horseId === s.horses[0]!.id)).toBe(true);
    expect(isAutoResting(s, mare.id)).toBe(false);
    expect(s.horseTasks.some((t) => t.subjectId === mare.id && t.building === "breeding")).toBe(true);
  });
});

describe("tenyésztés véglegesítése", () => {
  const breedingSetup = () => {
    const s = fresh();
    s.buildings.stable = 2;
    s.buildings.breeding = 1;
    const mare = addHorse(s, "Willow", "kanca");
    const stallion = s.horses[0]!;
    assignStaff(s, "breeding", 0, player(s).id);
    assignHorse(s, "breeding", 0, mare.id);
    assignHorse(s, "breeding", 1, stallion.id);
    return { s, mare, stallion };
  };
  test("munkás nélkül ló sem osztható be; munkással aktív a pár", () => {
    const s = fresh();
    s.buildings.stable = 2;
    s.buildings.breeding = 1;
    const mare = addHorse(s, "Willow", "kanca");
    const stallion = s.horses[0]!;
    expect(assignHorse(s, "breeding", 0, mare.id)).toContain("munkást");
    expect(assignHorse(s, "breeding", 1, stallion.id)).not.toBeNull();
    expect(breedingStatus(s).active).toBe(false);
    expect(assignStaff(s, "breeding", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "breeding", 0, mare.id)).toBeNull();
    expect(assignHorse(s, "breeding", 1, stallion.id)).toBeNull();
    expect(breedingStatus(s).active).toBe(true);
  });
  test("férőhely nélkül nincs fogantatás; foglalás a vemhességgel mentődik", () => {
    const { s, mare } = breedingSetup();
    s.buildings.stable = 1; // 4 férőhely
    addHorse(s, "Harmadik");
    addHorse(s, "Negyedik");
    assignStaff(s, "breeding", 0, player(s).id);
    expect(freeStablePlaces(s)).toBe(0);
    const blocked = resolveWeek(s);
    expect(blocked.state.horses.find((h) => h.id === mare.id)!.pregnantWeeksLeft).toBeNull();
    expect(blocked.report.lines.some((l) => l.includes("férőhely"))).toBe(true);
    // Bővítés után sikeres fogantatásig próbálkozik; a csikóhely lefoglalódik.
    let state = blocked.state;
    state.buildings.stable = 2;
    for (let i = 0; i < 40
      && state.horses.find((h) => h.id === mare.id)!.pregnantWeeksLeft === null; i++) {
      if (!state.staffTasks.some((t) => t.subjectId === player(state).id)) {
        assignStaff(state, "breeding", 0, player(state).id);
      }
      const stallion = state.horses[0]!;
      stallion.breedCooldownWeeks = 0;
      if (!state.horseTasks.some((t) => t.subjectId === stallion.id)) {
        assignHorse(state, "breeding", 1, stallion.id);
      }
      state = resolveWeek(state).state;
    }
    const pregnant = state.horses.find((h) => h.id === mare.id)!;
    expect(pregnant.pregnantWeeksLeft).not.toBeNull();
    expect(reservedFoalPlaces(state)).toBe(1);
    expect(freeStablePlaces(state))
      .toBe(7 - state.horses.length - 1);
    // Mén és felügyelő felszabadult, kanca a tenyészistállóban marad.
    expect(state.horseTasks.some((t) => t.subjectId === state.horses[0]!.id)).toBe(false);
    expect(state.staffTasks.some((t) => t.subjectId === player(state).id)).toBe(false);
    expect(state.horseTasks.some((t) => t.subjectId === mare.id && t.building === "breeding")).toBe(true);
    // A foglalás mentés/betöltés után is megmarad.
    const restored = migrateSave(JSON.parse(JSON.stringify(state)))!;
    expect(reservedFoalPlaces(restored)).toBe(1);
    expect(restored.horses.find((h) => h.id === mare.id)!.pregnantWeeksLeft)
      .toBe(pregnant.pregnantWeeksLeft);
  });
});

describe("öt presztízsszint és trófeák", () => {
  test("mind az öt kategória létezik, eltérő trófeával", () => {
    expect(PRESTIGE_LEVELS.map((p) => p.english))
      .toEqual(["Local", "County", "State", "Regional", "National"]);
    expect(PRESTIGE_LEVELS.map((p) => p.label)).toEqual([
      "Helyi verseny", "Megyei verseny", "Állami verseny",
      "Regionális bajnokság", "Országos bajnokság",
    ]);
    expect(new Set(PRESTIGE_LEVELS.map((p) => p.trophyDesc)).size).toBe(5);
    expect(prestigeLabel(4)).toContain("Regional");
    const local = makeCompetition("galopp", 1, 0);
    const national = makeCompetition("galopp", 5, 400);
    expect(national.entryFee).toBeGreaterThan(local.entryFee);
    expect(national.prizePool).toBeGreaterThan(local.prizePool);
    expect(national.opponentLevel).toBeGreaterThan(local.opponentLevel);
  });
  test("győzelemért presztízs szerinti trófea jár; több verseny egy jelentésben", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    for (const k of ABILITY_KEYS) { horse.abilities[k] = 97; horse.potential[k] = 99; }
    horse.fatigue = 0;
    horse.disciplineXp[s.competitions[0]!.discipline] = 160;
    for (const k of Object.keys(player(s).skills)) {
      (player(s).skills as Record<string, number>)[k] = 10;
    }
    const horse2 = addHorse(s, "Második");
    const rider2 = addStaff(s, "Segéd");
    const [compA, compB] = s.competitions;
    placeEntryHorse(s, compA!.id, 0, horse.id);
    placeEntryStaff(s, compA!.id, 0, player(s).id);
    placeEntryHorse(s, compB!.id, 0, horse2.id);
    placeEntryStaff(s, compB!.id, 0, rider2.id);
    const { state, report } = resolveWeek(s);
    expect(report.races).toHaveLength(2); // közös eredményablakba kerülnek
    const won = report.races.find((r) => r.rows.some((row) => row.isPlayer && row.place === 1));
    expect(won).toBeDefined();
    expect(won!.trophy?.label).toBe("Kék díjszalag");
    expect(state.farmTrophies).toHaveLength(1);
    expect(state.farmTrophies[0]!.tier).toBe(1);
    expect(state.horses.every((h) => h.trophies.length === 0)).toBe(true);
  });
});

describe("heti elszámolás pontosan egyszer", () => {
  test("ugyanaz a hét nem számolható el kétszer", () => {
    const s = fresh();
    const comp = s.competitions[0]!;
    placeEntryHorse(s, comp.id, 0, s.horses[0]!.id);
    placeEntryStaff(s, comp.id, 0, player(s).id);
    const first = resolveWeek(s);
    expect(first.report.races).toHaveLength(1);
    const second = resolveWeek(s);
    expect(second.report.races).toHaveLength(0);
    expect(second.report.lines).toHaveLength(0);
    expect(second.state).toBe(s);
    // A következő hét viszont elszámolható.
    const next = resolveWeek(first.state);
    expect(next.state.absWeek).toBe(first.state.absWeek + 1);
  });
  test("hét közbeni áthelyezés: csak a hétváltáskori beosztás számít", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    horse.fatigue = 0;
    assignStaff(s, "bigpen", 0, player(s).id);
    assignHorse(s, "bigpen", 0, horse.id);
    s.pens.bigpen.mode = "ability";
    s.pens.bigpen.ability = "speed";
    const speed0 = horse.abilities.speed;
    // A hét végén versenyre nevezi: csak a verseny következményeit kapja.
    const comp = s.competitions[0]!;
    placeEntryHorse(s, comp.id, 0, horse.id);
    placeEntryStaff(s, comp.id, 0, player(s).id);
    const { state, report } = resolveWeek(s);
    expect(report.races).toHaveLength(1);
    expect(state.horses[0]!.starts).toBe(1);
    expect(state.horses[0]!.abilities.speed - speed0).toBeLessThan(0.2);
  });
  test("véletlenszerű esemény azonnal hat, hétváltáskor nem ismétlődik", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    horse.fatigue = 50;
    const event = generateRandomEvent(s);
    s.randomEvent = {
      ...event, kind: "festival", discipline: undefined, needsHorse: true, needsStaff: true,
      horseId: horse.id, staffId: player(s).id,
      money: 350, reputation: 0, fatigueCost: 10, xp: 14,
    };
    const money0 = s.money;
    const result = applyRandomEvent(s, s.randomEvent);
    expect(result).toContain("350");
    expect(s.money).toBe(money0 + 350);
    expect(horse.fatigue).toBe(60);
    expect(s.randomEvent).toBeNull();
    const after = resolveWeek(s).state;
    // A jutalom nem jár újra; a ló pihenése a normál heti szabály szerint fut.
    expect(after.ledger.filter((l) => l.amount === 350)).toHaveLength(1);
  });
});

describe("v5 → v6 migráció", () => {
  test("régi program, presztízs és hiányzó főszereplő átfordul", () => {
    const old = fresh() as unknown as Record<string, unknown>;
    old.version = 5;
    old.reputation = 200;
    old.player = null;
    old.staff = (old.staff as { isPlayer?: boolean }[])
      .map((p) => ({ ...p, id: "employee-1", isPlayer: false }));
    old.pens = {
      bigpen: { mode: "program", program: "sprint", discipline: "sprint", intensity: 2 },
      smallpen1: { mode: "discipline", program: "obedience", discipline: "reining", intensity: 2 },
      smallpen2: { mode: "discipline", program: "slalom", discipline: "barrel", intensity: 2 },
    };
    delete old.autoRest;
    delete old.restingHorseIds;
    delete old.settledWeek;
    delete old.campaignId;
    const migrated = migrateSave(JSON.parse(JSON.stringify(old)))!;
    expect(migrated.version).toBe(12);
    expect(migrated.pens.bigpen.mode).toBe("ability");
    expect(migrated.pens.bigpen.ability).toBe("acceleration");
    expect(migrated.autoRest).toEqual({ enabled: true, restThreshold: 25, resumeThreshold: 90 });
    expect(migrated.staff.some((p) => p.isPlayer && p.id === DEFAULT_PROTAGONIST.id)).toBe(true);
    expect(migrated.player?.protagonistId).toBe(DEFAULT_PROTAGONIST.id);
  });
  test("új állapotok mentése: pihenés, program, nevezés, presztízs", () => {
    const s = fresh();
    s.autoRest = { enabled: true, restThreshold: 30, resumeThreshold: 85 };
    s.pens.bigpen.mode = "ability";
    s.pens.bigpen.ability = "courage";
    assignStaff(s, "bigpen", 0, player(s).id);
    assignHorse(s, "bigpen", 0, s.horses[0]!.id);
    s.restingHorseIds = [s.horses[0]!.id];
    const horse2 = addHorse(s, "Második");
    const rider2 = addStaff(s, "Segéd");
    const comp = s.competitions[0]!;
    placeEntryHorse(s, comp.id, 0, horse2.id);
    placeEntryStaff(s, comp.id, 0, rider2.id);
    player(s).xp = 33;
    player(s).skillPoints = 2;
    const restored = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(restored.autoRest).toEqual(s.autoRest);
    expect(restored.restingHorseIds).toEqual([s.horses[0]!.id]);
    expect(restored.pens.bigpen).toEqual(s.pens.bigpen);
    expect(restored.entries).toHaveLength(1);
    expect(restored.competitions[0]!.tier).toBe(comp.tier);
    expect(player(restored).xp).toBe(33);
    expect(player(restored).skillPoints).toBe(2);
  });
});

describe("történet: prológus, 53 fejezet, epilógus", () => {
  const completePending = (s: GameState) => {
    for (const sceneId of [...s.story.pendingScenes]) {
      completeStoryScene(s, sceneId);
    }
  };
  const jumpToChapter = (s: GameState, id: string) => {
    s.story.chapterIndex = STORY_CHAPTERS.findIndex((c) => c.id === id);
    s.story.startedChapterId = null;
    s.story.pendingScenes = [];
    s.story.objectiveBaselineChapterId = null;
    s.story.objectiveReadyAtWeek = null;
    s.story.finished = false;
    advanceStory(s); // jelenetek sorba állnak
    completePending(s); // küldetés felvéve, baseline rögzítve
  };

  test("fejezetszerkezet: 55 fejezet, fejezetenként egy jelenet, érvényes beszélők", () => {
    expect(STORY_CHAPTERS).toHaveLength(55);
    expect(STORY_CHAPTERS[0]!.id).toBe("prologue");
    expect(STORY_CHAPTERS[STORY_CHAPTERS.length - 1]!.id).toBe("epilogue");
    expect(storySceneCount).toBe(55);
    expect(storyChoiceCount).toBeGreaterThanOrEqual(20);
    const known = ["jack", "bennett", "earl", "walt", "caldwell", "unknown", "evelyn", "mike", "sarah", "ruth"];
    const sceneIds = new Set<string>();
    const speakersSeen = new Set<string>();
    for (const chapter of STORY_CHAPTERS) {
      expect(chapter.scenes).toHaveLength(1);
      expect(chapter.objective.length).toBeGreaterThan(10);
      const scene = chapter.scenes[0]!;
      expect(sceneIds.has(scene.id)).toBe(false);
      sceneIds.add(scene.id);
      expect(scene.speakers).toHaveLength(2);
      expect(scene.speakers[0]).not.toBe(scene.speakers[1]);
      for (const node of scene.nodes) {
        const lines = "choice" in node ? node.choice.flatMap((o) => o.lines) : [node];
        if ("choice" in node) {
          expect(node.choice.length).toBeGreaterThanOrEqual(2);
          expect(node.choice.length).toBeLessThanOrEqual(3);
          // A válasz felirata Jack választott sora, csak egyszer hangzik el.
          for (const option of node.choice) {
            expect(option.lines[0]!.who).toBe("jack");
            expect(option.lines[0]!.text).toBe(option.label);
          }
        }
        for (const line of lines) {
          expect(known).toContain(line.who);
          expect(line.text.length).toBeGreaterThan(0);
          speakersSeen.add(line.who);
        }
      }
    }
    for (const id of ["evelyn", "mike", "sarah", "walt", "earl", "bennett", "caldwell"]) {
      expect(speakersSeen.has(id)).toBe(true);
    }
    expect(STORY_CHAPTERS[0]!.scenes[0]!.speakers).toEqual(["jack", "bennett"]);
    // Walt visszatérése a 18. fejezetben, az istálló megnyitásakor.
    const ch18 = STORY_CHAPTERS.find((c) => c.id === "ch18")!;
    expect(ch18.scenes[0]!.trigger).toBe("stable");
    expect(ch18.scenes[0]!.speakers).toEqual(["jack", "unknown"]);
    // Jutalmak a megadott sorrendben.
    expect(STORY_CHAPTERS.find((c) => c.id === "ch01")!.reward).toBe(100);
    expect(STORY_CHAPTERS.find((c) => c.id === "ch11")!.reward).toBe(350);
    expect(STORY_CHAPTERS.find((c) => c.id === "ch53")!.reward).toBe(1400);
    expect(STORY_CHAPTERS.find((c) => c.id === "epilogue")!.reward).toBe(0);
  });

  test("új játék: Jack, Rusty, prológus, zárolt lehetőségek, Evelyn a riválisnál", () => {
    const s = newGame();
    expect(s.version).toBe(12);
    expect(player(s).name).toBe("Jack Mercer");
    expect(s.horses).toHaveLength(1);
    expect(s.horses[0]!.name).toBe("Rusty");
    expect(employeeCount(s)).toBe(0);
    expect(currentStoryChapter(s)?.id).toBe("prologue");
    expect(s.story.pendingScenes).toEqual(["prologue-office"]);
    expect(s.competitions).toHaveLength(0);
    expect(storyCompetitionTierCap(s)).toBe(0);
    // Zárolások a történet előrehaladásáig.
    expect(storyLockMessage(s, "hire")).toContain("11. fejezet");
    expect(storyLockMessage(s, "jobAd")).toContain("11. fejezet");
    expect(storyLockMessage(s, "buyHorse")).toContain("9. fejezet");
    expect(storyLockMessage(s, "sellHorse")).toContain("9. fejezet");
    expect(storyLockMessage(s, { building: "bunkhouse" })).toContain("10. fejezet");
    expect(storyLockMessage(s, { building: "lovarda" })).toContain("13. fejezet");
    expect(storyLockMessage(s, { building: "breeding" })).toContain("14. fejezet");
    expect(storyLockMessage(s, { building: "smallpen1" })).toContain("15. fejezet");
    expect(storyLockMessage(s, { building: "regen" })).toContain("23. fejezet");
    expect(postJobAd(s)).toStartWith("!");
    expect(instantSellHorse(s, s.horses[0]!.id)).toStartWith("!");
    expect(listHorseForSale(s, s.horses[0]!.id)).toStartWith("!");
    const blackwood = s.rivals.find((r) => r.name === "Blackwood Ranch")!;
    expect(blackwood.riders.some((r) => r.name === "Evelyn Blackwood")).toBe(true);
    expect(s.rivals.some((r) => r.riders.some((r) => r.name === "Richard Blackwood"))).toBe(false);
  });

  test("fejezetléptetés: Rusty adatlapja csak a küldetés felvétele után számít", () => {
    const s = newGame();
    completePending(s); // prológus
    expect(currentStoryChapter(s)?.id).toBe("ch01");
    expect(s.story.completedChapters).toContain("prologue");
    // A jelenet előtt megnyitott adatlap nem számít bele.
    markStoryFlag(s, "viewedRusty");
    expect(currentStoryChapter(s)?.id).toBe("ch01");
    completePending(s); // küldetés felvéve, jelző nullázva
    expect(s.story.flags.viewedRusty).toBe(false);
    const moneyBefore = s.money;
    markStoryFlag(s, "viewedRusty");
    expect(currentStoryChapter(s)?.id).toBe("ch02");
    expect(s.money).toBe(moneyBefore + 100);
  });

  test("17. fejezet: a verseny előtti istállónyitás nem zárja ki a verseny utáni regisztrálást", () => {
    const s = newGame();
    jumpToChapter(s, "ch17");
    // A játékos előbb benéz a főistállóba, csak utána versenyez.
    markStoryFlag(s, "viewedStable");
    expect(s.story.flags.viewedStable).toBe(true);
    expect(s.story.flags.viewedStableAfterComp).toBe(false);
    expect(currentStoryChapter(s)?.id).toBe("ch17");
    // Hivatalos verseny befejezése önmagában még nem elég.
    s.totalStarts += 1;
    advanceStory(s);
    expect(currentStoryChapter(s)?.id).toBe("ch17");
    expect(storyProgressLabel(s)).toContain("0/1");
    // A verseny utáni istállónyitásnak akkor is regisztrálódnia kell, ha
    // a viewedStable jelző már igaz volt (korábbi hiba: a felület ilyenkor
    // nem hívta meg újra a markStoryFlag-et, és a küldetés elakadt).
    const moneyBefore = s.money;
    markStoryFlag(s, "viewedStable");
    expect(s.story.flags.viewedStableAfterComp).toBe(true);
    expect(currentStoryChapter(s)?.id).toBe("ch18");
    expect(s.money).toBe(moneyBefore + 500);
  });

  test("korábbi eredmény nem számít: verseny edzés helyett nem teljesít", () => {
    const s = newGame();
    jumpToChapter(s, "ch02");
    expect(storyProgressLabel(s)).toContain("0/1");
    s.totalStarts += 2;
    s.totalWins += 1;
    s.podiums += 2;
    advanceStory(s);
    expect(currentStoryChapter(s)?.id).toBe("ch02");
    s.story.stats.rustyBigPenWeeks += 1;
    advanceStory(s);
    expect(currentStoryChapter(s)?.id).toBe("ch03");
  });

  test("már megépített épület küldetése kiíródik, és csak a következő héten zárul", () => {
    const s = newGame();
    s.buildings.bunkhouse = 1; // már ki van építve a küldetés előtt
    jumpToChapter(s, "ch10");
    // A küldetés látható marad, nem tűnik el azonnal.
    expect(currentStoryChapter(s)?.id).toBe("ch10");
    expect(storyProgressLabel(s)).toContain("1/1");
    const moneyBefore = s.money;
    advanceStory(s);
    expect(currentStoryChapter(s)?.id).toBe("ch10");
    s.absWeek += 1; // következő hét zárása
    advanceStory(s);
    expect(currentStoryChapter(s)?.id).toBe("ch11");
    expect(s.money).toBe(moneyBefore + 350);
  });

  test("27. fejezet: már elért megyei szintnél is látható marad a küldetés", () => {
    const s = newGame();
    s.reputation = 25;
    jumpToChapter(s, "ch27");
    expect(currentStoryChapter(s)?.id).toBe("ch27");
    expect(storyProgressLabel(s)).toContain("2/2");
    advanceStory(s);
    expect(currentStoryChapter(s)?.id).toBe("ch27");
    const moneyBefore = s.money;
    s.absWeek += 1;
    advanceStory(s);
    expect(currentStoryChapter(s)?.id).toBe("ch28");
    expect(s.money).toBe(moneyBefore + 750);
  });

  test("zárolások feloldása a megfelelő fejezetekben, versenyszintekkel", () => {
    const s = newGame();
    expect(storyCompetitionTierCap(s)).toBe(0);
    jumpToChapter(s, "ch05");
    // Az 5. fejezettől nincs történeti presztízsplafon: a kínálatot a
    // hírnév és a szakágankénti győzelmi feltétel szabályozza. Kezdő 12
    // pontnál ezért csak helyi verseny van.
    expect(storyCompetitionTierCap(s)).toBe(5);
    expect(s.competitions.length).toBeGreaterThan(0); // azonnal megjelenik a kínálat
    expect(s.competitions.every((c) => c.tier === 1)).toBe(true);
    jumpToChapter(s, "ch09");
    expect(storyLockMessage(s, "buyHorse")).toBeNull();
    expect(storyLockMessage(s, "sellHorse")).toBeNull();
    expect(storyLockMessage(s, "hire")).not.toBeNull();
    jumpToChapter(s, "ch10");
    expect(storyLockMessage(s, { building: "bunkhouse" })).toBeNull();
    jumpToChapter(s, "ch11");
    expect(storyLockMessage(s, "hire")).toBeNull();
    expect(storyLockMessage(s, "jobAd")).toBeNull();
    jumpToChapter(s, "ch13");
    expect(storyLockMessage(s, { building: "lovarda" })).toBeNull();
    jumpToChapter(s, "ch14");
    expect(storyLockMessage(s, { building: "breeding" })).toBeNull();
    jumpToChapter(s, "ch15");
    expect(storyLockMessage(s, { building: "smallpen1" })).toBeNull();
    expect(storyLockMessage(s, { building: "smallpen2" })).toBeNull();
    jumpToChapter(s, "ch23");
    expect(storyLockMessage(s, { building: "regen" })).toBeNull();
    // A megyei, állami, regionális és országos szintet már nem tartja
    // vissza külön fejezet: 24. fejezetben is a hírnév (megyei 25 pont)
    // és a szakágankénti győzelmi feltétel számít.
    jumpToChapter(s, "ch24");
    expect(storyCompetitionTierCap(s)).toBe(5);
    s.reputation = 25;
    ensureWeeklyCompetitionOffer(s);
    // Helyi győzelem nélkül még nincs megyei kártya.
    expect(s.competitions.some((c) => c.tier === 2)).toBe(false);
    s.disciplineTierWins["galopp:1"] = 1;
    s.competitions = s.competitions.filter((c) => c.tier === 1).slice(0, 2);
    ensureWeeklyCompetitionOffer(s);
    expect(s.competitions.some((c) =>
      c.tier === 2 && c.discipline === "galopp" && competitionUnlocked(s, c))).toBe(true);
    jumpToChapter(s, "ch27");
    expect(storyCompetitionTierCap(s)).toBe(5);
    jumpToChapter(s, "ch38");
    expect(storyCompetitionTierCap(s)).toBe(5);
    jumpToChapter(s, "ch46");
    expect(storyCompetitionTierCap(s)).toBe(5);
    // Az alacsonyabb szintek később is elérhetők maradnak.
    expect(weeklyCompetitionTiers(400, storyCompetitionTierCap(s))).toContain(1);
  });

  test("24. fejezet: teljesen kipihent ló és alkalmazott közös hete is számít", () => {
    const s = newGame();
    s.buildings.bunkhouse = 1;
    s.buildings.regen = 1;
    const employee = addStaff(s, "Ella Brooks");
    jumpToChapter(s, "ch24");
    s.horses[0]!.fatigue = 0;
    expect(assignStaff(s, "regen", 0, employee.id)).toBeNull();
    expect(assignHorse(s, "regen", 0, s.horses[0]!.id)).toBeNull();
    const after = resolveWeek(s).state;
    expect(after.story.completedChapters).toContain("ch24");
    expect(currentStoryChapter(after)?.id).toBe("ch25");
    expect(after.ledger.some((entry) => entry.amount === 700)).toBe(true);
  });

  test("24. fejezet: Jack önmagában nem helyettesíti az alkalmazottat", () => {
    const s = newGame();
    s.buildings.regen = 1;
    jumpToChapter(s, "ch24");
    s.horses[0]!.fatigue = 0;
    expect(assignStaff(s, "regen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "regen", 0, s.horses[0]!.id)).toBeNull();
    const after = resolveWeek(s).state;
    expect(currentStoryChapter(after)?.id).toBe("ch24");
    expect(storyProgressLabel(after)).toContain("0/1");
  });

  test("v9-es ragadt 24. fejezet és hiányzó megyei kártya migrációkor javul", () => {
    const s = newGame();
    s.buildings.bunkhouse = 1;
    s.buildings.regen = 1;
    const employee = addStaff(s, "Ella Brooks");
    jumpToChapter(s, "ch24");
    expect(assignStaff(s, "regen", 0, employee.id)).toBeNull();
    // A régi hiba után a ló beosztása eltűnt, az alkalmazotté megmaradt,
    // és legalább egy hét eltelt a küldetés felvétele óta.
    s.story.baseline.baselineAbsWeek = s.absWeek - 1;
    s.reputation = 30;
    // Korábbi helyi galoppgyőzelem trófeaként szerepel a régi mentésben,
    // szakágankénti győzelmi nyilvántartás még nincs benne.
    s.farmTrophies = [{
      id: "trophy-1", cycle: 0, title: "Galopp – Helyi Kupa",
      discipline: "galopp", tier: 1, place: 1,
      horseName: "Rusty", riderName: "Jack Mercer", when: "Március W2",
    }];
    s.competitions = [
      makeCompetition("galopp", 1, s.reputation),
      makeCompetition("barrel", 1, s.reputation),
    ];
    s.entries = [];
    const old = JSON.parse(JSON.stringify(s)) as GameState;
    old.version = 9;
    delete (old as Partial<GameState>).disciplineTierWins;
    const migrated = migrateSave(old)!;
    expect(migrated.version).toBe(12);
    expect(migrated.story.completedChapters).toContain("ch24");
    expect(currentStoryChapter(migrated)?.id).toBe("ch25");
    expect(migrated.ledger.some((entry) => entry.amount === 700)).toBe(true);
    // A győzelem a trófeából töltődött fel, így a megyei galopp pótlódik.
    expect(disciplineTierWinCount(migrated, "galopp", 1)).toBe(1);
    expect(migrated.competitions.map((c) => c.tier).sort((a, b) => b - a))
      .toEqual([2, 1, 1]);
    expect(migrated.competitions.find((c) => c.tier === 2)?.discipline).toBe("galopp");
    expect(migrated.competitions.every((c) => competitionUnlocked(migrated, c))).toBe(true);
  });

  test("v7 mentés v8-ra: farm megmarad, történet újraindul, riválisok bővülnek", () => {
    const s = fresh();
    s.money = 4321;
    s.buildings.bunkhouse = 2;
    s.buildings.lovarda = 1;
    addStaff(s, "Ella");
    const foal = addHorse(s, "Csikó", "herélt");
    foal.raisingWeeks = 10;
    const old = JSON.parse(JSON.stringify(s)) as GameState & Record<string, unknown>;
    old.version = 7;
    const rivals = old.rivals as GameState["rivals"];
    const blackwood = rivals.find((r) => r.name === "Blackwood Ranch")!;
    blackwood.riders.forEach((r) => { if (r.name === "Evelyn Blackwood") r.name = "Richard Blackwood"; });
    const dry = rivals.find((r) => r.name === "Dry Creek Ranch")!;
    dry.name = "Frontier Capital istálló";
    const migrated = migrateSave(old)!;
    expect(migrated.version).toBe(12);
    expect(migrated.money).toBe(4321);
    expect(migrated.buildings.bunkhouse).toBe(2);
    expect(migrated.buildings.lovarda).toBe(1);
    expect(migrated.horses.some((h) => h.name === "Csikó" && h.sex === "mén")).toBe(true);
    expect(migrated.rivals).toHaveLength(8);
    expect(migrated.rivals.some((r) => r.name === "Dry Creek Ranch")).toBe(true);
    expect(migrated.rivals.some((r) => r.name.startsWith("Frontier Capital"))).toBe(false);
    expect(migrated.rivals.find((r) => r.name === "Blackwood Ranch")!
      .riders.some((r) => r.name === "Evelyn Blackwood")).toBe(true);
    for (const rival of migrated.rivals) {
      expect(rival.horses.length).toBeGreaterThanOrEqual(10);
      expect(rival.riders.length).toBeGreaterThanOrEqual(4);
    }
    // A történet a prológussal indul újra, a farm változatlan.
    expect(currentStoryChapter(migrated)?.id).toBe("prologue");
    expect(migrated.story.pendingScenes).toEqual(["prologue-office"]);
    expect(migrated.story.finished).toBe(false);
  });

  test("a teljes történet végigjátszható, utána szabad játék", () => {
    const s = newGame();
    // Minden állapotcélt kielégítő farm; a számlálócélokat küldetésenként,
    // a felvétel után teljesítjük.
    s.money = 60000;
    s.reputation = 500;
    while (s.horses.length < 4) addHorse(s, `Ló${s.horses.length}`);
    while (employeeCount(s) < 2) addStaff(s, `Segéd${s.staff.length}`);
    for (const key of Object.keys(s.buildings) as (keyof GameState["buildings"])[]) {
      s.buildings[key] = Math.max(s.buildings[key], 2);
    }
    for (const h of s.horses) h.fatigue = 0;
    const satisfy = () => {
      const chapter = currentStoryChapter(s);
      if (!chapter) return;
      const options = "any" in chapter.condition ? chapter.condition.any : chapter.condition.all;
      for (const option of options) {
        if (option.kind === "flag") {
          if (option.flag === "viewedStableAfterComp") {
            s.story.stats.totalStarts = (s.story.stats.totalStarts ?? 0);
            s.totalStarts += 1;
          }
          s.story.flags[option.flag] = true;
        } else if (option.kind === "delta") {
          const stats = s.story.stats as unknown as Record<string, number>;
          const tierMatch = option.metric.match(/^(starts|podiums|wins)Tier(\d)$/);
          if (tierMatch) {
            const arr = tierMatch[1] === "starts" ? s.story.stats.startsByTier
              : tierMatch[1] === "podiums" ? s.story.stats.podiumsByTier
              : s.story.stats.winsByTier;
            arr[Number(tierMatch[2])] = (arr[Number(tierMatch[2])] ?? 0) + option.target;
          } else if (option.metric === "distinctDisciplines") {
            DISCIPLINES.slice(0, option.target).forEach((d) => {
              s.story.stats.disciplineLastStartWeek[d.key] = s.absWeek;
            });
          } else if (option.metric === "distinctHorsesStarted") {
            s.horses.slice(0, option.target).forEach((h) => {
              s.story.stats.horseLastStartWeek[h.id] = s.absWeek;
            });
          } else if (option.metric === "totalStarts") s.totalStarts += option.target;
          else if (option.metric === "totalWins") s.totalWins += option.target;
          else if (option.metric === "podiums") s.podiums += option.target;
          else if (option.metric === "reputation") s.reputation += option.target;
          else if (option.metric === "money") s.money += option.target;
          else stats[option.metric] = (stats[option.metric] ?? 0) + option.target;
        }
      }
    };
    const moneyBefore = s.money;
    let guard = 0;
    while (!s.story.finished && guard++ < 300) {
      completePending(s);
      satisfy();
      const before = s.story.chapterIndex;
      advanceStory(s);
      if (!s.story.finished && s.story.chapterIndex === before
        && s.story.pendingScenes.length === 0) {
        s.absWeek += 1; // már teljesült állapotcél: következő hét zárása
        advanceStory(s);
      }
    }
    expect(s.story.finished).toBe(true);
    expect(s.story.completedChapters).toHaveLength(STORY_CHAPTERS.length);
    expect(currentStoryChapter(s)).toBeNull();
    const rewardSum = STORY_CHAPTERS.reduce((sum, c) => sum + c.reward, 0);
    expect(s.money).toBe(moneyBefore + rewardSum);
    const restored = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(restored.story.finished).toBe(true);
    expect(restored.story.completedChapters).toHaveLength(STORY_CHAPTERS.length);
  });
});

describe("heti pénzügyi előrejelzés", () => {
  test("fix kiadás, bevétel és haszon a beosztások alapján", () => {
    const s = fresh();
    const empty = weeklyForecast(s);
    expect(empty.salaries).toBe(0);
    expect(empty.upkeep).toBe(CONFIG.horseUpkeepPerWeek);
    expect(empty.lovardaIncome).toBe(0);
    expect(empty.net).toBe(-CONFIG.horseUpkeepPerWeek);
    expect(empty.projectedMoney).toBe(s.money - CONFIG.horseUpkeepPerWeek);

    const worker = addStaff(s, "Ella");
    s.buildings.lovarda = 1;
    expect(assignStaff(s, "lovarda", 0, worker.id)).toBeNull();
    expect(assignHorse(s, "lovarda", 0, s.horses[0]!.id)).toBeNull();
    const forecast = weeklyForecast(s);
    expect(forecast.salaryRows).toHaveLength(1);
    expect(forecast.salaries).toBe(salaryForStaff(worker));
    expect(forecast.lovardaHorseCount).toBe(1);
    expect(forecast.lovardaIncome).toBe(lovardaIncomeFor(s.horses[0]!, worker));
    expect(forecast.totalExpenses).toBe(forecast.salaries + forecast.upkeep);
    expect(forecast.totalIncome).toBe(forecast.lovardaIncome);
    expect(forecast.net).toBe(forecast.totalIncome - forecast.totalExpenses);
    expect(forecast.projectedMoney).toBe(s.money + forecast.net);
    // Az előrejelzés nem módosít állapotot.
    const statsBefore = JSON.stringify(s.story.stats);
    weeklyForecast(s);
    expect(JSON.stringify(s.story.stats)).toBe(statsBefore);
  });
});

describe("újszülött csikó és rivális részvétel", () => {
  test("újszülött ló soha nem herélt", () => {
    const sire = generateHorse("Apa", "mén");
    const dam = generateHorse("Anya", "kanca");
    for (let i = 0; i < 200; i++) {
      const foal = breedFoal(sire, dam, []);
      expect(["kanca", "mén"]).toContain(foal.sex);
    }
  });

  test("nem indul mindenki mindenhol: ranchenként legfeljebb egy nevezés", () => {
    const s = fresh();
    const base = s.competitions[0]!;
    const fieldSizes = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const entries = selectRivalEntries(s, { ...base, discipline: "galopp", tier: 1 }, new Set());
      const ranchNames = entries.map((e) => e.ranch.name);
      expect(new Set(ranchNames).size).toBe(ranchNames.length);
      expect(entries.length).toBeLessThanOrEqual(8);
      fieldSizes.add(entries.length);
    }
    // A mezőny mérete változik, nem mindig teljes a részvétel.
    expect(fieldSizes.size).toBeGreaterThan(1);
    expect(Math.min(...fieldSizes)).toBeLessThan(8);
  });

  test("a szintek erőssége átfed: helyi mezőny nem gyenge, magasabb nem ugrik", () => {
    const s = fresh();
    const base = s.competitions[0]!;
    const avgAbility = (tier: 1 | 2 | 3 | 4 | 5) => {
      let sum = 0;
      let count = 0;
      for (let i = 0; i < 40; i++) {
        for (const e of selectRivalEntries(s, { ...base, discipline: "galopp", tier }, new Set())) {
          sum += ABILITY_KEYS.reduce((a, k) => a + e.horse.abilities[k], 0) / 7;
          count += 1;
        }
      }
      return sum / count;
    };
    const local = avgAbility(1);
    const county = avgAbility(2);
    const state = avgAbility(3);
    const national = avgAbility(5);
    expect(local).toBeGreaterThan(34); // helyi verseny sem nyerhető meg könnyen
    expect(county).toBeGreaterThan(local);
    expect(state).toBeGreaterThan(county);
    expect(national).toBeGreaterThan(state);
    // Szintenkénti ugrás mérsékelt, nem minden ellenfél sokkal jobb.
    expect(county - local).toBeLessThan(14);
    expect(state - county).toBeLessThan(14);
    expect(national - state).toBeLessThan(20);
  });
});

describe("főküldetések szöveges fájlja", () => {
  test("a szöveges export minden fejezetet, küldetést és választást tartalmaz", () => {
    const text = storyTextExport();
    for (const chapter of STORY_CHAPTERS) {
      expect(text).toContain(`${chapter.label} — ${chapter.title}`);
      expect(text).toContain(`Küldetés: ${chapter.objective}`);
      for (const scene of chapter.scenes) {
        expect(text).toContain(`Jelenet: ${scene.title}`);
        for (const node of scene.nodes) {
          if ("choice" in node) {
            for (const option of node.choice) expect(text).toContain(option.label);
          } else {
            expect(text).toContain(node.text);
          }
        }
      }
    }
    expect(text.match(/Válaszlehetőségek:/g)).toHaveLength(storyChoiceCount);
  });
});

describe("13. fejezet, karakterek, szakágak és események (v9)", () => {
  const setupChapter13 = () => {
    const s = newGame();
    const idx = STORY_CHAPTERS.findIndex((c) => c.id === "ch13");
    s.story.chapterIndex = idx;
    s.story.startedChapterId = "ch13";
    s.story.pendingScenes = [];
    s.story.objectiveBaselineChapterId = null;
    s.story.objectiveReadyAtWeek = null;
    advanceStory(s); // a küldetés haladása innen indul nulláról
    return s;
  };

  test("13. fejezet: egy hét lovardai munka teljesíti a küldetést", () => {
    const s = setupChapter13();
    s.buildings.lovarda = 1;
    expect(assignStaff(s, "lovarda", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "lovarda", 0, s.horses[0]!.id)).toBeNull();
    const after = resolveWeek(s).state;
    expect(after.story.stats.lovardaHorseWeeks).toBeGreaterThanOrEqual(1);
    expect(after.story.completedChapters).toContain("ch13");
  });

  test("v8-as ragadt mentés: két beosztott lovardai lóval a 13. fejezet felszabadul", () => {
    const s = setupChapter13();
    s.buildings.lovarda = 1;
    const second = addHorse(s, "Dakota");
    expect(assignStaff(s, "lovarda", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "lovarda", 0, s.horses[0]!.id)).toBeNull();
    expect(assignHorse(s, "lovarda", 1, second.id)).toBeNull();
    const old = JSON.parse(JSON.stringify(s)) as GameState;
    old.version = 8;
    old.story.stats.lovardaHorseWeeks = 0; // a régi hiba: sosem növekedett
    const migrated = migrateSave(old)!;
    expect(migrated.version).toBe(12);
    expect(migrated.story.completedChapters).toContain("ch13");
    expect(migrated.horses).toHaveLength(2);
  });

  test("férfi név csak férfi, női név csak női portréval jár", () => {
    for (let i = 0; i < 250; i++) {
      const person = generateStaff();
      expect(genderForName(person.name)).toBe(person.gender);
      if (person.gender === "férfi") {
        expect(MALE_STAFF_NAMES).toContain(person.name);
        expect(person.portrait).toBeGreaterThanOrEqual(1);
        expect(person.portrait).toBeLessThanOrEqual(15);
      } else {
        expect(FEMALE_STAFF_NAMES).toContain(person.name);
        expect(person.portrait).toBeGreaterThanOrEqual(16);
        expect(person.portrait).toBeLessThanOrEqual(31);
      }
    }
    expect(generateStaff("June Calloway").portrait).toBeGreaterThanOrEqual(16);
    expect(generateStaff("Evelyn Blackwood").gender).toBe("nő");
    expect(player(newGame()).portrait).toBe(0);
  });

  test("több felvehető ember, ismétlődő portré nélkül az újságban", () => {
    const s = newGame();
    const seekers = s.candidates.filter((c) => c.source === "ad");
    expect(seekers.length).toBeGreaterThanOrEqual(4);
    const portraits = [...s.staff, ...s.candidates].map((person) => person.portrait);
    expect(new Set(portraits).size).toBe(portraits.length);
    for (const person of s.candidates) {
      expect(genderForName(person.name)).toBe(person.gender);
    }
  });

  test("csak a 18 felsorolt szakág edzhető, a Ranch versatility átlaga számít", () => {
    expect(TRAINABLE_DISCIPLINES.map((d) => d.label).sort()).toEqual([
      "Galopp", "Quarter", "Ügető", "Akadályverseny", "Quarter Horse",
      "Díjugratás", "Díjlovaglás", "Lovastusa", "Távlovaglás", "Fogathajtás",
      "Hordókerülés", "Pole bending", "Reining", "Cutting",
      "Working cow horse", "Lasszózás", "Team roping", "Trail",
    ].sort());
    expect(OFFICIAL_DISCIPLINES).toHaveLength(19);
    expect(EVENT_DISCIPLINES.map((d) => d.label)).toEqual([
      "Lovasíjászat", "Lovastorna", "Trükklovaglás", "Pólótorna",
      "Súlyhúzó verseny", "Vándorcirkusz", "Westernfilm-forgatás",
      "Wild West Show", "Városi felvonulás", "Marhaterelés",
      "Rendőrségi alkalmassági vizsga",
    ]);
    const xp = { reining: 40, cutting: 20, cowhorse: 60, trail: 0, versatility: 160, archery: 160 };
    expect(effectiveDisciplineXp(xp, "versatility")).toBe(30);
    expect(effectiveDisciplineXp(xp, "archery")).toBe(0);
    const person = generateStaff();
    expect(Object.keys(person.disciplineXp).sort())
      .toEqual(TRAINABLE_DISCIPLINES.map((d) => d.key).sort());
  });

  test("eseményszakág nem jelenik meg hivatalos versenyen vagy naptárban", () => {
    let s = fresh();
    for (let week = 0; week < 12; week++) {
      for (const comp of s.competitions) {
        expect(OFFICIAL_DISCIPLINES.map((d) => d.key)).toContain(comp.discipline);
      }
      for (const planned of s.plannedEvents) {
        expect(OFFICIAL_DISCIPLINES.map((d) => d.key)).toContain(planned.discipline);
      }
      s = resolveWeek(s).state;
    }
  });

  const craftedEvent = (s: GameState, discipline: string, horseId: string, staffId: string | null = null) => {
    const def = DISCIPLINES.find((d) => d.key === discipline)!;
    return {
      id: "test-event", kind: `discipline-event:${discipline}`, discipline,
      title: def.label, body: def.desc, icon: def.icon,
      needsHorse: true, needsStaff: def.kind === "event-appearance",
      horseId, staffId, completeLabel: "Teljesítem", skipLabel: "Kihagyom",
      money: def.eventReward ?? 0, reputation: def.eventReputation ?? 0,
      fatigueCost: def.fatigue, xp: def.kind === "event-appearance" ? 14 : 0,
      createdAbsWeek: s.absWeek,
    };
  };

  test("ló-képesség esemény csak lovat kér, a ló képességei döntenek", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    for (const key of ABILITY_KEYS) horse.abilities[key] = 90;
    horse.fatigue = 0;
    const event = craftedEvent(s, "archery", horse.id);
    expect(event.needsStaff).toBe(false);
    expect(eventHorseOutlook(event, horse)!.chance).toBeGreaterThan(0.9);
    const money0 = s.money;
    const result = applyRandomEvent(s, event);
    expect(result).toContain("Lovasíjászat");
    expect(s.money).toBeGreaterThan(money0);
    expect(horse.disciplineXp["archery"]).toBeUndefined();
  });

  test("megjelenéses esemény: képesség nélkül is garantált a díj", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    for (const key of ABILITY_KEYS) horse.abilities[key] = 5;
    horse.fatigue = 80;
    const event = craftedEvent(s, "circus", horse.id, player(s).id);
    expect(event.needsStaff).toBe(true);
    const money0 = s.money;
    const xp0 = player(s).xp;
    applyRandomEvent(s, event);
    expect(s.money).toBe(money0 + 450);
    expect(player(s).xp).toBeGreaterThan(xp0);
  });

  test("rendőrségi vizsga: pénzdíj helyett 1,5× vételi ajánlat", () => {
    const s = fresh();
    const horse = s.horses[0]!;
    for (const key of ABILITY_KEYS) horse.abilities[key] = 90;
    horse.fatigue = 0;
    const expected = Math.round(marketValue(horse) * 1.5 / 10) * 10;
    const money0 = s.money;
    const result = applyRandomEvent(s, craftedEvent(s, "police", horse.id));
    expect(result).toContain("vételi ajánlatot");
    expect(s.money).toBe(money0);
    const listing = s.saleListings.find((l) => l.horseId === horse.id)!;
    expect(listing.offers[0]!.amount).toBe(expected);
    const accepted = acceptSaleOffer(s, listing.id, listing.offers[0]!.id);
    expect(accepted.startsWith("!")).toBe(false);
    expect(s.money).toBe(money0 + expected);
    expect(s.horses.find((h) => h.id === horse.id)).toBeUndefined();
  });

  test("szakági edzésen a lovas is jártasságot szerez", () => {
    const s = fresh();
    s.pens.bigpen = { mode: "discipline", ability: "speed", discipline: "sprint", intensity: 2 };
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, s.horses[0]!.id)).toBeNull();
    const horseXp0 = s.horses[0]!.disciplineXp["sprint"] ?? 0;
    const riderXp0 = player(s).disciplineXp["sprint"] ?? 0;
    const after = resolveWeek(s).state;
    expect(after.horses[0]!.disciplineXp["sprint"]).toBeGreaterThan(horseXp0);
    expect(player(after).disciplineXp["sprint"]).toBeGreaterThan(riderXp0);
  });

  test("Ranch versatility verseny az összetevő szakágakat fejleszti", () => {
    const s = fresh();
    s.reputation = 120;
    const comp = makeCompetition("versatility", 1, s.reputation);
    s.competitions = [comp];
    s.entries = [];
    expect(placeEntryHorse(s, comp.id, 0, s.horses[0]!.id)).toBeNull();
    expect(placeEntryStaff(s, comp.id, 0, player(s).id)).toBeNull();
    const before = { ...s.horses[0]!.disciplineXp };
    const after = resolveWeek(s).state;
    for (const key of ["reining", "cutting", "cowhorse", "trail"]) {
      expect(after.horses[0]!.disciplineXp[key]).toBeGreaterThan(before[key] ?? 0);
      expect(player(after).disciplineXp[key]).toBeGreaterThan(0);
    }
    expect(after.horses[0]!.disciplineXp["versatility"]).toBeUndefined();
  });

  test("helyi versenyen Rusty győzelmi esélye százalékban is látszik", () => {
    const s = newGame();
    const comp = makeCompetition("barrel", 1, s.reputation);
    const outlook = competitionOutlook(s, comp, s.horses[0]!, player(s));
    expect(outlook.winChance).toBeGreaterThan(0.03);
    expect(outlook.winChance).toBeLessThan(0.85);
    expect(outlook.label.length).toBeGreaterThan(0);
  });
});

describe("ismert potenciálsáv és megismerési pontok (v12)", () => {
  const controlledHorse = () => {
    const horse = generateHorse("Próba");
    for (const key of ABILITY_KEYS) {
      horse.abilities[key] = 40;
      horse.potential[key] = 90;
      horse.knownPotentialMin[key] = 40;
      horse.knownPotentialMax[key] = 100;
    }
    horse.fatigue = 0;
    return horse;
  };
  const controlledState = () => {
    const s = fresh();
    const horse = controlledHorse();
    s.horses = [horse];
    s.horseTasks = [];
    s.staffTasks = [];
    s.entries = [];
    return { s, horse };
  };

  test("Jack kezdő lóismerete 3, ezért először három kategória látszik", () => {
    const s = newGame();
    expect(DEFAULT_PROTAGONIST.skills.knowledge).toBe(3);
    expect(player(s).skills.knowledge).toBe(3);
    expect(bestKnowledge(s)).toBe(3);
    expect(estimateAbility(50, bestKnowledge(s)).kind).toBe("category");
    for (const key of ABILITY_KEYS) {
      expect(s.horses[0]!.knownPotentialMin[key]).toBe(s.horses[0]!.abilities[key]);
      expect(s.horses[0]!.knownPotentialMax[key]).toBe(100);
    }
  });

  test("ismeretlen ló és csikó sávja aktuális érték–100", () => {
    const horse = generateHorse("Ismeretlen");
    const foal = breedFoal(generateHorse("Mén"), generateHorse("Kanca"), []);
    for (const candidate of [horse, foal]) {
      for (const key of ABILITY_KEYS) {
        expect(candidate.knownPotentialMin[key]).toBe(candidate.abilities[key]);
        expect(candidate.knownPotentialMax[key]).toBe(100);
      }
    }
  });

  test("elosztások és lóismeret-szorzó a specifikáció szerint", () => {
    // Egy EGYSÉG = 10 megismerési pont: verseny 1, képességedzés 1,5,
    // szakági edzés és felügyelt regeneráció 0,5–0,5 egység.
    expect(CONFIG.potentialDiscovery).toEqual({
      unit: 10,
      competition: 10,
      abilityTraining: 15,
      disciplineTraining: 5,
      regeneration: 5,
      knowledgeBase: 0.6,
      knowledgePerLevel: 0.1,
    });
    expect(potentialDiscoveryMultiplier(1)).toBeCloseTo(0.7);
    expect(potentialDiscoveryMultiplier(3)).toBeCloseTo(0.9);
    expect(potentialDiscoveryMultiplier(4)).toBeCloseTo(1);
    expect(potentialDiscoveryMultiplier(10)).toBeCloseTo(1.6);

    expect(SECONDARY_ABILITIES).toEqual({
      speed: ["acceleration", "stamina"],
      acceleration: ["speed", "strength"],
      stamina: ["speed", "discipline"],
      strength: ["stamina", "courage"],
      agility: ["acceleration", "discipline"],
      discipline: ["agility", "courage"],
      courage: ["agility", "strength"],
    });
    const ability = abilityTrainingDiscoveryWeights("speed");
    expect(ability.speed).toBeCloseTo(0.7);
    expect(ability.acceleration).toBeCloseTo(0.15);
    expect(ability.stamina).toBeCloseTo(0.15);
    expect(ABILITY_KEYS.reduce((sum, key) => sum + ability[key], 0)).toBeCloseTo(1);

    const galopp = disciplineDiscoveryWeights("galopp");
    expect(galopp.speed).toBeCloseTo(0.7 * 0.4 + 0.3 / 7);
    expect(galopp.agility).toBeCloseTo(0.3 / 7);
    expect(ABILITY_KEYS.reduce((sum, key) => sum + galopp[key], 0)).toBeCloseTo(1);

    const regen = regenerationDiscoveryWeights();
    expect(regen.stamina).toBeCloseTo(0.5);
    expect(regen.discipline).toBeCloseTo(0.3);
    expect(regen.courage).toBeCloseTo(0.2);
    expect(ABILITY_KEYS.reduce((sum, key) => sum + regen[key], 0)).toBeCloseTo(1);
  });

  test("egy pont egy képességponttal szűkít, a tényleges potenciálon túl nem lép", () => {
    const horse = controlledHorse();
    horse.potential.speed = 70;
    expect(applyPotentialDiscovery(horse, { speed: 1 }, 10, 4)).toBeCloseTo(10);
    expect(horse.knownPotentialMin.speed).toBeCloseTo(45);
    expect(horse.knownPotentialMax.speed).toBeCloseTo(95);

    // Ha a minimum oldala hamar eléri a potenciált, a maradék a maximumot szűkíti.
    horse.abilities.speed = 40;
    horse.potential.speed = 42;
    horse.knownPotentialMin.speed = 40;
    horse.knownPotentialMax.speed = 100;
    applyPotentialDiscovery(horse, { speed: 1 }, 10, 4);
    expect(horse.knownPotentialMin.speed).toBeCloseTo(42);
    expect(horse.knownPotentialMax.speed).toBeCloseTo(92);

    // Elég ponttal a sáv pontosan a tényleges potenciálra zárul.
    horse.potential.speed = 70;
    horse.knownPotentialMin.speed = 65;
    horse.knownPotentialMax.speed = 75;
    applyPotentialDiscovery(horse, { speed: 1 }, 20, 4);
    expect(horse.knownPotentialMin.speed).toBe(70);
    expect(horse.knownPotentialMax.speed).toBe(70);
  });

  test("képességedzés 1,5 egység = 15 pontot ad a beosztott ember szorzójával", () => {
    const { s } = controlledState();
    player(s).skills.knowledge = 10; // 1,6× szorzó
    s.pens.bigpen = { mode: "ability", ability: "speed", discipline: "galopp", intensity: 2 };
    expect(assignStaff(s, "bigpen", 0, player(s).id)).toBeNull();
    expect(assignHorse(s, "bigpen", 0, s.horses[0]!.id)).toBeNull();
    const horse = resolveWeek(s).state.horses[0]!;
    // Sebesség: 15 × 1,6 × 70% = 16,8 pont, fele a maximumot csökkenti.
    expect(horse.knownPotentialMax.speed).toBeCloseTo(91.6);
    // Másodlagosok: 15 × 1,6 × 15% = 3,6 pont.
    expect(horse.knownPotentialMin.acceleration).toBeCloseTo(41.8);
    expect(horse.knownPotentialMax.acceleration).toBeCloseTo(98.2);
    expect(horse.knownPotentialMin.stamina).toBeCloseTo(41.8);
    expect(horse.knownPotentialMax.stamina).toBeCloseTo(98.2);
    expect(horse.knownPotentialMin.strength).toBe(40);
    expect(horse.knownPotentialMax.strength).toBe(100);
  });

  test("szakági edzés 0,5 egység = 5, verseny 1 egység = 10 pontot ad szakági elosztással", () => {
    const training = controlledState();
    player(training.s).skills.knowledge = 4; // 1,0× szorzó
    training.s.pens.bigpen = {
      mode: "discipline", ability: "speed", discipline: "galopp", intensity: 2,
    };
    expect(assignStaff(training.s, "bigpen", 0, player(training.s).id)).toBeNull();
    expect(assignHorse(training.s, "bigpen", 0, training.horse.id)).toBeNull();
    const trained = resolveWeek(training.s).state.horses[0]!;
    const speedWeight = 0.7 * 0.4 + 0.3 / 7;
    expect(trained.knownPotentialMax.speed)
      .toBeCloseTo(100 - 5 * speedWeight / 2);
    expect(trained.knownPotentialMax.agility)
      .toBeCloseTo(100 - 5 * (0.3 / 7) / 2);

    const racing = controlledState();
    player(racing.s).skills.knowledge = 4;
    const comp = makeCompetition("galopp", 1, racing.s.reputation);
    racing.s.competitions = [comp];
    expect(placeEntryHorse(racing.s, comp.id, 0, racing.horse.id)).toBeNull();
    expect(placeEntryStaff(racing.s, comp.id, 0, player(racing.s).id)).toBeNull();
    const raced = resolveWeek(racing.s).state.horses[0]!;
    expect(raced.knownPotentialMax.speed)
      .toBeCloseTo(100 - 10 * speedWeight / 2);
    expect(raced.knownPotentialMax.agility)
      .toBeCloseTo(100 - 10 * (0.3 / 7) / 2);
  });

  test("felügyelt regeneráció 0,5 egység = 5 pontot ad 5:3:2 elosztással, felügyelet nélkül nem", () => {
    const supervised = controlledState();
    supervised.s.buildings.regen = 1;
    supervised.horse.fatigue = 80;
    player(supervised.s).skills.knowledge = 4;
    expect(assignStaff(supervised.s, "regen", 0, player(supervised.s).id)).toBeNull();
    expect(assignHorse(supervised.s, "regen", 0, supervised.horse.id)).toBeNull();
    const horse = resolveWeek(supervised.s).state.horses[0]!;
    expect(horse.knownPotentialMin.stamina).toBeCloseTo(41.25);
    expect(horse.knownPotentialMax.stamina).toBeCloseTo(98.75);
    expect(horse.knownPotentialMin.discipline).toBeCloseTo(40.75);
    expect(horse.knownPotentialMax.discipline).toBeCloseTo(99.25);
    expect(horse.knownPotentialMin.courage).toBeCloseTo(40.5);
    expect(horse.knownPotentialMax.courage).toBeCloseTo(99.5);
    expect(horse.knownPotentialMin.speed).toBe(40);
    expect(horse.knownPotentialMax.speed).toBe(100);

    const unsupervised = controlledState();
    unsupervised.s.buildings.regen = 1;
    unsupervised.horse.fatigue = 80;
    expect(assignHorse(unsupervised.s, "regen", 0, unsupervised.horse.id)).toBeNull();
    const rested = resolveWeek(unsupervised.s).state.horses[0]!;
    for (const key of ABILITY_KEYS) {
      expect(rested.knownPotentialMin[key]).toBe(40);
      expect(rested.knownPotentialMax[key]).toBe(100);
    }
  });

  test("v11 mentés v12-re migrál ismeretlen potenciálsávval és Jack-korrekcióval", () => {
    const raw = structuredClone(newGame()) as unknown as Record<string, unknown>;
    raw.version = 11;
    const horses = raw.horses as Record<string, unknown>[];
    delete horses[0]!.knownPotentialMin;
    delete horses[0]!.knownPotentialMax;
    const staff = raw.staff as { skills: Record<string, number> }[];
    staff[0]!.skills.knowledge = 4;
    const migrated = migrateSave(raw)!;
    expect(migrated.version).toBe(12);
    expect(player(migrated).skills.knowledge).toBe(3);
    for (const key of ABILITY_KEYS) {
      expect(migrated.horses[0]!.knownPotentialMin[key])
        .toBe(migrated.horses[0]!.abilities[key]);
      expect(migrated.horses[0]!.knownPotentialMax[key]).toBe(100);
    }

    const developedRaw = structuredClone(newGame()) as unknown as Record<string, unknown>;
    developedRaw.version = 11;
    const developedStaff = developedRaw.staff as { skills: Record<string, number> }[];
    developedStaff[0]!.skills.knowledge = 6;
    expect(player(migrateSave(developedRaw)!).skills.knowledge).toBe(6);
  });
});

describe("szabályrendszer és matek szöveges fájlja", () => {
  test("tartalmazza a magyarázatot, a képleteket, a táblázatokat és a paraméterjegyzéket", () => {
    const text = rulesTextExport();
    expect(text).toContain("MIÉRT CSAK HELYI VERSENY VOLT A 24. FEJEZETIG");
    expect(text).toContain("A 24. FEJEZET HIBÁJA");
    expect(text).toContain("megyei 25, állami 80, regionális 150, országos");
    expect(text).toContain("400 pont");
    expect(text).toContain("GYŐZELMI FELTÉTEL SZAKÁGANKÉNT");
    expect(text).toContain("megyei galopp csak megnyert helyi");
    expect(text).toContain("ISMERT POTENCIÁLSÁV");
    expect(text).toContain("nulla csillag nincs");
    expect(text).toContain("szorzó = 0,6 + 0,1 × Lóismeret");
    expect(text).toContain("Képességedzés másodlagos képességei");
    expect(text).toContain("Jack kezdő lóismerete");
    expect(text).toContain("Végső pontszám = alap pontszám × (1 − fáradtság / 200)");
    expect(text).toContain("Hírnév = helyezési alap × presztízsszint");
    expect(text).toContain("SZERKESZTHETŐ PARAMÉTERJEGYZÉK");
    expect(text).toContain("Saját érték / megjegyzés:");
    expect(text).toContain("client/src/game.ts — REPUTATION_LEVELS");
    for (const discipline of DISCIPLINES) {
      expect(text).toContain(discipline.label);
    }
    for (const building of Object.values(BUILDINGS)) {
      expect(text).toContain(building.label);
    }
    for (const chapter of STORY_CHAPTERS) {
      expect(text).toContain(`${chapter.label} — ${chapter.title}`);
      expect(text).toContain(`Küldetés: ${chapter.objective}`);
    }
    expect(text.length).toBeGreaterThan(50_000);
  });
});
