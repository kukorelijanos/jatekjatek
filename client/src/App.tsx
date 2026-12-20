import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api } from "./api";
import ranchImg from "./assets/ranch-autumn.webp";
import {
Award, BedDouble, BookOpen, CalendarDays, ChevronLeft, ChevronRight, ChevronsRight, Church, Coins, Crown,
Dna, FastForward, Fence, Flag, Flower2, Heart, House, Landmark, Leaf, ListChecks, Lock,
Medal, Megaphone, Moon, Newspaper, Pause, Play, Plus, Settings, Snowflake, Star, Sun, Trophy,
Warehouse, X
} from "lucide-react";
import stableImg from "./assets/stable.webp";
import horsesImg from "./assets/horses.webp";
import staffMenImg from "./assets/staff-men.webp";
import staffWomenImg from "./assets/staff-women.webp";
import {
ABILITIES, ASSIGN_BUILDING_LABELS, BUILDINGS, CONFIG, DEFAULT_PROTAGONIST,
DISCIPLINE_LEVELS, OFFICIAL_DISCIPLINES, TRAINABLE_DISCIPLINES, MONTHS, PRESTIGE_LEVELS, PRIZE_SHARES, REPUTATION_LEVELS, STAFF_SKILLS,
abilityLabel, acceptSaleOffer, advanceStory, applyRandomEvent, arrivedOffers, assignHorse, assignStaff,
bestKnowledge, breedLabel, breedingFeeFor, breedingStatus, buildingSlots, bunkCapacity,
buyerPriceFor, calendarWeeks, clearEntrySlot, clearHorseTask, clearStaffTask, competitionOutlook,
competitionRequiredRepLevel, competitionUnlocked, competitionWinRequirementMet, completeStoryScene, currentStoryChapter, dateLabel, disciplineDef, disciplineLabel,
disciplineLevel, disciplineTierWinCount, effectiveDisciplineXp, employeeCount, entryOfHorse, estimateAbility,
eventHorseOutlook, expertHint, fatigueLabel,
fireStaff, fitnessOf, freeStablePlaces, generateRandomEvent, getRngState, hireCandidate,
highestUnlockedCompetitionTier, horseSlotActive, horseTaskLabel, horseTaskOf, instantSellHorse, instantSellPrice,
isAutoResting, isGroupedBuilding, knowledgeReveal, listHorseForSale, listingOfHorse,
lovardaIncomeFor, markStoryFlag, marketValue, migrateSave, newGame, nextReputationLevel, occupantHorse,
occupantStaff, placeEntryHorse, placeEntryStaff, postJobAd, prestigeDef, prestigeLabel,
regenCapacity, regenFatigueFor, regenSupervisorSlots, rejectCandidate, rejectSaleOffer, removeEntryHorse,
removeEntryStaff, reputationGainForPlace, reputationLevel, reservedPlaces, resolveWeek, salaryForStaff, seasonOf,
sellHorse, setAutoRestSettings, setRngSeed, skillPointCost, skipRandomEvent, staffSalary, storyLockMessage, storyNeedsAdvance, storyProgressLabel,
staffTaskLabel, stableCapacity, trainingPreviewLabel, upgradeCost, validateHorseAssignment,
validateStaffAssignment, weeklyForecast, withdrawJobAd, withdrawSaleListing, xpForLevel,
type AbilityKey, type AssignBuilding, type BuildingKey, type Competition,
type GameState, type Horse, type RandomEvent, type Staff, type WeekReport
} from "./game";
import { STORY_CHAPTERS, STORY_CHARACTERS, STORY_SCENE_INDEX, storyTextExport } from "./story";
import { rulesTextExport } from "./rules";
import { StoryCredits, StoryDialogue, StoryPortrait } from "./StoryDialogue";

type Screen =
  | "ranch" | "stable" | "bunkhouse" | "pen" | "regen" | "breeding" | "lovarda"
  | "house" | "newspaper" | "calendar" | "town";
type HouseTab = "buildings" | "rest" | "finance" | "reputation" | "trophy" | "story";
type PenBuilding = "bigpen" | "smallpen1" | "smallpen2";
interface DragState { kind: "horse" | "staff"; id: string; x: number; y: number }
interface PickState { kind: "horse" | "staff"; id: string }

const fmt = (n: number) => `${Math.round(n).toLocaleString("hu-HU")} $`;
const SPEED_LABELS = ["Szünet", "Normál", "Kétszeres", "Négyszeres"];
const MONTH_SHORT = ["JAN", "FEB", "MÁR", "ÁPR", "MÁJ", "JÚN", "JÚL", "AUG", "SZE", "OKT", "NOV", "DEC"];

function Portrait({ sheet, index, size, round, alt, framed }: {
  sheet: "horse" | "staff"; index: number; size: number; round?: boolean; alt: string; framed?: boolean;
}) {
  // Lovak: 3×3-as lap. Emberek: két külön 4×4-es lap — férfiak 0–15
  // (0 = Jack), nők 16–31 — egyszerű, kis méretben is olvasható arcokkal.
  const isWoman = sheet === "staff" && index >= 16;
  const cell = sheet === "horse" ? index : isWoman ? index - 16 : index;
  const grid = sheet === "horse" ? 3 : 4;
  const col = ((cell % grid) + grid) % grid;
  const row = Math.floor(cell / grid) % grid;
  const img = sheet === "horse" ? horsesImg : isWoman ? staffWomenImg : staffMenImg;
  return (
    <span
      role="img" aria-label={alt} className={`inline-block shrink-0 ${framed ? "gold-frame" : ""}`}
      style={{
        width: size, height: size,
        borderRadius: round ? "50%" : 6,
        backgroundImage: `url(${img})`,
        backgroundSize: `${grid * 100}% ${grid * 100}%`,
        backgroundPosition: `${(col / (grid - 1)) * 100}% ${(row / (grid - 1)) * 100}%`,
        border: "2.5px solid #b98a35",
        boxShadow: "inset 0 0 0 2px rgba(255,248,225,0.55), 0 2px 6px rgba(0,0,0,0.45)",
      }}
    />
  );
}

/** Szakági kiképzettség listája lónak és lovasnak: csak a hivatalos
 *  versenyszámok — Ranch versatility esetén a négy összetevő átlaga. */
function DisciplineLevels({ xp }: { xp: Record<string, number> | undefined }) {
  return (
    <div className="mt-1 grid gap-x-6 gap-y-1 sm:grid-cols-2">
      {OFFICIAL_DISCIPLINES
        .filter((d) => effectiveDisciplineXp(xp, d.key) > 0 || d.category === "regular")
        .map((disc) => {
          const lvl = disciplineLevel(effectiveDisciplineXp(xp, disc.key));
          return (
            <div key={disc.key} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {disc.label}
                {disc.kind === "composite" && (
                  <span className="block text-[11px] italic text-[#5f4127]">
                    Reining, Cutting, Working cow horse és Trail átlaga
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1" aria-label={`${disc.label}: ${DISCIPLINE_LEVELS[lvl]}`}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} className="inline-block h-2.5 w-3.5 rounded-sm border border-[#8a6a3b]"
                    style={{ background: i <= lvl && lvl > 0 ? "#8a3b26" : i === 0 && lvl === 0 ? "#d9c08d" : "#e0cb9e" }} />
                ))}
                <span className="ml-1 w-24 font-semibold">{DISCIPLINE_LEVELS[lvl]}</span>
              </span>
            </div>
          );
        })}
    </div>
  );
}

function FatigueBar({ fatigue, width = 90 }: { fatigue: number; width?: number }) {
  // Erőnlét = 100 − fáradtság; a zöld kitöltés arányosan mutatja.
  const fitness = Math.max(0, Math.min(100, 100 - fatigue));
  return (
    <span className="inline-flex items-center gap-1.5" title={`Erőnlét: ${Math.round(fitness)}% (${fatigueLabel(fatigue)})`}>
      <span className="inline-block h-2.5 overflow-hidden rounded-sm border border-[#8a6a3b] bg-[#2e2a24]" style={{ width }}>
        <span className="block h-full" style={{ width: `${fitness}%`, background: "#5c8a3c" }} />
      </span>
      <span className="text-xs font-semibold">{Math.round(fitness)}%</span>
    </span>
  );
}

/**
 * Becslés a farm legjobb lóismerete szerint. Pontos szám soha nem látszik:
 * a kitöltött jelölés a jelenlegi érték, a bordó keret az ismert lehetséges
 * potenciálsáv (ismert minimum–maximum) ugyanabban a becslési rendszerben.
 */
function EstimateView({ value, knownPotentialMin, knownPotentialMax, knowledge, compact = false }: {
  value: number;
  knownPotentialMin: number;
  knownPotentialMax: number;
  knowledge: number;
  compact?: boolean;
}) {
  const est = estimateAbility(value, knowledge);
  const minEst = estimateAbility(knownPotentialMin, knowledge);
  const maxEst = estimateAbility(knownPotentialMax, knowledge);
  const burgundy = "#6d1220";

  if (est.kind === "category" && minEst.kind === "category" && maxEst.kind === "category") {
    const colors = ["#2f5d33", "#5c8a3c", "#9bc53d"];
    const potentialLabel = minEst.tier === maxEst.tier
      ? minEst.label
      : `${minEst.label}–${maxEst.label}`;
    const label = `Jelenlegi becslés: ${est.label}; ismert lehetséges potenciál: ${potentialLabel}`;
    return (
      <span className="inline-flex flex-wrap items-center justify-end gap-1.5" aria-label={label} title={label}>
        <span className="flex gap-0.5" aria-hidden>
          {[0, 1, 2].map((i) => {
            const inPotential = i >= minEst.tier && i <= maxEst.tier;
            return (
              <span
                key={i}
                className={`inline-block rounded-sm ${compact ? "h-2.5 w-4" : "h-3 w-5"}`}
                style={{
                  background: i <= est.tier ? colors[est.tier] : inPotential ? "#fff7df" : "#e0cb9e",
                  border: `${inPotential ? 2 : 1}px solid ${inPotential ? burgundy : "#8a6a3b"}`,
                  boxShadow: inPotential ? `inset 0 0 0 1px rgba(109,18,32,0.25)` : undefined,
                }}
              />
            );
          })}
        </span>
        <span className="font-semibold" style={{ color: colors[est.tier] }}>{est.label}</span>
      </span>
    );
  }

  if (est.kind === "stars" && minEst.kind === "stars" && maxEst.kind === "stars") {
    const potentialLabel = minEst.stars === maxEst.stars
      ? `${minEst.stars} csillag`
      : `${minEst.stars}–${maxEst.stars} csillag`;
    const label = `Jelenlegi becslés: ${est.stars} csillag az 5-ből; ismert lehetséges potenciál: ${potentialLabel}`;
    return (
      <span aria-label={label} title={label} className="inline-flex items-center gap-1 leading-none">
        <span aria-hidden className="inline-flex items-center">
          {[1, 2, 3, 4, 5].map((i) => {
            const filled = i <= est.stars;
            const inPotential = i >= minEst.stars && i <= maxEst.stars;
            return (
              <span
                key={i}
                className={`inline-block text-center font-bold leading-none ${compact ? "w-[18px] text-[19px]" : "w-[21px] text-[22px]"}`}
                style={{
                  color: filled ? "#d98a00" : inPotential ? burgundy : "#c9b184",
                  WebkitTextStroke: filled && inPotential ? `1.2px ${burgundy}` : undefined,
                  textShadow: filled
                    ? "0 1px 1px rgba(90,50,0,0.45)"
                    : inPotential ? "0 0 1px rgba(109,18,32,0.45)" : undefined,
                }}
              >
                {filled ? "★" : "☆"}
              </span>
            );
          })}
        </span>
        <span className="text-xs font-bold text-[#6e4423]" aria-hidden>{est.stars}/5</span>
      </span>
    );
  }

  if (est.kind === "scale" && minEst.kind === "scale" && maxEst.kind === "scale") {
    const potentialLabel = minEst.value === maxEst.value
      ? `${minEst.value}/10`
      : `${minEst.value}–${maxEst.value}/10`;
    const label = `Jelenlegi becslés: ${est.value} a 10-ből; ismert lehetséges potenciál: ${potentialLabel}`;
    return (
      <span className="inline-flex flex-wrap items-center justify-end gap-1" aria-label={label} title={label}>
        <span className="flex gap-[2px]" aria-hidden>
          {Array.from({ length: 10 }, (_, i) => {
            const rank = i + 1;
            const inPotential = rank >= minEst.value && rank <= maxEst.value;
            return (
              <span
                key={i}
                className={`inline-block h-3 rounded-sm ${compact ? "w-[5px]" : "w-[6px]"}`}
                style={{
                  background: rank <= est.value ? "#5c8a3c" : inPotential ? "#fff7df" : "#e0cb9e",
                  border: `${inPotential ? 1.5 : 1}px solid ${inPotential ? burgundy : "#8a6a3b"}`,
                  boxShadow: inPotential ? `inset 0 0 0 1px rgba(109,18,32,0.22)` : undefined,
                }}
              />
            );
          })}
        </span>
        <span className="text-xs font-bold" aria-hidden>{est.value}/10</span>
        {!compact && (
          <span className="text-[11px] font-bold" style={{ color: burgundy }} aria-hidden>
            pot. {potentialLabel}
          </span>
        )}
      </span>
    );
  }

  return null;
}

function HatIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="opacity-70">
      <ellipse cx="12" cy="16.5" rx="10" ry="3" fill="#6e4423" />
      <path d="M7 16c0-4.5 2-8 5-8s5 3.5 5 8c-3 1.2-7 1.2-10 0z" fill="#8a5a2b" />
      <path d="M7.2 14.6c3 1.1 6.6 1.1 9.6 0l.2 1.4c-3 1.2-7 1.2-10 0z" fill="#8a3b26" />
    </svg>
  );
}

/** Trófea megjelenése presztízsszint szerint: formájában és anyagában is eltér
 *  (kék rozetta → bronz plakett → bronzserleg → ezüstserleg → arany szobor). */
function TrophyVisual({ tier, discipline, size = 44 }: {
  tier: number; discipline?: string; size?: number;
}) {
  const def = prestigeDef(tier);
  const styles: Record<number, { background: string; color: string }> = {
    1: { background: "radial-gradient(circle at 35% 30%, #7fb2e0, #2c5f8a 72%)", color: "#eaf3ff" },
    2: { background: "linear-gradient(180deg, #8a5a2b, #54350f)", color: "#e8b07d" },
    3: { background: "radial-gradient(circle at 35% 30%, #d99a5c, #9a5a2e 72%)", color: "#fff0dd" },
    4: { background: "radial-gradient(circle at 35% 30%, #f2f2f2, #8d99a6 72%)", color: "#3c4a57" },
    5: { background: "radial-gradient(circle at 35% 30%, #ffe9a8, #c19a3d 60%, #8a6a1f 85%)", color: "#5c430c" },
  };
  const style = styles[def.tier] ?? styles[1]!;
  const Icon = def.tier === 1 ? Award : def.tier === 2 ? Medal : def.tier === 5 ? Landmark : Trophy;
  return (
    <span
      role="img"
      aria-label={`${def.trophyDesc} (${prestigeLabel(def.tier)})`}
      title={`${def.trophyDesc} — ${prestigeLabel(def.tier)}`}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{
        width: size, height: size,
        borderRadius: def.tier === 2 || def.tier === 5 ? 8 : "50%",
        background: style.background, color: style.color,
        border: "2px solid #7a5a30",
        boxShadow: "inset 0 1px 3px rgba(255,248,225,0.65), 0 3px 8px rgba(40,20,4,0.5)",
      }}
    >
      <Icon size={Math.round(size * 0.52)} aria-hidden />
      {discipline && (
        <span
          aria-hidden
          className="absolute -bottom-1 -right-1 flex h-[18px] w-[18px] items-center justify-center rounded-full border border-[#7a5a30] bg-[#f4ead2] text-[10px] leading-none text-[#6e4423] shadow"
        >
          {disciplineDef(discipline).icon}
        </span>
      )}
    </span>
  );
}

function ScreenTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-4">
      <h2 className="font-display text-2xl">{children}</h2>
      {sub && <p className="mt-0.5 italic text-[#5f4127]">{sub}</p>}
    </div>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const saved = useQuery({ queryKey: ["game", 1], queryFn: () => api.getGame({ slot: 1 }) });
  const [state, setState] = useState<GameState | null>(null);
  const [activeSlot, setActiveSlot] = useState(1);
  const [screen, setScreen] = useState<Screen>("ranch");
  const [penBuilding, setPenBuilding] = useState<PenBuilding>("bigpen");
  const [selectedHorseId, setSelectedHorseId] = useState<string | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [report, setReport] = useState<WeekReport | null>(null);
  const [openCompId, setOpenCompId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [financeOpen, setFinanceOpen] = useState(false);
  const [booted, setBooted] = useState(false);
  const [houseTab, setHouseTab] = useState<HouseTab>("buildings");
  const [newsTab, setNewsTab] = useState<"horses" | "staff" | "buyers" | "news">("horses");
  const [progress, setProgress] = useState(0);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "error">("saved");
  const [overview, setOverview] = useState(false);
  const [tabOverview, setTabOverview] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [grabbing, setGrabbing] = useState(false);
  const [pick, setPick] = useState<PickState | null>(null);
  const [notices, setNotices] = useState<{ id: number; text: string }[]>([]);
  // Történeti párbeszéd: a várakozó jelenet automatikusan indul (a játékidő
  // megáll alatta), de későbbre is tehető; a befejezett jelenetek a
  // tulajdonosi ház Történet füléről újranézhetők.
  const [dialogueSceneId, setDialogueSceneId] = useState<string | null>(null);
  const [replaySceneId, setReplaySceneId] = useState<string | null>(null);
  const [deferredSceneId, setDeferredSceneId] = useState<string | null>(null);
  const [objectiveMinimized, setObjectiveMinimized] = useState(false);
  // Fix képernyőméret: a játék felülete nem ugrál hétváltáskor, a
  // versenykártyák számától vagy nevezéstől — a méretet csak a játékos
  // változtathatja a beállításokban (70–130%), és megmarad betöltés után is.
  const [uiScale, setUiScale] = useState<number>(() => {
    try {
      const savedScale = Number(window.localStorage.getItem("rockridge-ui-scale"));
      return savedScale >= 0.7 && savedScale <= 1.3 ? savedScale : 1;
    } catch {
      return 1;
    }
  });
  const changeUiScale = useCallback((scale: number) => {
    const clamped = Math.min(1.3, Math.max(0.7, Math.round(scale * 20) / 20));
    setUiScale(clamped);
    try {
      window.localStorage.setItem("rockridge-ui-scale", String(clamped));
    } catch {
      // A méret ilyenkor csak erre a munkamenetre érvényes.
    }
  }, []);
  const loadedRef = useRef(false);
  const stateRef = useRef<GameState | null>(null);
  stateRef.current = state;
  const dragStartRef = useRef<{ kind: "horse" | "staff"; id: string; x: number; y: number } | null>(null);
  const suppressClickRef = useRef(0);
  const closingRef = useRef(false);
  const lastSpeedRef = useRef(1);
  const progressRef = useRef(0);
  const randomEventPlanRef = useRef<{ absWeek: number; at: number | null }>({ absWeek: -1, at: null });

  const saveMutation = useMutation({
    mutationFn: (args: { slot: number; stateJson: string }) => api.saveGame(args),
    onSuccess: () => {
      setSaveStatus("saved");
      void queryClient.invalidateQueries({ queryKey: ["saves"] });
    },
    onError: () => setSaveStatus("error"),
  });
  useEffect(() => {
    if (loadedRef.current || saved.isPending) return;
    loadedRef.current = true;
    let initial: GameState | null = null;
    if (saved.data?.stateJson) {
      try {
        initial = migrateSave(JSON.parse(saved.data.stateJson) as unknown);
      } catch { initial = null; }
    }
    if (initial) {
      setRngSeed(initial.rngState);
      setState(initial);
    } else {
      // Üres mentési helyen azonnal új játék indul az előre definiált
      // főszereplővel — karakteralkotás nincs.
      const game = newGame();
      setRngSeed(game.rngState);
      setState(game);
    }
    setBooted(true);
  }, [saved.isPending, saved.data]);

  // Automatikus mentés minden módosítás után az aktív mentési helyre.
  useEffect(() => {
    if (!state || !loadedRef.current) return;
    setSaveStatus("saving");
    const timer = setTimeout(
      () => saveMutation.mutate({ slot: activeSlot, stateJson: JSON.stringify(state) }),
      500,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, activeSlot]);

  const showNotice = useCallback((text: string) => {
    setNotice(text);
    const id = Date.now() + Math.random();
    setNotices((list) => [...list.slice(-3), { id, text }]);
    window.setTimeout(() => {
      setNotices((list) => list.filter((n) => n.id !== id));
      setNotice((n) => (n === text ? "" : n));
    }, 6500);
  }, []);

  /** Állapotmódosítás: a függvény üzenetet ad vissza; a „!” kezdetű hiba, ilyenkor nincs változás. */
  const transact = useCallback((fn: (draft: GameState) => string | null | void) => {
    const current = stateRef.current;
    if (!current) return;
    const draft = structuredClone(current);
    const result = fn(draft);
    if (typeof result === "string" && result.startsWith("!")) {
      showNotice(result.slice(1));
      return;
    }
    draft.rngState = getRngState();
    setState(draft);
    if (result) showNotice(result);
  }, [showNotice]);

  const closeWeek = useCallback(() => {
    const current = stateRef.current;
    if (!current || closingRef.current) return;
    closingRef.current = true;
    const { state: next, report: weekReport } = resolveWeek(current);
    setState(next);
    // Nincs kötelező heti jelentés: eredményablak csak akkor nyílik, ha a
    // játékos indult versenyen; a többi történés rövid értesítésként jelenik meg.
    if (weekReport.races.length > 0) setReport(weekReport);
    weekReport.lines.slice(0, 4).forEach((line, i) => {
      window.setTimeout(() => showNotice(line), i * 350);
    });
    progressRef.current = 0;
    setProgress(0);
    setOpenCompId(null);
    setPick(null);
    window.setTimeout(() => { closingRef.current = false; }, 300);
  }, [showNotice]);

  const randomEvent = state?.randomEvent ?? null;
  const pendingSceneId = state?.story.pendingScenes[0] ?? null;
  const pendingScene = pendingSceneId ? STORY_SCENE_INDEX[pendingSceneId]?.scene ?? null : null;
  const creditsOpen = Boolean(state?.story.finished && !state.story.creditsSeen
    && state.story.pendingScenes.length === 0 && !replaySceneId);
  const dialogueOpen = Boolean(dialogueSceneId || replaySceneId || creditsOpen);
  // Automatikus szünet: minden fontos interakció megállítja az időt
  // (portré megfogása, épület-/ló-/alkalmazotti adatlap, naptár, újság,
  // nevezési ablak, versenyeredmény, véletlenszerű esemény, beállítások).
  // Bezáráskor az eredeti sebesség áll vissza; kézi szünetet nem old fel.
  const modalOpen = Boolean(
    report || settingsOpen || financeOpen || openCompId || randomEvent || dialogueOpen
    || screen !== "ranch" || drag || grabbing,
  );
  useEffect(() => {
    if (!state || state.speed === 0 || modalOpen) return;
    const seconds = CONFIG.speedSecondsPerWeek[state.speed] ?? 5;
    let last = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const elapsed = (now - last) / 1000;
      last = now;
      const current = stateRef.current;
      if (!current) return;
      // Véletlenszerű esemény időzítése a játékbeli idő alapján: a hét egy
      // véletlen pillanatában, szünet alatt soha.
      if (randomEventPlanRef.current.absWeek !== current.absWeek) {
        randomEventPlanRef.current = {
          absWeek: current.absWeek,
          at: Math.random() < CONFIG.randomEventChancePerWeek
            ? 0.15 + Math.random() * 0.7
            : null,
        };
      }
      const next = progressRef.current + elapsed / seconds;
      const plan = randomEventPlanRef.current;
      if (plan.at !== null && progressRef.current < plan.at && next >= plan.at
        && !current.randomEvent) {
        progressRef.current = plan.at;
        plan.at = null;
        setProgress(progressRef.current);
        transact((d) => {
          if (!d.randomEvent) d.randomEvent = generateRandomEvent(d);
          return null;
        });
        return;
      }
      if (next >= 1) {
        progressRef.current = 0;
        setProgress(0);
        closeWeek();
        return;
      }
      progressRef.current = next;
      setProgress(next);
    }, 50);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.speed, modalOpen, closeWeek]);

  // Történet léptetése minden állapotváltozás után (vásárlás, felvétel,
  // építés, beosztás): ha a fejezetcél teljesült és nincs várakozó jelenet,
  // a fejezet lezárul és a következő jelenetei sorba állnak.
  useEffect(() => {
    if (!state || dialogueSceneId || replaySceneId) return;
    if (storyNeedsAdvance(state)) {
      transact((d) => {
        const messages = advanceStory(d);
        return messages[0] ?? null;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // A főistálló megnyitása történeti jelző (1. fejezet célja; Walter
  // visszatérése is az istállóban aktiválódik). A 17. fejezetben az
  // istállót a verseny befejezése UTÁN kell megnyitni, ezért a megnyitást
  // akkor is regisztrálni kell, ha a játékos korábban (a verseny előtt)
  // már járt bent: a viewedStable jelző önmagában nem zárhatja ki az
  // újraellenőrzést, különben a viewedStableAfterComp sosem áll be.
  useEffect(() => {
    if (screen !== "stable" || !state) return;
    const flags = state.story.flags;
    if (flags.viewedStable && flags.viewedStableAfterComp) return;
    // Ha már járt bent, de a küldetés felvétele óta még nem volt verseny,
    // nincs mit regisztrálni; a verseny után (totalStarts változása) vagy
    // az istálló újbóli megnyitásakor újra lefut ez a hatás.
    const startsSinceQuest = state.totalStarts - (state.story.baseline.totalStarts ?? state.totalStarts);
    if (flags.viewedStable && startsSinceQuest < 1) return;
    transact((d) => {
      const messages = markStoryFlag(d, "viewedStable");
      return messages[0] ?? null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, state?.story.flags.viewedStable, state?.story.flags.viewedStableAfterComp, state?.totalStarts]);

  // Rusty adatlapjának megnyitása a főistállóban (1. fejezet célja).
  useEffect(() => {
    if (screen !== "stable" || !state || state.story.flags.viewedRusty) return;
    const shown = state.horses.find((h) => h.id === selectedHorseId) ?? state.horses[0];
    if (shown?.name !== "Rusty") return;
    transact((d) => {
      const messages = markStoryFlag(d, "viewedRusty");
      return messages[0] ?? null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, selectedHorseId, state?.story.flags.viewedRusty]);

  // A tulajdonosi ház megnyitása történeti jelző (19., 37. és 47. fejezet).
  useEffect(() => {
    if (screen !== "house" || !state || state.story.flags.viewedHouse) return;
    transact((d) => {
      const messages = markStoryFlag(d, "viewedHouse");
      return messages[0] ?? null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, state?.story.flags.viewedHouse]);

  // Várakozó történeti jelenet automatikus indítása, amint nincs másik
  // megszakító ablak (versenyeredmény, véletlenszerű esemény, nevezés,
  // beállítások). Walter visszatérése csak az istálló megnyitásakor indul.
  useEffect(() => {
    if (!pendingSceneId || !pendingScene || replaySceneId) return;
    if (dialogueSceneId === pendingSceneId) return;
    if (report || randomEvent || settingsOpen || openCompId) return;
    if (deferredSceneId === pendingSceneId) return;
    if (pendingScene.trigger === "stable" && screen !== "stable") return;
    setDialogueSceneId(pendingSceneId);
  }, [pendingSceneId, pendingScene, replaySceneId, dialogueSceneId,
    report, randomEvent, settingsOpen, openCompId, deferredSceneId, screen]);

  const completeDialogue = useCallback((sceneId: string, choicesMade: number) => {
    setDialogueSceneId(null);
    setDeferredSceneId(null);
    transact((d) => {
      d.story.choicesMade += choicesMade;
      const messages = completeStoryScene(d, sceneId);
      return messages[0] ?? null;
    });
  }, [transact]);

  const continueStory = useCallback(() => {
    if (!pendingSceneId || !pendingScene) return;
    setDeferredSceneId(null);
    if (pendingScene.trigger === "stable" && screen !== "stable") {
      setScreen("stable");
      return;
    }
    setDialogueSceneId(pendingSceneId);
  }, [pendingSceneId, pendingScene, screen]);

  // TAB nyomva tartva: minden beosztási ablak; ESC: húzás megszakítása / bezárás.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (dialogueOpen) return; // a párbeszédablak kezeli a billentyűket
      if (e.key === "Tab" && screen === "ranch" && !modalOpen) {
        e.preventDefault();
        setTabOverview(true);
      }
      if (e.key === " " || e.code === "Space") {
        const target = e.target as HTMLElement | null;
        if (target && ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;
        e.preventDefault();
        if (!e.repeat) {
          transact((d) => {
            if (d.speed > 0) {
              lastSpeedRef.current = d.speed;
              d.speed = 0;
            } else {
              d.speed = lastSpeedRef.current || 1;
            }
            return null;
          });
        }
      }
      if (e.key === "Escape") {
        setDrag(null);
        setGrabbing(false);
        dragStartRef.current = null;
        setPick(null);
        if (openCompId) setOpenCompId(null);
        else if (settingsOpen) setSettingsOpen(false);
        else if (report) setReport(null);
        else if (screen !== "ranch") setScreen("ranch");
        // A véletlenszerű esemény nem tehető félre: dönteni kell róla.
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "Tab") setTabOverview(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [screen, modalOpen, openCompId, settingsOpen, report, transact, dialogueOpen]);

  const knowledge = state ? bestKnowledge(state) : 0;
  const selectedHorse = state?.horses.find((h) => h.id === selectedHorseId) ?? state?.horses[0] ?? null;
  const selectedStaff = state?.staff.find((s) => s.id === selectedStaffId) ?? state?.staff[0] ?? null;
  const openComp = state?.competitions.find((c) => c.id === openCompId) ?? null;

  const openHorse = (horseId: string) => {
    setSelectedHorseId(horseId);
    setScreen("stable");
  };
  const openStaff = (staffId: string) => {
    setSelectedStaffId(staffId);
    setScreen("bunkhouse");
  };

  // ── Húzás (drag and drop) ──────────────────────────────────────────────────
  const attemptDrop = useCallback((kind: "horse" | "staff", id: string, target: Element | null) => {
    if (!target) return;
    const reorderEl = target.closest<HTMLElement>("[data-reorder]");
    if (reorderEl?.dataset.reorder) {
      const [reorderKind, targetId] = reorderEl.dataset.reorder.split(":");
      if (reorderKind === kind && targetId && targetId !== id) {
        transact((d) => {
          // A tulajdonos portréja mindig a bal oszlop tetején marad.
          if (kind === "staff" && d.staff.some((x) => x.isPlayer && (x.id === id || x.id === targetId))) {
            return null;
          }
          if (kind === "horse") {
            const from = d.horses.findIndex((x) => x.id === id);
            const to = d.horses.findIndex((x) => x.id === targetId);
            if (from < 0 || to < 0) return null;
            const [moved] = d.horses.splice(from, 1);
            if (moved) d.horses.splice(to, 0, moved);
          } else {
            const from = d.staff.findIndex((x) => x.id === id);
            const to = d.staff.findIndex((x) => x.id === targetId);
            if (from < 0 || to < 0) return null;
            const [moved] = d.staff.splice(from, 1);
            if (moved) d.staff.splice(to, 0, moved);
          }
          return null;
        });
        return;
      }
    }
    const dropEl = target.closest<HTMLElement>("[data-drop]");
    if (!dropEl?.dataset.drop) return;
    const parts = dropEl.dataset.drop.split(":");
    if (parts[0] === "event" && parts[1] === kind) {
      transact((d) => {
        if (!d.randomEvent) return null;
        if (kind === "horse") d.randomEvent.horseId = id;
        else d.randomEvent.staffId = id;
        return null;
      });
      return;
    }
    if (parts[0] === "assign" && parts[1] === kind) {
      const building = parts[2] as AssignBuilding;
      const slot = Number(parts[3]);
      transact((d) => {
        const err = kind === "horse"
          ? assignHorse(d, building, slot, id)
          : assignStaff(d, building, slot, id);
        if (err) return `!${err}`;
        const name = kind === "horse"
          ? d.horses.find((h) => h.id === id)?.name
          : d.staff.find((s) => s.id === id)?.name;
        return `${name} beosztva: ${ASSIGN_BUILDING_LABELS[building]}.`;
      });
    } else if (parts[0] === "entry" && parts[1] === kind) {
      const competitionId = parts[2] as string;
      const slot = Number(parts[3]);
      transact((d) => {
        const err = kind === "horse"
          ? placeEntryHorse(d, competitionId, slot, id)
          : placeEntryStaff(d, competitionId, slot, id);
        if (err) return `!${err}`;
        return "Nevezés rögzítve. A díjat lefoglaltuk; visszavonáskor visszafizetjük.";
      });
    } else {
      showNotice(kind === "horse"
        ? "Lovat kör alakú lóhelyre húzhatsz."
        : "Alkalmazottat négyzetes, kalapos helyre húzhatsz.");
    }
  }, [transact, showNotice]);

  const portraitPointerHandlers = (kind: "horse" | "staff", id: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      dragStartRef.current = { kind, id, x: e.clientX, y: e.clientY };
      setGrabbing(true); // az idő automatikusan megáll a portré megfogásakor
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const start = dragStartRef.current;
      if (!start || start.id !== id) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 9) {
        setDrag({ kind, id, x: e.clientX, y: e.clientY });
      }
    },
    onPointerUp: (e: React.PointerEvent) => {
      const start = dragStartRef.current;
      dragStartRef.current = null;
      setGrabbing(false);
      if (drag && drag.id === id) {
        suppressClickRef.current = Date.now();
        const target = document.elementFromPoint(e.clientX, e.clientY);
        attemptDrop(kind, id, target);
        setDrag(null);
      } else if (start) {
        // Egyszerű kattintás lentebb, a click kezelőben dől el.
      }
    },
    onPointerCancel: () => {
      dragStartRef.current = null;
      setGrabbing(false);
      setDrag(null);
    },
  });

  const portraitClick = (kind: "horse" | "staff", id: string) => {
    if (Date.now() - suppressClickRef.current < 250) return;
    if (state?.randomEvent) {
      setPick({ kind, id });
      const name = kind === "horse"
        ? state.horses.find((h) => h.id === id)?.name
        : state.staff.find((x) => x.id === id)?.name;
      showNotice(`${name} kiválasztva — kattints az eseményablak megfelelő helyére, vagy húzd oda a portrét.`);
      return;
    }
    if (openCompId) {
      setPick({ kind, id });
      const name = kind === "horse"
        ? state?.horses.find((h) => h.id === id)?.name
        : state?.staff.find((s) => s.id === id)?.name;
      showNotice(`${name} kiválasztva — kattints egy nevezési helyre, vagy húzd oda a portrét.`);
      return;
    }
    if (kind === "horse") openHorse(id);
    else openStaff(id);
  };

  const portraitContextMenu = (kind: "horse" | "staff", id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    transact((d) => {
      if (kind === "horse") {
        const horse = d.horses.find((h) => h.id === id);
        if (horse?.pregnantWeeksLeft !== null && horse?.pregnantWeeksLeft !== undefined) {
          return `!${horse.name} vemhes, és az ellésig a tenyészistállóban marad.`;
        }
        clearHorseTask(d, id);
        removeEntryHorse(d, id);
        return `${horse?.name} beosztása és nevezése megszűnt.`;
      }
      clearStaffTask(d, id);
      removeEntryStaff(d, id);
      return `${d.staff.find((s) => s.id === id)?.name} beosztása megszűnt.`;
    });
  };

  const switchSlot = async (slot: number) => {
    if (slot === activeSlot) return;
    try {
      const result = await api.getGame({ slot });
      let game: GameState | null = null;
      if (result.stateJson) {
        try { game = migrateSave(JSON.parse(result.stateJson) as unknown); } catch { game = null; }
      }
      if (!game) {
        // Üres helyen új birtok indul az előre definiált főszereplővel.
        startNewGame(slot);
        return;
      }
      setRngSeed(game.rngState);
      setActiveSlot(slot);
      setState(game);
      setScreen("ranch");
      setSettingsOpen(false);
      progressRef.current = 0;
      setProgress(0);
      showNotice(`Betöltve a(z) ${slot}. mentési hely.`);
    } catch {
      showNotice("A mentési hely betöltése nem sikerült.");
    }
  };

  const requestNewGame = (slot: number) => {
    setSettingsOpen(false);
    startNewGame(slot);
  };

  const startNewGame = (slot: number) => {
    const game = newGame();
    setRngSeed(game.rngState);
    setActiveSlot(slot);
    setState(game);
    setScreen("ranch");
    setSettingsOpen(false);
    setReport(null);
    setOpenCompId(null);
    setPick(null);
    progressRef.current = 0;
    setProgress(0);
    setSelectedHorseId(game.horses[0]?.id ?? null);
    setSelectedStaffId(game.staff[0]?.id ?? null);
    saveMutation.mutate({ slot, stateJson: JSON.stringify(game) });
    showNotice(`Jack Mercer története elkezdődik: Bennett ügyvéd irodájában vár rád a hír Walter bácsiról.`);
  };

  if (!state) {
    void booted;
    return (
      <div className="flex h-dvh items-center justify-center" style={{ background: "#2a1a0e" }}>
        <SafeAreaTopScrim backgroundColor="#2a1a0e" />
        <p className="font-display text-lg text-[#e8d5ae]">A birtok betöltése…</p>
      </div>
    );
  }

  const rep = reputationLevel(state.reputation);
  const season = seasonOf(state.month);
  const showWindows = Boolean(drag || overview || tabOverview);
  const storyPending = state.story.pendingScenes.length;
  const storyChapter = currentStoryChapter(state);

  return (
    <>
    <div
      className="flex flex-col overflow-hidden"
      style={{
        background: "#2a1a0e",
        // Fix méretű főképernyő: a felület pontosan a nézetablakot tölti
        // ki a játékos által választott nagyítással. A hétváltás, a
        // versenykártyák száma és a nevezés nem változtatja meg a méretet.
        zoom: uiScale,
        width: `calc(100vw / ${uiScale})`,
        height: `calc(100dvh / ${uiScale})`,
      }}
    >
      <SafeAreaTopScrim backgroundColor="#7fb2e0" />

      {/* Fő terület: a birtok teljes képernyős képe, rajta a portrésorok */}
      <main className="relative min-h-0 flex-1">
        <img
          src={screen === "stable" ? stableImg : ranchImg}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{ filter: screen === "ranch" ? "none" : screen === "stable" ? "brightness(0.9) saturate(1.04) sepia(0.12)" : "brightness(0.74) saturate(0.94)" }}
        />
        {/* Évszak-jelzés a farmon */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              season.name === "Tél" ? "linear-gradient(180deg, rgba(190,215,235,0.38), rgba(240,248,255,0.2) 55%, rgba(255,255,255,0.32))"
              : season.name === "Ősz" ? "linear-gradient(180deg, rgba(196,110,40,0.05), transparent 55%)"
              : season.name === "Nyár" ? "linear-gradient(180deg, rgba(255,214,120,0.14), transparent 55%)"
              : "linear-gradient(180deg, rgba(150,200,130,0.12), transparent 55%)",
          }}
        />
        {season.name === "Tél" && (
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden text-white/80">
            {["8%", "22%", "38%", "55%", "70%", "84%", "93%"].map((left, i) => (
              <span key={left} className="absolute text-sm" style={{ left, top: `${6 + (i % 4) * 9}%` }}>❄</span>
            ))}
          </div>
        )}

        {/* Felső sáv: a lovak nagy körportréi arany-zöld keretben, középre igazítva */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[45] flex justify-center pt-safe">
          <div
            className="scroll-thin pointer-events-auto flex max-w-[calc(100%-148px)] items-start gap-1.5 overflow-x-auto px-1 pb-1 pt-1.5 sm:gap-2.5"
            aria-label="A lovaim — kattints az adatlapért, húzd a beosztáshoz"
          >
            {state.horses.map((horse) => {
              const task = horseTaskOf(state, horse.id);
              const entry = entryOfHorse(state, horse.id);
              const assigned = Boolean(task || entry);
              const resting = isAutoResting(state, horse.id);
              return (
                <div key={horse.id} className="relative shrink-0">
                  <button
                    type="button"
                    data-reorder={`horse:${horse.id}`}
                    aria-label={`${horse.name} adatlapja, erőnlét ${Math.round(fitnessOf(horse))} százalék, ${horseTaskLabel(state, horse)}`}
                    title={`${horse.name} — ${horseTaskLabel(state, horse)} · erőnlét ${Math.round(fitnessOf(horse))}%\nHúzd épületre a beosztáshoz. A piros × gombbal leveheted a beosztásról és a nevezésről.`}
                    className="group flex touch-none flex-col items-center"
                    {...portraitPointerHandlers("horse", horse.id)}
                    onClick={() => portraitClick("horse", horse.id)}
                    onContextMenu={portraitContextMenu("horse", horse.id)}
                  >
                    <span
                      className="relative block rounded-full p-[3.5px]"
                      style={{
                        // A zöld karika kitöltöttsége pontosan az erőnlét
                        // (100 − fáradtság); a többi sötét, semleges.
                        background: `conic-gradient(#5c8a3c ${fitnessOf(horse) * 3.6}deg, #2e2a24 0deg)`,
                        boxShadow: "0 0 0 2.5px #c19a3d, 0 0 0 4.5px #2f421c, 0 5px 12px rgba(40,20,4,0.55)",
                        outline: pick?.kind === "horse" && pick.id === horse.id ? "3px solid #ffe9a8" : undefined,
                        outlineOffset: 3,
                      }}
                    >
                      <span style={{ opacity: resting ? 0.55 : 1, filter: resting ? "saturate(0.5)" : undefined }} className="block">
                        <Portrait sheet="horse" index={horse.portrait} size={56} round alt={horse.name} />
                      </span>
                      {resting ? (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 flex h-[19px] w-[19px] items-center justify-center rounded-full border-2 border-[#fdf6dd] bg-[#3c4a57] text-white shadow"
                          aria-hidden title="Automatikus pihenés — a helye fenntartva marad"
                        >
                          <Moon size={11} />
                        </span>
                      ) : assigned && (
                        <span className="absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-[#fdf6dd] bg-[#5c8a3c] text-[10px] font-bold text-white shadow" aria-hidden>
                          {entry ? "⚑" : task?.building === "regen" ? "☾" : task?.building === "breeding" ? "♥" : task?.building === "lovarda" ? "♞" : "✦"}
                        </span>
                      )}
                      {horse.pregnantWeeksLeft !== null && (
                        <span className="absolute -left-1 -top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-[#fdf6dd] bg-[#e8d5ae] text-[10px] shadow" aria-hidden>♥</span>
                      )}
                    </span>
                    <span className="name-tag font-display relative z-10 -mt-1.5 max-w-[76px] truncate text-[11px] font-bold group-hover:brightness-110">
                      {horse.name}
                    </span>
                  </button>
                  {assigned && horse.pregnantWeeksLeft === null && (
                    <button
                      type="button"
                      className="remove-x"
                      style={{ top: -3, right: -3 }}
                      aria-label={`${horse.name} eltávolítása a beosztásáról${entry ? " és a versenynevezéséről" : ""}`}
                      title={`${horse.name} levétele a beosztásról${entry ? " és a nevezésről" : ""}`}
                      onClick={() => transact((d) => {
                        clearHorseTask(d, horse.id);
                        removeEntryHorse(d, horse.id);
                        return `${horse.name} beosztása${entry ? " és nevezése" : ""} megszűnt.`;
                      })}
                    >
                      <X size={13} strokeWidth={3.2} aria-hidden />
                    </button>
                  )}
                </div>
              );
            })}
            {state.horses.length === 0 && (
              <span className="name-tag mt-4 px-3 py-1 text-sm font-semibold">Még nincs lovad — az újságban vásárolhatsz.</span>
            )}
          </div>
        </div>

        {/* Bal oldali sáv: alkalmazottak díszes fakeretben */}
        <div
          className="staff-rail scroll-thin absolute left-1.5 top-1.5 z-[45] max-h-[calc(100%-12px)] flex w-[66px] flex-col items-center gap-1 overflow-y-auto px-1 py-2 sm:w-[78px] sm:gap-1.5"
          aria-label="Alkalmazottak — kattints az adatlapért, húzd a beosztáshoz"
        >
          {[...state.staff].sort((a, b) => Number(b.isPlayer ?? false) - Number(a.isPlayer ?? false)).map((person) => {
            const assigned = state.staffTasks.some((t) => t.subjectId === person.id)
              || state.entries.some((e) => e.staffId === person.id);
            return (
              <div key={person.id} className="relative shrink-0">
                <button
                  type="button"
                  data-reorder={`staff:${person.id}`}
                  aria-label={`${person.name}${person.isPlayer ? " (te, a tulajdonos)" : ""} adatlapja, ${staffTaskLabel(state, person)}${person.skillPoints > 0 ? `, ${person.skillPoints} elosztható képességpont` : ""}`}
                  title={`${person.name} — ${staffTaskLabel(state, person)}\nHúzd épületre a beosztáshoz. A piros × gombbal leveheted a beosztásról.`}
                  className="group flex touch-none flex-col items-center gap-0.5"
                  {...portraitPointerHandlers("staff", person.id)}
                  onClick={() => portraitClick("staff", person.id)}
                  onContextMenu={portraitContextMenu("staff", person.id)}
                >
                  <span
                    className="relative block rounded-[7px] p-[2.5px]"
                    style={{
                      background: person.isPlayer
                        ? "linear-gradient(180deg, #e9c46a, #8a3b26)"
                        : "linear-gradient(180deg, #c19a3d, #7a5a30)",
                      boxShadow: person.isPlayer
                        ? "0 0 0 2px #f4ead2, 0 0 0 4px #8a3b26, 0 3px 8px rgba(0,0,0,0.55)"
                        : "0 3px 8px rgba(0,0,0,0.55), inset 0 1px 2px rgba(255,225,170,0.6)",
                      outline: pick?.kind === "staff" && pick.id === person.id ? "3px solid #ffe9a8" : undefined,
                      outlineOffset: 2,
                      opacity: person.unavailableWeeks > 0 ? 0.55 : 1,
                    }}
                  >
                    <Portrait sheet="staff" index={person.portrait} size={46} alt={person.name} />
                    {person.skillPoints > 0 && (
                      <span className="absolute -left-1.5 -top-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-[#fdf6dd] bg-[#e9c46a] text-[12px] font-black text-[#33200f] shadow" aria-hidden>
                        +
                      </span>
                    )}
                    {person.isPlayer && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-[19px] w-[19px] items-center justify-center rounded-full border-2 border-[#fdf6dd] bg-[#8a3b26] text-[#f7ecd4] shadow" aria-hidden>
                        <Crown size={11} />
                      </span>
                    )}
                  </span>
                  <span className="max-w-[62px] truncate text-[10px] font-bold text-[#f4ead2] [text-shadow:0_1px_3px_rgba(0,0,0,0.95)] group-hover:text-[#e9c46a]">
                    {person.name.split(" ")[0]}{person.isPlayer ? " (te)" : ""}
                  </span>
                </button>
                {assigned && (
                  <button
                    type="button"
                    className="remove-x"
                    style={{ top: -3, right: -3 }}
                    aria-label={`${person.name} eltávolítása a beosztásáról`}
                    title={`${person.name} levétele a beosztásról`}
                    onClick={() => transact((d) => {
                      clearStaffTask(d, person.id);
                      removeEntryStaff(d, person.id);
                      return `${person.name} beosztása megszűnt.`;
                    })}
                  >
                    <X size={13} strokeWidth={3.2} aria-hidden />
                  </button>
                )}
              </div>
            );
          })}
          {state.staff.length === 0 && (
            <span className="px-1 text-center text-[10px] font-semibold text-[#f4ead2]">Nincs alkalmazott — az újságban vehetsz fel.</span>
          )}
        </div>

        {screen === "ranch" && (
          <RanchLayer
            state={state}
            showWindows={showWindows}
            drag={drag}
            storyPending={storyPending}
            onNavigate={(s, pen) => {
              if (pen) setPenBuilding(pen);
              setScreen(s);
              if (s === "house") setHouseTab(storyPending > 0 ? "story" : "buildings");
            }}
            onOpenCompetition={(id) => { setOpenCompId(id); setPick(null); }}
            transact={transact}
            openHorse={openHorse}
            openStaff={openStaff}
          />
        )}

        {screen !== "ranch" && (
          <div className="absolute inset-0 z-20 overflow-y-auto pb-2 pl-[78px] pr-2 pt-[104px] sm:pb-3 sm:pl-[92px] sm:pr-4">
            <div className={`parchment fade-in relative mx-auto max-w-5xl rounded-md p-3 sm:p-5 ${screen === "stable" ? "stable-panel" : ""}`} key={screen + penBuilding}>
              <button
                type="button" aria-label="Vissza a birtokra"
                className="btn-parch absolute right-3 top-3 z-10 px-2.5 py-0.5"
                onClick={() => setScreen("ranch")}
              >
                ✕
              </button>
              {screen === "stable" && (
                <StableScreen state={state} knowledge={knowledge} horse={selectedHorse}
                  onSelect={setSelectedHorseId} transact={transact} onNavigate={setScreen} />
              )}
              {screen === "bunkhouse" && (
                <BunkhouseScreen state={state} person={selectedStaff} onSelect={setSelectedStaffId}
                  transact={transact} onNavigate={setScreen} />
              )}
              {screen === "pen" && (
                <PenScreen state={state} building={penBuilding} transact={transact}
                  onOpenBuildings={() => { setHouseTab("buildings"); setScreen("house"); }} />
              )}
              {screen === "regen" && (
                <RegenScreen state={state} transact={transact} openHorse={openHorse}
                  onOpenBuildings={() => { setHouseTab("buildings"); setScreen("house"); }} />
              )}
              {screen === "breeding" && (
                <BreedingScreen state={state} transact={transact} openHorse={openHorse}
                  onOpenBuildings={() => { setHouseTab("buildings"); setScreen("house"); }} />
              )}
              {screen === "lovarda" && (
                <LovardaScreen state={state} transact={transact} openHorse={openHorse}
                  onOpenBuildings={() => { setHouseTab("buildings"); setScreen("house"); }} />
              )}
              {screen === "house" && (
                <HouseScreen state={state} tab={houseTab} setTab={setHouseTab}
                  transact={transact} openHorse={openHorse} onNavigate={setScreen}
                  onContinueStory={continueStory}
                  onReplayScene={(sceneId) => setReplaySceneId(sceneId)} />
              )}
              {screen === "newspaper" && (
                <NewspaperScreen state={state} knowledge={knowledge} tab={newsTab} setTab={setNewsTab}
                  transact={transact} />
              )}
              {screen === "calendar" && (
                <CalendarScreen state={state} onOpenCompetition={(id) => { setScreen("ranch"); setOpenCompId(id); }} />
              )}
              {screen === "town" && (
                <TownScreen state={state} onNavigate={setScreen} />
              )}
            </div>
          </div>
        )}

        {openComp && (
          <CompetitionModal
            state={state} comp={openComp} knowledge={knowledge} pick={pick} notice={notice}
            transact={transact} onClose={() => { setOpenCompId(null); setPick(null); }}
          />
        )}
        {randomEvent && (
          <RandomEventModal
            state={state} event={randomEvent} pick={pick} notice={notice}
            transact={transact} showNotice={showNotice}
          />
        )}
        {report && (
          <RaceResultsModal report={report} onClose={() => setReport(null)} />
        )}
        {settingsOpen && (
          <SettingsModal
            state={state} activeSlot={activeSlot}
            uiScale={uiScale} onUiScale={changeUiScale}
            onClose={() => setSettingsOpen(false)}
            onSwitchSlot={(slot) => void switchSlot(slot)}
            onNewGame={requestNewGame}
            onManualSave={() => {
              saveMutation.mutate({ slot: activeSlot, stateJson: JSON.stringify(state) });
              showNotice(`Mentve a(z) ${activeSlot}. mentési helyre.`);
            }}
            onPauseAndClose={() => {
              transact((d) => { d.speed = 0; return null; });
              setSettingsOpen(false);
            }}
          />
        )}

        {/* Történeti célkártya: az aktuális fejezet és cél mindig látható */}
        {screen === "ranch" && !dialogueOpen && !report && !randomEvent && !settingsOpen && !openComp && (
          <div className="parchment absolute right-2 top-[108px] z-30 w-[196px] rounded-md p-2.5 shadow-xl sm:right-3 sm:top-[122px] sm:w-[248px]">
            <div className="flex items-start gap-1.5">
              <BookOpen size={16} aria-hidden className="mt-0.5 shrink-0 text-[#8a3b26]" />
              <div className="min-w-0 flex-1">
                <p className="font-display text-[13px] font-bold leading-tight">
                  {storyChapter
                    ? `${storyChapter.label} — ${storyChapter.title}`
                    : "A történet véget ért"}
                </p>
                {!objectiveMinimized && (
                  <>
                    <p className="mt-1 text-[12.5px] leading-snug">
                      {storyPending > 0
                        ? (pendingScene?.trigger === "stable"
                          ? "Érdemes benézni a főistállóba…"
                          : "Párbeszéd vár rád.")
                        : storyChapter
                          ? storyChapter.objective
                          : "Szabad játék: a Rockridge Ranch a tiéd."}
                    </p>
                    {storyChapter && storyPending === 0 && storyProgressLabel(state) && (
                      <p className="mt-1 text-[11.5px] font-semibold text-[#5f4127]">
                        {storyProgressLabel(state)}
                        {storyChapter.reward > 0 ? ` · jutalom: ${fmt(storyChapter.reward)}` : ""}
                      </p>
                    )}
                  </>
                )}
              </div>
              <button
                type="button"
                className="btn-parch shrink-0 px-1.5 py-0 text-[12px] font-black"
                aria-label={objectiveMinimized ? "Történeti cél kibontása" : "Történeti cél összecsukása"}
                aria-expanded={!objectiveMinimized}
                onClick={() => setObjectiveMinimized((m) => !m)}
              >
                {objectiveMinimized ? "+" : "−"}
              </button>
            </div>
            {!objectiveMinimized && (
              storyPending > 0 ? (
                <button
                  type="button"
                  className="btn-leather mt-2 w-full px-3 py-1.5 text-sm"
                  onClick={continueStory}
                  aria-label="Történeti párbeszéd folytatása"
                >
                  Párbeszéd folytatása
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-parch mt-2 w-full px-3 py-1.5 text-sm"
                  onClick={() => { setHouseTab("story"); setScreen("house"); }}
                  aria-label="Történet megnyitása a tulajdonosi házban"
                >
                  Történet és szereplők
                </button>
              )
            )}
          </div>
        )}

        {/* Történeti párbeszéd (a játékidő megáll alatta) */}
        {dialogueSceneId && STORY_SCENE_INDEX[dialogueSceneId] && (
          <StoryDialogue
            key={dialogueSceneId}
            scene={STORY_SCENE_INDEX[dialogueSceneId].scene}
            chapterLabel={STORY_SCENE_INDEX[dialogueSceneId].chapter.label}
            chapterTitle={STORY_SCENE_INDEX[dialogueSceneId].chapter.title}
            onComplete={(choices) => completeDialogue(dialogueSceneId, choices)}
            onDefer={() => {
              setDeferredSceneId(dialogueSceneId);
              setDialogueSceneId(null);
            }}
          />
        )}
        {replaySceneId && STORY_SCENE_INDEX[replaySceneId] && (
          <StoryDialogue
            key={`replay-${replaySceneId}`}
            scene={STORY_SCENE_INDEX[replaySceneId].scene}
            chapterLabel={STORY_SCENE_INDEX[replaySceneId].chapter.label}
            chapterTitle={STORY_SCENE_INDEX[replaySceneId].chapter.title}
            replay
            onComplete={() => setReplaySceneId(null)}
            onDefer={() => setReplaySceneId(null)}
          />
        )}
        {creditsOpen && (
          <StoryCredits
            onClose={() => transact((d) => { d.story.creditsSeen = true; return null; })}
          />
        )}
        {financeOpen && (
          <FinanceModal state={state} onClose={() => setFinanceOpen(false)} />
        )}
      </main>

      {/* Alsó kezelősáv: vaskos fakeret pergamen rekeszekkel */}
      <footer className="wood relative z-30 shrink-0 px-1.5 pb-safe">
        {/* Rögzített magasság: a pénzösszeg hossza vagy a gombok átrendeződése
            nem változtatja meg a főképernyő méretét. */}
        <div className="flex h-[136px] flex-wrap content-start items-stretch gap-1.5 overflow-hidden py-1.5 sm:h-[66px] sm:flex-nowrap sm:content-center sm:gap-2">
          <span
            className="bar-cell hidden items-center gap-2 px-2.5 py-1 sm:flex sm:px-3.5"
            title={`Hírnév: ${rep.label} (${state.reputation} pont) · ${saveStatus === "saved" ? "Mentve" : saveStatus === "saving" ? "Mentés…" : "Mentési hiba"}`}
          >
            <span aria-hidden className="font-display text-[26px] font-black leading-none text-[#54350f]">✕</span>
            <span className="leading-tight">
              <span className="font-display block text-[13px] font-bold sm:text-[15px]">Rockridge Ranch</span>
              <span className="hidden text-[11px] font-semibold text-[#5f4127] sm:block">
                {rep.label} ({state.reputation}){saveStatus === "saved" ? " · Mentve ✓" : saveStatus === "saving" ? " · Mentés…" : " · Mentési hiba"}
              </span>
            </span>
          </span>
          <button
            type="button" aria-label="Naptár megnyitása" title="Naptár"
            className={`bar-cell flex flex-col items-center justify-center px-2 py-1 sm:px-4 ${screen === "calendar" ? "active" : ""}`}
            onClick={() => setScreen(screen === "calendar" ? "ranch" : "calendar")}
          >
            <CalendarDays size={25} aria-hidden />
            <span className="text-[10px] font-bold leading-tight">Naptár</span>
          </button>
          <button
            type="button" aria-label="Újság megnyitása: eladó lovak, álláskeresők, vevők, hírek" title="Újság"
            className={`bar-cell flex flex-col items-center justify-center px-2 py-1 sm:px-4 ${screen === "newspaper" ? "active" : ""}`}
            onClick={() => {
              if (screen !== "newspaper" && state.candidates.some((c) => c.isNew)) {
                transact((d) => { d.candidates.forEach((c) => { c.isNew = false; }); return null; });
              }
              setScreen(screen === "newspaper" ? "ranch" : "newspaper");
            }}
          >
            <span className="relative">
              <Newspaper size={25} aria-hidden />
              {state.candidates.some((c) => c.isNew) && (
                <span
                  className="absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[#fdf6dd] bg-[#b04a2e] px-0.5 text-[10px] font-black text-white shadow"
                  aria-label={`${state.candidates.filter((c) => c.isNew).length} új jelentkező`}
                >
                  {state.candidates.filter((c) => c.isNew).length}
                </span>
              )}
            </span>
            <span className="text-[10px] font-bold leading-tight">Újság</span>
          </button>
          <button
            type="button" aria-label="Heti beosztások áttekintése" aria-pressed={overview}
            title="Beosztások áttekintése (TAB nyomva tartva is működik) — a foglalt helyeken piros × gombbal veheted le a lovakat és alkalmazottakat"
            className={`bar-cell flex flex-col items-center justify-center px-2 py-1 sm:px-4 ${overview ? "active" : ""}`}
            onClick={() => { setScreen("ranch"); setOverview((o) => !o); }}
          >
            <ListChecks size={25} aria-hidden />
            <span className="text-[10px] font-bold leading-tight">Beosztás</span>
          </button>
          <button
            type="button"
            aria-label={`Pénz: ${fmt(state.money)} — heti várható fix kiadás, bevétel és haszon megnyitása`}
            title="Kattints a heti várható fix kiadás, bevétel és haszon megtekintéséhez"
            className="bar-cell flex items-center gap-2 px-2.5 py-1 sm:ml-auto sm:px-4"
            onClick={() => setFinanceOpen(true)}
          >
            <Coins size={26} aria-hidden className="text-[#8a6a1f]" />
            <span className="font-display text-[15px] font-bold underline decoration-[#8a6a3b] decoration-2 underline-offset-4 sm:text-lg">
              {fmt(state.money)}
            </span>
          </button>
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-full sm:h-[52px] sm:w-[52px] border-2 border-[#54350f] text-[#fff6e0] shadow-[inset_0_2px_5px_rgba(255,255,255,0.45),0_3px_8px_rgba(0,0,0,0.5)]"
            style={{
              background:
                season.name === "Ősz" ? "radial-gradient(circle at 35% 30%, #d2691e, #93331c 75%)"
                : season.name === "Tél" ? "radial-gradient(circle at 35% 30%, #7fb2e0, #3c6391 75%)"
                : season.name === "Nyár" ? "radial-gradient(circle at 35% 30%, #e9c46a, #b07d1e 75%)"
                : "radial-gradient(circle at 35% 30%, #8fbf6a, #4c7031 75%)",
            }}
            role="img" aria-label={`Évszak: ${season.name}`} title={`Évszak: ${season.name}`}
          >
            {season.name === "Ősz" ? <Leaf size={26} aria-hidden />
              : season.name === "Tél" ? <Snowflake size={26} aria-hidden />
              : season.name === "Nyár" ? <Sun size={26} aria-hidden />
              : <Flower2 size={26} aria-hidden />}
          </span>
          <span
            className="bar-cell flex flex-col justify-center px-2 py-1 sm:px-3.5"
            title={`${season.name} · ${dateLabel(state)} — a hét előrehaladása`}
          >
            <span className="flex items-center gap-1.5">
              <span className="font-display text-[15px] font-black tracking-wide sm:text-base">
                {MONTH_SHORT[state.month]}
              </span>
              <span className="flex gap-1" aria-label={`${state.week}. hét a hónapban`}>
                {[1, 2, 3, 4].map((w) => (
                  <span
                    key={w} aria-hidden
                    className="h-2.5 w-2.5 rounded-full border-2 border-[#7a5a30] sm:h-3 sm:w-3"
                    style={{
                      background: w < state.week ? "#a8742f" : w === state.week ? "#e9c46a" : "rgba(122,84,32,0.18)",
                      boxShadow: w === state.week ? "0 0 0 2px rgba(233,196,106,0.55)" : undefined,
                    }}
                  />
                ))}
              </span>
              <span className="hidden text-[11px] font-bold text-[#5f4127] sm:inline">W{state.week}</span>
            </span>
            <span className="mt-1 block h-2.5 w-full min-w-[40px] sm:min-w-[92px] overflow-hidden rounded-full border border-[#7a5a30] bg-[rgba(122,84,32,0.25)]" aria-hidden>
              <span className="block h-full rounded-full bg-gradient-to-r from-[#5c8a3c] to-[#8fbf6a] transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />
            </span>
          </span>
          <span className="bar-cell flex items-center gap-0.5 p-1 sm:gap-1" role="group" aria-label="Idősebesség">
            {SPEED_LABELS.map((label, i) => (
              <button
                key={label} type="button"
                aria-label={`Idősebesség: ${label}`} aria-pressed={state.speed === i}
                title={i === 0 ? "Szünet (szóköz)" : i === 1 ? "Normál sebesség: egy hét 5 másodperc" : i === 2 ? "Kétszeres sebesség: egy hét 2,5 másodperc" : "Négyszeres sebesség: egy hét 1,25 másodperc"}
                className="flex h-full min-h-[34px] sm:min-h-[38px] items-center justify-center rounded-md border px-1 transition-colors sm:px-3"
                style={state.speed === i
                  ? { background: "linear-gradient(180deg, #7d4f27, #54350f)", color: "#f7ecd4", borderColor: "#3a2410", boxShadow: "inset 0 1px 3px rgba(255,225,170,0.4)" }
                  : { background: "rgba(255,248,225,0.45)", color: "#54350f", borderColor: "#a98a5a" }}
                onClick={() => transact((d) => {
                  d.speed = i;
                  if (i > 0) lastSpeedRef.current = i;
                  return null;
                })}
              >
                {i === 0 ? <Pause size={19} aria-hidden />
                  : i === 1 ? <Play size={19} aria-hidden />
                  : i === 2 ? <FastForward size={19} aria-hidden />
                  : <ChevronsRight size={19} aria-hidden />}
                {i >= 2 && <span className="text-[11px] font-black" aria-hidden>{i === 2 ? "2×" : "4×"}</span>}
                <span className="sr-only">{label}</span>
              </button>
            ))}
          </span>
          <button
            type="button" aria-label="Beállítások és mentés" title="Beállítások és mentés"
            className="bar-cell flex flex-col items-center justify-center px-2 py-1 sm:px-3.5"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={25} aria-hidden />
            <span className="text-[10px] font-bold leading-tight">Beállítások</span>
          </button>
        </div>
      </footer>
    </div>

      {notices.length > 0 && !openComp && !randomEvent && (
        <div className="pointer-events-none fixed bottom-36 left-1/2 z-50 flex w-[min(92vw,500px)] -translate-x-1/2 flex-col gap-1.5 sm:bottom-24" aria-live="polite">
          {notices.map((n) => (
            <div key={n.id} role="status" className="parchment fade-in rounded-md px-4 py-2.5 text-center text-sm font-semibold shadow-xl">
              {n.text}
            </div>
          ))}
        </div>
      )}

      {drag && state && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-1/2 opacity-90"
          style={{ left: drag.x, top: drag.y }}
        >
          {drag.kind === "horse" ? (
            <Portrait sheet="horse" round size={52} alt=""
              index={state.horses.find((h) => h.id === drag.id)?.portrait ?? 0} />
          ) : (
            <Portrait sheet="staff" size={52} alt=""
              index={state.staff.find((s) => s.id === drag.id)?.portrait ?? 0} />
          )}
        </div>
      )}
    </>
  );
}

// ── Főképernyő réteg: épületek, beosztási ablakok, versenykártyák ───────────
type SpotIcon = React.ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }>;
function RidingIcon({ size = 17 }: { size?: number; strokeWidth?: number; "aria-hidden"?: boolean }) {
  // Lovagoltatást jelképező lófej-jelvény a lovardához.
  return (
    <span aria-hidden style={{ fontSize: size + 3, lineHeight: 1 }} className="font-display font-black">
      ♞
    </span>
  );
}
const BUILDING_SPOTS: {
  id: string; label: string; shortLabel: string; icon: SpotIcon;
  x: number; y: number; narrowX: number; narrowY: number;
  screen: Screen; pen?: PenBuilding; assign?: AssignBuilding; building?: BuildingKey;
}[] = [
  // A táblák az őszi birtokkép tényleges épületei fölött ülnek. A fejlesztési
  // funkciókat a tulajdonosi ház tartalmazza; önálló műhely/fészer nincs.
  { id: "stable", label: "Főistálló", shortLabel: "Istálló", icon: Warehouse, x: 25.5, y: 18, narrowX: 40, narrowY: 19, screen: "stable", building: "stable" },
  { id: "bunkhouse", label: "Cowboybarakk", shortLabel: "Barakk", icon: BedDouble, x: 18.5, y: 35.5, narrowX: 37, narrowY: 34, screen: "bunkhouse", building: "bunkhouse" },
  { id: "lovarda", label: "Lovarda", shortLabel: "Lovarda", icon: RidingIcon, x: 17.5, y: 50, narrowX: 37, narrowY: 49, screen: "lovarda", assign: "lovarda", building: "lovarda" },
  { id: "smallpen1", label: "Kis körkarám I.", shortLabel: "Kis karám I.", icon: Fence, x: 46, y: 23.5, narrowX: 75, narrowY: 19, screen: "pen", pen: "smallpen1", assign: "smallpen1", building: "smallpen1" },
  { id: "bigpen", label: "Nagy körkarám", shortLabel: "Nagy karám", icon: Fence, x: 49.5, y: 35.5, narrowX: 75, narrowY: 49, screen: "pen", pen: "bigpen", assign: "bigpen", building: "bigpen" },
  { id: "regen", label: "Regenerációs istálló", shortLabel: "Pihenő", icon: Plus, x: 66, y: 27.5, narrowX: 75, narrowY: 34, screen: "regen", assign: "regen", building: "regen" },
  { id: "breeding", label: "Tenyészistálló", shortLabel: "Tenyésztő", icon: Dna, x: 91, y: 49.5, narrowX: 37, narrowY: 64, screen: "breeding", assign: "breeding", building: "breeding" },
  { id: "smallpen2", label: "Kis körkarám II.", shortLabel: "Kis karám II.", icon: Fence, x: 72, y: 47, narrowX: 75, narrowY: 64, screen: "pen", pen: "smallpen2", assign: "smallpen2", building: "smallpen2" },
  { id: "house", label: "Tulajdonosi ház", shortLabel: "Főház", icon: House, x: 51, y: 60, narrowX: 37, narrowY: 79, screen: "house", building: "house" },
  { id: "town", label: "Kisváros", shortLabel: "Város", icon: Church, x: 92.5, y: 8.5, narrowX: 75, narrowY: 79, screen: "town" },
];
const WINDOW_POSITIONS: Record<AssignBuilding, { x: number; y: number }> = {
  bigpen: { x: 52, y: 11 },
  smallpen1: { x: 34, y: 9 },
  // A tulajdonosi ház és a Kis körkarám II. balrább, a tenyészistálló
  // jobbra és lejjebb került; a tenyésztő buborék így összecsukott
  // küldetéskártya mellett sem lóg bele a jobb felső célkártyába.
  smallpen2: { x: 72, y: 28 },
  regen: { x: 69.5, y: 3.5 },
  breeding: { x: 84, y: 33 },
  lovarda: { x: 27, y: 40 },
};

function RanchLayer({ state, showWindows, drag, storyPending,
  onNavigate, onOpenCompetition, transact, openHorse, openStaff }: {
  state: GameState;
  showWindows: boolean;
  drag: DragState | null;
  storyPending: number;
  onNavigate: (s: Screen, pen?: PenBuilding) => void;
  onOpenCompetition: (id: string) => void;
  transact: (fn: (d: GameState) => string | null | void) => void;
  openHorse: (id: string) => void;
  openStaff: (id: string) => void;
}) {
  const [cardStackHover, setCardStackHover] = useState(false);
  const [hoverBuilding, setHoverBuilding] = useState<AssignBuilding | null>(null);
  const hoverTimer = useRef<number | null>(null);
  const assignBuildings: AssignBuilding[] = ["bigpen", "smallpen1", "smallpen2", "regen", "breeding", "lovarda"];
  // Beosztási ablak megjelenik portré húzásakor, a Beosztás gombbal, TAB
  // nyomva tartásával — és akkor is, ha a játékos az épület táblája fölé
  // viszi a kurzort (vagy fókuszálja). Ilyenkor csak az adott épület
  // ablaka látszik, és az ablak fölé mozgatva a kurzort kint is marad,
  // hogy a beosztottak levehetők legyenek. Meg nem épített épülethez
  // egyáltalán nem tartozik ilyen ablak — azt a tulajdonosi ház
  // Épületek fülén vagy az épület saját felületén lehet megépíteni.
  const showHover = (building: AssignBuilding) => {
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
    setHoverBuilding(building);
  };
  const hideHoverSoon = () => {
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setHoverBuilding(null), 280);
  };
  // A jobb alsó sarokban csak az aktuális hét hivatalos versenyei látszanak,
  // függőlegesen egymás fölött. A véletlenszerű események felugró ablakban
  // jelentkeznek, nem kártyaként.
  const cards = state.competitions
    .filter((comp) => competitionUnlocked(state, comp))
    .map((comp) => {
      const entered = state.entries.some(
        (e) => e.competitionId === comp.id && e.horseId && e.staffId,
      );
      return {
        key: comp.id,
        icon: disciplineDef(comp.discipline).icon,
        title: disciplineLabel(comp.discipline),
        detail: `Díjalap ${fmt(comp.prizePool)}`,
        isNew: comp.isNew,
        entered,
        tier: comp.tier,
        label: `E heti hivatalos verseny: ${comp.name} (${prestigeLabel(comp.tier)}), nevezési díj ${fmt(comp.entryFee)}, díjalap ${fmt(comp.prizePool)}${entered ? ", már neveztél" : ""}`,
        onClick: () => onOpenCompetition(comp.id),
      };
    });
  // A takarásban lévő lapokból jól látható, kattintható sáv látszik ki
  // (rajta a szakág nevével); egérrel fölé menve a torony szétnyílik.
  // A lépésköz és a torony helye rögzített: a kártyák számának változása
  // hétváltáskor nem mozgatja meg a főképernyőt.
  const cardStep = cards.length > 1 ? (cardStackHover ? 48 : 36) : 0;
  return (
    <div className="absolute inset-0 z-10">
      {BUILDING_SPOTS.map((spot) => {
        const built = spot.building ? state.buildings[spot.building] >= 1 : true;
        const Icon = spot.icon;
        return (
          <button
            key={spot.id}
            type="button"
            aria-label={`${spot.label} megnyitása${built ? "" : " (még nincs megépítve, megépíthető)"}${spot.id === "house" && storyPending > 0 ? ", történeti párbeszéd vár" : ""}`}
            className="building-sign font-display absolute z-10 whitespace-nowrap py-1 pl-3 pr-2.5 text-[11px] font-bold sm:py-1.5 sm:pl-3.5 sm:pr-3.5 sm:text-[14px]"
            style={{
              "--sign-x": `${spot.x}%`, "--sign-y": `${spot.y}%`,
              "--sign-x-narrow": `${spot.narrowX}%`, "--sign-y-narrow": `${spot.narrowY}%`,
              opacity: built ? 1 : 0.62,
            } as React.CSSProperties}
            onClick={() => onNavigate(spot.screen, spot.pen)}
            onMouseEnter={() => { if (spot.assign && built) showHover(spot.assign); }}
            onMouseLeave={() => { if (spot.assign) hideHoverSoon(); }}
            onFocus={() => { if (spot.assign && built) showHover(spot.assign); }}
            onBlur={() => { if (spot.assign) hideHoverSoon(); }}
          >
            <span className="sign-icon" aria-hidden><Icon size={17} strokeWidth={2.2} /></span>
            <span className="sm:hidden">{spot.shortLabel}</span>
            <span className="hidden sm:inline">{spot.label}{built ? "" : " (megépíthető)"}</span>
            {!built && <Lock size={12} aria-hidden className="sm:hidden" />}
            {spot.id === "house" && storyPending > 0 && (
              <span
                aria-hidden
                className="ml-0.5 inline-flex items-center gap-0.5 rounded-full border border-[#fdf6dd] bg-[#b04a2e] px-1.5 py-px text-[10px] font-black leading-none text-white shadow"
              >
                <BookOpen size={11} strokeWidth={2.6} />{storyPending}
              </span>
            )}
          </button>
        );
      })}

      {(showWindows ? assignBuildings : hoverBuilding ? [hoverBuilding] : [])
        .filter((b) => buildingSlots(state, b).built)
        .map((building) => (
          <AssignmentWindow
            key={building} state={state} building={building} drag={drag}
            transact={transact} openHorse={openHorse} openStaff={openStaff}
            onHoverChange={(inside) => (inside ? showHover(building) : hideHoverSoon())}
          />
        ))}

      {/* Csak az aktuális hét hivatalos versenyei, függőleges oszlopban */}
      <div
        className="pointer-events-none absolute bottom-2 right-2 z-40 h-[386px] w-[112px] sm:bottom-3 sm:right-3 sm:w-[150px]"
        aria-label="E heti hivatalos versenyek"
        onMouseEnter={() => setCardStackHover(true)}
        onMouseLeave={() => setCardStackHover(false)}
        onFocus={() => setCardStackHover(true)}
        onBlur={() => setCardStackHover(false)}
      >
        {cards.map((card, i) => (
          <EventCard
            key={card.key}
            icon={card.icon} title={card.title} detail={card.detail}
            label={card.label} onClick={card.onClick}
            entered={card.entered} isNew={card.isNew} tier={card.tier}
            offset={i * cardStep} zIndex={cards.length - i}
          />
        ))}
      </div>
    </div>
  );
}

// Presztízsszintenkénti kártyaszínek (a trófeák anyagát idézik):
// I. kék díjszalag, II. réz, III. bronz, IV. ezüst, V. arany.
const TIER_CARD_COLORS: Record<number, { band: string; ring: string }> = {
  1: { band: "linear-gradient(180deg, #4a7fa5, #33597a)", ring: "#3f6d8e" },
  2: { band: "linear-gradient(180deg, #b57e46, #8a5a2b)", ring: "#a9713f" },
  3: { band: "linear-gradient(180deg, #96702f, #6e4f1e)", ring: "#8a6526" },
  4: { band: "linear-gradient(180deg, #8d99a6, #5f6d7a)", ring: "#74828f" },
  5: { band: "linear-gradient(180deg, #d9a92c, #a67c14)", ring: "#b8860b" },
};

function EventCard({ icon, title, detail, label, onClick, entered, isNew, tier, offset, zIndex }: {
  icon: string; title: string; detail: string; label: string; onClick: () => void;
  entered?: boolean; isNew?: boolean; tier?: number;
  offset: number; zIndex: number;
}) {
  const [hover, setHover] = useState(false);
  const colors = TIER_CARD_COLORS[tier ?? 1] ?? TIER_CARD_COLORS[1]!;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      className="event-card pointer-events-auto absolute bottom-0 right-0 flex h-[138px] w-full flex-col overflow-hidden p-0 sm:h-[146px]"
      style={{
        // Függőleges torony: minden lap felső sávja (szakágnévvel) kilátszik
        // a felette lévő alól; hoverre a lap kiemelkedik a toronyból.
        transform: `translateY(${-offset - (hover ? 12 : 0)}px)`,
        zIndex: hover ? 60 : zIndex,
        transition: "transform 0.2s ease, filter 0.15s ease, box-shadow 0.15s ease",
      }}
    >
      {/* Felső sáv: ez látszik ki a takarásban lévő lapokból is */}
      <span
        className="flex h-[34px] w-full items-center gap-1.5 px-2 py-1 text-left text-[#fdf6dd] sm:h-[36px]"
        style={{ background: colors.band, boxShadow: "inset 0 -2px 4px rgba(40,20,4,0.35)" }}
      >
        <span className="line-clamp-2 min-w-0 flex-1 text-[9.5px] font-black uppercase leading-[1.08] tracking-wide [text-shadow:0_1px_2px_rgba(40,20,4,0.6)] sm:text-[11px]">
          {title}
        </span>
        {entered ? (
          <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 border-[#fdf6dd] bg-[#5c8a3c] text-[10px] font-black text-white shadow" aria-hidden>✓</span>
        ) : isNew ? (
          <span className="h-[11px] w-[11px] shrink-0 rounded-full border-2 border-[#fdf6dd] bg-[#c1502e] shadow" aria-hidden />
        ) : null}
      </span>
      <span className="flex w-full flex-1 flex-col items-center justify-center gap-1 px-1.5 pb-1.5 pt-1">
        <span
          className="flex h-[46px] w-[46px] items-center justify-center rounded-full text-[27px] leading-none text-[#6e4423] sm:h-[56px] sm:w-[56px] sm:text-[33px]"
          style={{
            border: `3px solid ${colors.ring}`,
            background: "radial-gradient(circle at 35% 30%, #fdf6dd, #ecd7a4 78%)",
            boxShadow: "inset 0 0 0 2px rgba(255,248,225,0.8), 0 2px 6px rgba(40,20,4,0.35)",
          }}
          aria-hidden
        >
          {icon}
        </span>
        {tier !== undefined && (
          <>
            <span className="block text-[12px] leading-none tracking-[0.14em]" style={{ color: colors.ring }} aria-hidden>
              {"★".repeat(tier)}<span className="text-[#c9b183]">{"★".repeat(5 - tier)}</span>
            </span>
            <span className="block text-[10px] font-black uppercase leading-tight tracking-wide text-[#6e4423] sm:text-[11px]">
              {prestigeDef(tier).roman}. {prestigeDef(tier).label.replace(" verseny", "").replace(" bajnokság", "")}
            </span>
          </>
        )}
        <span className="block text-[9.5px] font-bold leading-tight text-[#7a5a30] sm:text-[10.5px]">
          {detail}
        </span>
      </span>
    </button>
  );
}

function AssignmentWindow({ state, building, drag, transact, openHorse, openStaff, onHoverChange }: {
  state: GameState; building: AssignBuilding; drag: DragState | null;
  transact: (fn: (d: GameState) => string | null | void) => void;
  openHorse: (id: string) => void;
  openStaff: (id: string) => void;
  onHoverChange: (inside: boolean) => void;
}) {
  const slots = buildingSlots(state, building);
  const pos = WINDOW_POSITIONS[building];

  const horseSlot = (slot: number) => {
    const occupantId = occupantHorse(state, building, slot);
    const horse = state.horses.find((h) => h.id === occupantId) ?? null;
    const active = horseSlotActive(state, building, slot);
    const valid = drag?.kind === "horse"
      ? validateHorseAssignment(state, building, slot, drag.id) === null
      : null;
    const pregnant = horse?.pregnantWeeksLeft !== null && horse?.pregnantWeeksLeft !== undefined;
    const resting = horse ? isAutoResting(state, horse.id) : false;
    return (
      <span key={`h-${slot}`} className="flex flex-col items-center">
        <span className="relative block">
          <button
            type="button"
            data-drop={`assign:horse:${building}:${slot}`}
            aria-label={horse
              ? `${horse.name} helye a(z) ${ASSIGN_BUILDING_LABELS[building]} épületben${pregnant ? `, vemhes, ellés kb. ${horse.pregnantWeeksLeft} hét múlva` : resting ? ", automatikus pihenésen, a helye fenntartva" : ""} — kattints az adatlapért`
              : active
                ? `Üres lóhely ${slot + 1} a(z) ${ASSIGN_BUILDING_LABELS[building]} épületben${building === "breeding" ? (slot % 2 === 0 ? " (kanca)" : " (mén)") : ""}`
                : `Inaktív lóhely ${slot + 1} a(z) ${ASSIGN_BUILDING_LABELS[building]} épületben — előbb egy embert kell beosztani a hozzá tartozó helyre`}
            title={horse
              ? pregnant
                ? `${horse.name} vemhes, az ellésig itt marad (kb. ${horse.pregnantWeeksLeft} hét)`
                : resting
                  ? `${horse.name} automatikus pihenésen van a főistállóban; a helye fenntartva marad, ${state.autoRest.resumeThreshold}% erőnlétnél folytatja. A piros × gombbal kézzel felülírhatod.`
                  : `${horse.name} — kattints az adatlapért; a piros × gombbal leveheted innen`
              : active
                ? "Húzz ide egy lovat fentről"
                : building === "breeding"
                  ? "Munkás nélkül ide nem oszthatsz be lovat: előbb húzz egy embert a pár kalapos helyére"
                  : "Inaktív hely: előbb húzz egy embert a hozzá tartozó helyre (egy ember két lóhelyet aktivál)"}
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-all sm:h-10 sm:w-10 ${horse ? "" : "slot-empty"}`}
            style={{
              border: horse ? "2.5px solid #c19a3d" : undefined,
              boxShadow: valid === true
                ? "0 0 0 3.5px rgba(233,196,106,0.85), 0 3px 8px rgba(40,20,4,0.4)"
                : horse ? "0 3px 8px rgba(40,20,4,0.4)" : undefined,
              opacity: !active && !horse ? 0.38 : drag && valid === false ? 0.45 : 1,
              filter: !active && !horse ? "grayscale(0.8) brightness(0.75)" : undefined,
            }}
            onClick={() => { if (horse && !drag) openHorse(horse.id); }}
            onContextMenu={(e) => {
              e.preventDefault();
              if (horse && !pregnant) transact((d) => { clearHorseTask(d, horse.id); return `${horse.name} kikerült innen.`; });
            }}
          >
            {horse
              ? (
                <span style={{ opacity: resting ? 0.45 : 1, filter: resting ? "saturate(0.45)" : undefined }} className="block">
                  <Portrait sheet="horse" index={horse.portrait} size={32} round alt={horse.name} />
                </span>
              )
              : <span className="text-[16px] leading-none opacity-70" aria-hidden>♞</span>}
          </button>
          {resting && (
            <span
              className="absolute -left-1.5 -top-1.5 flex h-[19px] w-[19px] items-center justify-center rounded-full border-2 border-[#fdf6dd] bg-[#3c4a57] text-white shadow"
              aria-hidden title="Automatikus pihenés"
            >
              <Moon size={11} />
            </span>
          )}
          {pregnant && (
            <span
              className="absolute -left-1.5 -top-1.5 flex h-[19px] items-center gap-0.5 rounded-full border-2 border-[#fdf6dd] bg-[#e8d5ae] px-1 text-[9px] font-black text-[#8a3b26] shadow"
              aria-hidden
              title={`Vemhes — ellés kb. ${horse?.pregnantWeeksLeft} hét múlva`}
            >
              ♥{horse?.pregnantWeeksLeft}
            </span>
          )}
          {horse && !pregnant && (
            <button
              type="button"
              className="remove-x"
              aria-label={`${horse.name} eltávolítása a(z) ${ASSIGN_BUILDING_LABELS[building]} beosztásából`}
              title={`${horse.name} levétele innen`}
              onClick={() => transact((d) => {
                clearHorseTask(d, horse.id);
                return `${horse.name} kikerült a(z) ${ASSIGN_BUILDING_LABELS[building]} beosztásából.`;
              })}
            >
              <X size={13} strokeWidth={3.2} aria-hidden />
            </button>
          )}
        </span>
        {building === "breeding" && (
          <span className="mt-px text-[9px] font-bold leading-none text-[#5f4127]">{slot % 2 === 0 ? "kanca" : "mén"}</span>
        )}
      </span>
    );
  };

  const staffSlot = (slot: number) => {
    const occupantId = occupantStaff(state, building, slot);
    const person = state.staff.find((s) => s.id === occupantId) ?? null;
    const valid = drag?.kind === "staff"
      ? validateStaffAssignment(state, building, slot, drag.id) === null
      : null;
    return (
      <span key={`s-${slot}`} className="relative block">
        <button
          type="button"
          data-drop={`assign:staff:${building}:${slot}`}
          aria-label={person
            ? `${person.name} helye a(z) ${ASSIGN_BUILDING_LABELS[building]} épületben — kattints az adatlapért`
            : `Üres alkalmazotti hely ${slot + 1} a(z) ${ASSIGN_BUILDING_LABELS[building]} épületben`}
          title={person
            ? `${person.name} — kattints az adatlapért; a piros × gombbal leveheted innen${building === "regen" ? " (a lovak felügyelő nélkül is maradnak)" : " (a hozzá tartozó lovak is felszabadulnak)"}`
            : isGroupedBuilding(building)
              ? "Húzz ide egy embert balról — a csoport két lóhelye aktiválódik"
              : building === "regen"
                ? "Húzz ide egy embert balról — a csoport legfeljebb két lovának regenerációját gyorsítja az állatkezelésével; ló nélküle is pihenhet itt"
                : "Húzz ide egy munkást balról (alkalmazott vagy te magad) — csak utána oszthatsz be kancát és mént ehhez a párhoz"}
          className={`flex h-9 w-9 items-center justify-center rounded-[9px] transition-all sm:h-10 sm:w-10 ${person ? "" : "slot-empty"}`}
          style={{
            border: person ? (person.isPlayer ? "2.5px solid #8a3b26" : "2.5px solid #c19a3d") : undefined,
            boxShadow: valid === true
              ? "0 0 0 3.5px rgba(233,196,106,0.85), 0 3px 8px rgba(40,20,4,0.4)"
              : person ? "0 3px 8px rgba(40,20,4,0.4)" : undefined,
            opacity: drag && valid === false ? 0.45 : 1,
          }}
          onClick={() => { if (person && !drag) openStaff(person.id); }}
          onContextMenu={(e) => {
            e.preventDefault();
            if (person) transact((d) => { clearStaffTask(d, person.id); return `${person.name} kikerült innen.`; });
          }}
        >
          {person
            ? <Portrait sheet="staff" index={person.portrait} size={32} alt={person.name} />
            : <HatIcon size={22} />}
        </button>
        {person && (
          <button
            type="button"
            className="remove-x"
            aria-label={`${person.name} eltávolítása a(z) ${ASSIGN_BUILDING_LABELS[building]} beosztásából`}
            title={`${person.name} levétele innen`}
            onClick={() => transact((d) => {
              clearStaffTask(d, person.id);
              return `${person.name} kikerült a(z) ${ASSIGN_BUILDING_LABELS[building]} beosztásából${building === "regen" ? ", a lovak felügyelő nélkül maradnak" : ", a hozzá tartozó lovak felszabadultak"}.`;
            })}
          >
            <X size={13} strokeWidth={3.2} aria-hidden />
          </button>
        )}
      </span>
    );
  };

  // Meg nem épített épülethez nem tartozik beosztási ablak.
  if (!slots.built) return null;
  const groupCount = Math.ceil(slots.horseSlots / 2);
  // Csak a lényeg: cím és leírás nélkül, kizárólag a csoportok helyei
  // (felül a lóhelyek, alattuk a hozzájuk tartozó emberhely). Az épület
  // saját felülete a táblájára kattintva nyílik meg.
  return (
    <div
      className="assign-window assign-bubble fade-in absolute z-30 w-max -translate-x-1/2 px-1.5 py-1.5"
      data-building={building}
      style={{
        left: `clamp(185px, ${pos.x}%, calc(100% - 150px))`,
        top: `${pos.y}%`,
        maxWidth: "min(300px, 64vw)",
      }}
      aria-label={`${ASSIGN_BUILDING_LABELS[building]} beosztása`}
      title={ASSIGN_BUILDING_LABELS[building]}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
    >
      <div className="assign-slots flex flex-wrap justify-center gap-1">
        {Array.from({ length: groupCount }, (_, group) => (
          <span
            key={group}
            className="flex flex-col items-center gap-1 rounded-[9px] border border-dashed border-[#c9a86a] bg-[rgba(255,250,232,0.45)] px-1 py-1"
          >
            <span className="flex gap-1">
              {[group * 2, group * 2 + 1]
                .filter((slot) => slot < slots.horseSlots)
                .map((slot) => horseSlot(slot))}
            </span>
            {group < slots.staffSlots && staffSlot(group)}
          </span>
        ))}
      </div>
    </div>
  );
}


// ── Közös ablakkeret ─────────────────────────────────────────────────────────
function OverlayPanel({ title, icon, children, onClose, wide, fixedHeight }: {
  title: string; icon?: string; children: React.ReactNode; onClose: () => void; wide?: boolean;
  /** Rögzített ablkméret: a tartalom az ablakon belül görgethető, így
   *  nevezéskor vagy üzenet megjelenésekor sem ugrál a képméret. */
  fixedHeight?: boolean;
}) {
  return (
    <div className={`absolute inset-0 z-40 bg-black/45 pb-8 pl-[78px] pr-2 pt-[104px] sm:pb-10 sm:pl-[92px] sm:pr-4 ${fixedHeight ? "overflow-hidden" : "overflow-y-auto"}`}
      role="dialog" aria-modal="true" aria-label={title}>
      <div className={`parchment fade-in relative mx-auto mb-4 rounded-md p-4 sm:p-5 ${wide ? "max-w-4xl" : "max-w-xl"} ${fixedHeight ? "scroll-thin h-full overflow-y-auto" : ""}`}>
        <div className="mb-3 flex items-start justify-between gap-3 border-b-2 border-[#8a6a3b] pb-2">
          <h2 className="font-display text-xl">
            {icon && <span className="mr-2" aria-hidden>{icon}</span>}{title}
          </h2>
          <button type="button" aria-label="Bezárás" className="btn-parch px-2.5 py-0.5" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── Heti pénzügyi előrejelzés (a pénzre kattintva és a ház Pénzügyek fülén) ──
function WeeklyForecastPanel({ state }: { state: GameState }) {
  const forecast = weeklyForecast(state);
  const row = (label: string, value: number, strong = false, signed = false) => (
    <div className={`flex justify-between gap-3 border-b border-[#c9a86a]/60 pb-0.5 ${strong ? "font-display text-base font-bold" : ""}`}>
      <dt>{label}</dt>
      <dd className={value < 0 ? "font-semibold text-[#93331c]" : value > 0 && strong ? "font-semibold text-[#3f6126]" : "font-semibold"}>
        {value > 0 && signed ? "+" : ""}{fmt(value)}
      </dd>
    </div>
  );
  return (
    <div>
      <dl className="space-y-1 text-sm">
        {forecast.salaryRows.length > 0 ? (
          forecast.salaryRows.map((r) => (
            <div key={r.name} className="flex justify-between gap-3 border-b border-[#c9a86a]/60 pb-0.5">
              <dt>Fizetés: {r.name}</dt>
              <dd className="font-semibold">−{fmt(r.amount)}</dd>
            </div>
          ))
        ) : (
          <div className="flex justify-between gap-3 border-b border-[#c9a86a]/60 pb-0.5">
            <dt>Alkalmazotti fizetések</dt>
            <dd className="font-semibold">{fmt(0)}</dd>
          </div>
        )}
        {row(`Lovak ellátása (${forecast.horseCount} ló × ${forecast.upkeepPerHorse} $)`, -forecast.upkeep)}
        {row("Összes heti fix kiadás", -forecast.totalExpenses, true)}
        {row(
          forecast.lovardaHorseCount > 0
            ? `Lovardai bevétel (${forecast.lovardaHorseCount} beosztott ló)`
            : "Lovardai bevétel (nincs beosztott ló)",
          forecast.lovardaIncome,
        )}
        {row("Összes heti fix bevétel", forecast.totalIncome, true, true)}
        {row(forecast.net >= 0 ? "Várható heti haszon" : "Várható heti veszteség", forecast.net, true, true)}
        {row("Várható kassza a hét zárásakor", forecast.projectedMoney, true)}
      </dl>
      <p className="mt-2 text-xs italic text-[#5f4127]">
        A jelenlegi beosztások alapján számolt fix tételek. Versenydíj,
        történeti jutalom és lóeladás nem fix bevétel, ezért nem szerepel az
        előrejelzésben.
      </p>
    </div>
  );
}

function FinanceModal({ state, onClose }: { state: GameState; onClose: () => void }) {
  return (
    <OverlayPanel title="Heti pénzügyi előrejelzés" icon="◉" onClose={onClose}>
      <p className="mb-3">
        Jelenlegi kassza:{" "}
        <strong className="font-display text-lg">{fmt(state.money)}</strong>
      </p>
      <WeeklyForecastPanel state={state} />
    </OverlayPanel>
  );
}

// ── Versenyablak: ROCKRIDGE NEWS ─────────────────────────────────────────────
function CompetitionModal({ state, comp, knowledge, pick, notice, transact, onClose }: {
  state: GameState; comp: Competition; knowledge: number; pick: PickState | null; notice: string;
  transact: (fn: (d: GameState) => string | null | void) => void;
  onClose: () => void;
}) {
  void knowledge;
  const def = disciplineDef(comp.discipline);
  const reveal = knowledgeReveal(state, comp.discipline);
  const repLevel = reputationLevel(state.reputation).level;
  const nextRep = nextReputationLevel(state.reputation);
  const placePick = (kind: "horse" | "staff", slot: number) => {
    if (!pick || pick.kind !== kind) return false;
    transact((d) => {
      const err = kind === "horse"
        ? placeEntryHorse(d, comp.id, slot, pick.id)
        : placeEntryStaff(d, comp.id, slot, pick.id);
      return err ? `!${err}` : "Nevezés rögzítve. A díjat lefoglaltuk; visszavonáskor visszafizetjük.";
    });
    return true;
  };
  return (
    <OverlayPanel title="ROCKRIDGE NEWS" onClose={onClose} wide fixedHeight>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="font-display text-lg leading-snug">{comp.name}</h3>
          {comp.special && (
            <span className="mt-1 inline-block rounded bg-[#8a3b26] px-2 py-0.5 text-xs font-bold text-[#f4ead2]">{comp.special}</span>
          )}
          <p className="mt-2 italic">{def.desc}</p>
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between border-b border-[#c9a86a]/60 pb-0.5"><dt>Versenyszám</dt><dd className="font-semibold">{def.label}</dd></div>
            <div className="flex justify-between border-b border-[#c9a86a]/60 pb-0.5"><dt>Táv / feladat</dt><dd className="font-semibold">{def.distance}</dd></div>
            <div className="flex justify-between gap-3 border-b border-[#c9a86a]/60 pb-0.5">
              <dt>Presztízsszint</dt>
              <dd className="text-right font-semibold">
                <span className="text-[#a87c2a]" aria-hidden>{"★".repeat(comp.tier)}{"☆".repeat(5 - comp.tier)}</span>{" "}
                {prestigeLabel(comp.tier)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-[#c9a86a]/60 pb-0.5">
              <dt>Győzelemért járó trófea</dt>
              <dd className="flex items-center gap-1.5 text-right font-semibold">
                <TrophyVisual tier={comp.tier} discipline={comp.discipline} size={26} />
                {prestigeDef(comp.tier).trophyDesc}
              </dd>
            </div>
            <div className="flex justify-between border-b border-[#c9a86a]/60 pb-0.5"><dt>Nevezési díj</dt><dd className="font-semibold">{fmt(comp.entryFee)} / páros</dd></div>
            <div className="flex justify-between border-b border-[#c9a86a]/60 pb-0.5"><dt>Díjalap</dt><dd className="font-semibold">{fmt(comp.prizePool)}</dd></div>
            <div className="flex justify-between border-b border-[#c9a86a]/60 pb-0.5"><dt>Ellenfelek</dt><dd className="font-semibold">{comp.opponentCount} ló</dd></div>
            <div className="flex justify-between border-b border-[#c9a86a]/60 pb-0.5"><dt>Várható fáradtság</dt><dd className="font-semibold">+{def.fatigue} pont</dd></div>
            <div className="flex justify-between gap-3 border-b border-[#c9a86a]/60 pb-0.5">
              <dt>Részvételi feltétel</dt>
              <dd className="text-right font-semibold">
                {(() => {
                  const required = competitionRequiredRepLevel(comp.tier, comp.discipline);
                  const level = REPUTATION_LEVELS.find((l) => l.level === required);
                  const repPart = required <= 1
                    ? "hírnév: nincs küszöb ✓"
                    : `${level?.threshold ?? 0} hírnévpont (${level?.label ?? ""})${repLevel >= required ? " ✓" : ` — még ${(level?.threshold ?? 0) - state.reputation} hiányzik`}`;
                  if (comp.tier <= 1) return repPart;
                  const lower = prestigeDef(comp.tier - 1);
                  const winMet = competitionWinRequirementMet(state, comp.tier, comp.discipline);
                  const winPart = `győzelem ${lower.label.toLowerCase()} ${def.label} versenyen${winMet ? " ✓" : " — még nincs"}`;
                  return `${repPart} · ${winPart}`;
                })()}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-[#c9a86a]/60 pb-0.5">
              <dt>Jelenlegi hírnév</dt>
              <dd className="text-right font-semibold">
                {state.reputation} pont · {repLevel}. szint
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-[#c9a86a]/60 pb-0.5">
              <dt>Következő hírnévszint</dt>
              <dd className="text-right font-semibold">
                {nextRep
                  ? `${prestigeLabel(nextRep.level)} · még ${nextRep.threshold - state.reputation} pont (${nextRep.threshold} ponttól), szakáganként az előző szint győzelmével`
                  : "a legmagasabb hírnévszint elérve"}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-[#c9a86a]/60 pb-0.5">
              <dt>Hírnév ezen a versenyen</dt>
              <dd className="text-right font-semibold">
                {[1, 2, 3, 4].map((place) => `${place}. +${reputationGainForPlace(place, comp.tier)}`).join(" · ")}
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-xs italic text-[#5f4127]">
            Az 5. fejezet után a történet már nem tart vissza rangosabb versenyt.
            A presztízsszintekhez hírnév kell (megyei 25, állami 80, regionális
            150, országos 400 pont), és minden versenyszámban külön legalább egy
            győzelem az eggyel alacsonyabb kategóriában — például megyei galopp
            csak megnyert helyi galopp után nevezhető. A kisebb versenyek
            magasabb hírnévnél is megmaradnak.
          </p>
          <p className="mt-2 text-sm">
            Díjak: {PRIZE_SHARES.map((share, i) => `${i + 1}. ${fmt(comp.prizePool * share)}`).join(" · ")}
          </p>
          <h4 className="font-display mt-3">Felismert képességigények</h4>
          <p className="text-xs italic text-[#5f4127]">
            {reveal.starts === 0
              ? "Még nem indultatok ebben a szakágban — a leírás ad csak támpontot. Minden indulás új ismeretet hoz."
              : `Eddig ${reveal.starts} indulás ebben a szakágban; az ismeret fokozatosan bővül.`}
          </p>
          <div className="mt-1 grid grid-cols-2 gap-x-4 text-sm">
            <div>
              <p className="font-semibold">Ló</p>
              {reveal.horseRows.map((row) => (
                <p key={row.label} className="flex justify-between gap-2">
                  <span>{row.label}</span>
                  <span className={row.importance ? "font-semibold" : "italic text-[#5f4127]"}>{row.importance ?? "ismeretlen"}</span>
                </p>
              ))}
            </div>
            <div>
              <p className="font-semibold">Lovas</p>
              {reveal.riderRows.map((row) => (
                <p key={row.label} className="flex justify-between gap-2">
                  <span>{row.label}</span>
                  <span className={row.importance ? "font-semibold" : "italic text-[#5f4127]"}>{row.importance ?? "ismeretlen"}</span>
                </p>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="relative overflow-hidden rounded-md border-2 border-[#8a6a3b]">
            <img src={ranchImg} alt={`${def.label} illusztrációja`} className="h-36 w-full object-cover sm:h-44" />
            <span className="font-display absolute bottom-2 right-3 text-5xl text-[#f4ead2] [text-shadow:0_2px_8px_rgba(0,0,0,0.8)]" aria-hidden>
              {def.icon}
            </span>
          </div>
          <h4 className="font-display mt-3">Nevezés — legfeljebb három páros</h4>
          <p className="text-sm italic text-[#5f4127]">
            Húzd a fenti ló- és bal oldali alkalmazottportrékat a helyekre, vagy kattints egy portréra,
            majd a helyre. A nevezés akkor teljes, ha ló és lovas is van; a díjat ekkor foglaljuk le,
            visszavonáskor visszafizetjük. A foglalt helyeken a piros × gombbal veheted le a lovat
            vagy a lovast, a „Páros törlése” gombbal pedig az egész párost visszavonhatod.
            {state.money < comp.entryFee && (
              <> A kassza most nem fedezi a díjat, de a nevezés hitelre is működik — a díj a tartozást
              növeli, a nyereményből törlesztheted.</>
            )}
          </p>
          {/* Rögzített magasságú üzenetsáv: nevezéskor sem ugrál az ablak. */}
          <div className="mt-2 min-h-[54px]">
            {notice && (
              <p role="status" className="parch-card px-3 py-2 text-sm font-semibold">{notice}</p>
            )}
            {pick && (
              <p className="mt-1 rounded border border-[#c19a3d] bg-[#f4ead2] px-2 py-1 text-sm font-semibold">
                Kiválasztva: {pick.kind === "horse"
                  ? state.horses.find((h) => h.id === pick.id)?.name
                  : state.staff.find((s) => s.id === pick.id)?.name} — most kattints egy {pick.kind === "horse" ? "lóhelyre" : "lovashelyre"}.
              </p>
            )}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((slot) => {
              const entry = state.entries.find((e) => e.competitionId === comp.id && e.slot === slot);
              const horse = state.horses.find((h) => h.id === entry?.horseId) ?? null;
              const rider = state.staff.find((s) => s.id === entry?.staffId) ?? null;
              const outlook = horse ? competitionOutlook(state, comp, horse, rider ?? undefined) : null;
              return (
                <div key={slot} className="parch-card p-2 text-center">
                  <p className="text-xs font-bold">{slot + 1}. páros</p>
                  <span className="relative mx-auto mt-1 block w-fit">
                    <button
                      type="button"
                      data-drop={`entry:horse:${comp.id}:${slot}`}
                      aria-label={horse ? `${horse.name} nevezési helye` : `Üres lóhely a(z) ${slot + 1}. párosban`}
                      title={horse ? `${horse.name} — a piros × gombbal vonhatod vissza a nevezését` : "Húzz ide egy lovat fentről"}
                      className={`flex h-14 w-14 items-center justify-center rounded-full ${horse ? "border-[2.5px] border-[#c19a3d] bg-[#f7efdb]" : "slot-empty"}`}
                      style={{ boxShadow: pick?.kind === "horse" ? "0 0 0 3.5px rgba(233,196,106,0.8)" : undefined }}
                      onClick={() => { placePick("horse", slot); }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        transact((d) => { clearEntrySlot(d, comp.id, slot); return "A páros nevezése törölve, a díjat visszafizettük."; });
                      }}
                    >
                      {horse
                        ? <Portrait sheet="horse" index={horse.portrait} size={48} round alt={horse.name} />
                        : <span className="text-2xl opacity-70" aria-hidden>♞</span>}
                    </button>
                    {horse && (
                      <button
                        type="button"
                        className="remove-x"
                        aria-label={`${horse.name} eltávolítása a versenynevezésből`}
                        title={`${horse.name} nevezésének visszavonása`}
                        onClick={() => transact((d) => {
                          removeEntryHorse(d, horse.id);
                          return `${horse.name} nevezése visszavonva, a díjat visszafizettük.`;
                        })}
                      >
                        <X size={13} strokeWidth={3.2} aria-hidden />
                      </button>
                    )}
                  </span>
                  <p className="mt-0.5 truncate text-xs font-semibold">{horse?.name ?? "— ló —"}</p>
                  <span className="relative mx-auto mt-1 block w-fit">
                    <button
                      type="button"
                      data-drop={`entry:staff:${comp.id}:${slot}`}
                      aria-label={rider ? `${rider.name} lovashelye` : `Üres lovashely a(z) ${slot + 1}. párosban`}
                      title={rider ? `${rider.name} — a piros × gombbal veheted le a lovashelyről` : "Húzz ide egy alkalmazottat balról"}
                      className={`flex h-14 w-14 items-center justify-center rounded-[10px] ${rider ? "border-[2.5px] border-[#c19a3d] bg-[#f7efdb]" : "slot-empty"}`}
                      style={{ boxShadow: pick?.kind === "staff" ? "0 0 0 3.5px rgba(233,196,106,0.8)" : undefined }}
                      onClick={() => { placePick("staff", slot); }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        transact((d) => { clearEntrySlot(d, comp.id, slot); return "A páros nevezése törölve, a díjat visszafizettük."; });
                      }}
                    >
                      {rider
                        ? <Portrait sheet="staff" index={rider.portrait} size={48} alt={rider.name} />
                        : <HatIcon size={30} />}
                    </button>
                    {rider && (
                      <button
                        type="button"
                        className="remove-x"
                        aria-label={`${rider.name} eltávolítása a lovashelyről`}
                        title={`${rider.name} levétele a lovashelyről`}
                        onClick={() => transact((d) => {
                          removeEntryStaff(d, rider.id);
                          return `${rider.name} lovasnevezése visszavonva.`;
                        })}
                      >
                        <X size={13} strokeWidth={3.2} aria-hidden />
                      </button>
                    )}
                  </span>
                  <p className="mt-0.5 truncate text-xs font-semibold">{rider?.name ?? "— lovas —"}</p>
                  {outlook && (
                    <p className="mt-1 text-[11px] leading-tight">
                      Győzelmi esély: <strong>kb. {Math.round(outlook.winChance * 100)}%</strong><br />
                      {outlook.label} · várható hely: {outlook.placeLow}–{outlook.placeHigh}.
                    </p>
                  )}
                  {(horse || rider) && (
                    <button
                      type="button"
                      className="btn-parch mt-1.5 w-full px-2 py-0.5 text-[11px] font-bold text-[#93331c]"
                      aria-label={`A(z) ${slot + 1}. páros nevezésének törlése`}
                      onClick={() => transact((d) => {
                        clearEntrySlot(d, comp.id, slot);
                        return "A páros nevezése törölve, a díjat visszafizettük.";
                      })}
                    >
                      ✕ Páros törlése
                    </button>
                  )}
                  <div className="mt-1.5 space-y-1">
                    <select
                      aria-label={`Ló választása a(z) ${slot + 1}. párosba`}
                      className="entry-select w-full text-xs"
                      value={horse?.id ?? ""}
                      onChange={(e) => {
                        const horseId = e.target.value;
                        transact((d) => {
                          if (!horseId) {
                            if (horse) removeEntryHorse(d, horse.id);
                            return null;
                          }
                          const err = placeEntryHorse(d, comp.id, slot, horseId);
                          return err ? `!${err}` : null;
                        });
                      }}
                    >
                      <option value="">— ló —</option>
                      {state.horses.map((h) => (
                        <option key={h.id} value={h.id}>{h.name} (erőnlét {Math.round(fitnessOf(h))}%)</option>
                      ))}
                    </select>
                    <select
                      aria-label={`Lovas választása a(z) ${slot + 1}. párosba`}
                      className="entry-select w-full text-xs"
                      value={rider?.id ?? ""}
                      onChange={(e) => {
                        const staffId = e.target.value;
                        transact((d) => {
                          if (!staffId) {
                            if (rider) removeEntryStaff(d, rider.id);
                            return null;
                          }
                          const err = placeEntryStaff(d, comp.id, slot, staffId);
                          return err ? `!${err}` : null;
                        });
                      }}
                    >
                      <option value="">— lovas —</option>
                      {state.staff.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="parch-card mt-3 px-3 py-2 pb-2.5 text-sm leading-relaxed">
            Kassza: <strong>{fmt(state.money)}</strong> · A verseny a hét váltásakor zajlik. A nevezés
            teljes heti beosztás: ugyanabban a hétben a ló és a lovas nem edzhet, nem dolgozhat
            a lovardában, nem regenerálódhat és nem tenyészhet. Másik helyre húzva az előző
            feladat vagy nevezés megszűnik, a díjat visszafizetjük.
          </p>
        </div>
      </div>
    </OverlayPanel>
  );
}

// ── Véletlenszerű esemény: azonnali felugró ablak, döntés kötelező ──────────
function RandomEventModal({ state, event, pick, notice, transact, showNotice }: {
  state: GameState; event: RandomEvent; pick: PickState | null; notice: string;
  transact: (fn: (d: GameState) => string | null | void) => void;
  showNotice: (text: string) => void;
}) {
  void showNotice;
  const horse = state.horses.find((h) => h.id === event.horseId) ?? null;
  const person = state.staff.find((s) => s.id === event.staffId) ?? null;
  const ready = (!event.needsHorse || horse) && (!event.needsStaff || person);
  const eventDef = event.discipline ? disciplineDef(event.discipline) : null;
  const outlook = horse ? eventHorseOutlook(event, horse) : null;
  const policeOffer = eventDef?.kind === "event-police" && horse
    ? Math.round(marketValue(horse) * 1.5 / 10) * 10
    : null;
  const placePick = (kind: "horse" | "staff") => {
    if (!pick || pick.kind !== kind) return;
    transact((d) => {
      if (!d.randomEvent) return null;
      if (kind === "horse") d.randomEvent.horseId = pick.id;
      else d.randomEvent.staffId = pick.id;
      return null;
    });
  };
  const slotButton = (kind: "horse" | "staff") => {
    const occupant = kind === "horse" ? horse : person;
    return (
      <span className="flex flex-col items-center gap-1">
        <span className="relative block">
          <button
            type="button"
            data-drop={`event:${kind}`}
            aria-label={occupant
              ? `${occupant.name} az esemény ${kind === "horse" ? "ló" : "ember"} helyén`
              : `Üres ${kind === "horse" ? "ló" : "ember"} hely az eseményhez — húzz ide egy portrét`}
            title={occupant ? occupant.name : `Húzz ide egy ${kind === "horse" ? "lovat fentről" : "embert balról"}, vagy kattints egy portréra, majd ide`}
            className={`flex h-16 w-16 items-center justify-center ${kind === "horse" ? "rounded-full" : "rounded-[12px]"} ${occupant ? "border-[2.5px] border-[#c19a3d] bg-[#f7efdb]" : "slot-empty"}`}
            style={{ boxShadow: pick?.kind === kind ? "0 0 0 3.5px rgba(233,196,106,0.85)" : undefined }}
            onClick={() => placePick(kind)}
          >
            {occupant
              ? <Portrait sheet={kind} index={occupant.portrait} size={54} round={kind === "horse"} alt={occupant.name} />
              : kind === "horse"
                ? <span className="text-3xl opacity-70" aria-hidden>♞</span>
                : <HatIcon size={34} />}
          </button>
          {occupant && (
            <button
              type="button" className="remove-x"
              aria-label={`${occupant.name} eltávolítása az eseményből`}
              title={`${occupant.name} levétele az eseményről`}
              onClick={() => transact((d) => {
                if (!d.randomEvent) return null;
                if (kind === "horse") d.randomEvent.horseId = null;
                else d.randomEvent.staffId = null;
                return null;
              })}
            >
              <X size={13} strokeWidth={3.2} aria-hidden />
            </button>
          )}
        </span>
        <span className="text-xs font-bold">{occupant?.name ?? (kind === "horse" ? "— ló —" : "— ember —")}</span>
        <select
          aria-label={kind === "horse" ? "Ló választása az eseményhez" : "Ember választása az eseményhez"}
          className="entry-select w-36 text-xs"
          value={occupant?.id ?? ""}
          onChange={(e) => {
            const id = e.target.value || null;
            transact((d) => {
              if (!d.randomEvent) return null;
              if (kind === "horse") d.randomEvent.horseId = id;
              else d.randomEvent.staffId = id;
              return null;
            });
          }}
        >
          <option value="">{kind === "horse" ? "— ló —" : "— ember —"}</option>
          {(kind === "horse" ? state.horses : state.staff).map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </select>
      </span>
    );
  };
  return (
    <OverlayPanel title={event.title} icon={event.icon} onClose={() => {
      transact((d) => (d.randomEvent ? skipRandomEvent(d, d.randomEvent) : null));
    }}>
      <p>{event.body}</p>
      {(event.needsHorse || event.needsStaff) && (
        <>
          <p className="mt-2 text-sm italic text-[#5f4127]">
            Húzd a portrékat a helyekre (vagy kattints egy portréra, majd a helyre).
            Az esemény kivétel a heti beosztás alól: a résztvevők normál feladata
            és versenynevezése változatlanul megmarad.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-6">
            {event.needsHorse && slotButton("horse")}
            {event.needsStaff && slotButton("staff")}
          </div>
        </>
      )}
      {eventDef && horse && outlook && (
        <p className="parch-card mt-3 px-3 py-2 text-sm">
          {eventDef.kind === "event-appearance" ? (
            <>{horse.name} megjelenésével a díj biztos: <strong>+{fmt(event.money)}</strong>,
            képesség nem számít.</>
          ) : eventDef.kind === "event-police" ? (
            <>{horse.name} esélye a vizsgán: <strong>{outlook.label}</strong> (kb. {Math.round(outlook.chance * 100)}%).
            Pénzdíj nincs; siker esetén a seriff hivatala <strong>{fmt(policeOffer ?? 0)}</strong> vételi
            ajánlatot tesz — a piaci érték másfélszeresét —, amelyet elfogadhatsz vagy elutasíthatsz.</>
          ) : (
            <>{horse.name} esélye: <strong>{outlook.label}</strong> (kb. {Math.round(outlook.chance * 100)}%).
            Csak a ló képességei és erőnléte számítanak, szakági képzettség nem;
            ember nem kell hozzá, a szervezők adják a lovast.</>
          )}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {event.money > 0 && <span>Jutalom: <strong>+{fmt(event.money)}</strong></span>}
        {event.reputation > 0 && <span>Hírnév: <strong>+{event.reputation}</strong></span>}
        {event.fatigueCost > 0 && <span>A ló erőnléte <strong>−{event.fatigueCost}%</strong></span>}
        {event.xp > 0 && <span>Tapasztalat: <strong>+{event.xp} XP</strong></span>}
      </div>
      {notice && <p role="status" className="parch-card mt-3 px-3 py-2 text-sm font-semibold">{notice}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button" className="btn-leather px-4 py-2" disabled={!ready}
          onClick={() => transact((d) => {
            if (!d.randomEvent) return null;
            const result = applyRandomEvent(d, d.randomEvent);
            return result.startsWith("Előbb") ? `!${result}` : result;
          })}
        >
          {event.completeLabel}
        </button>
        <button
          type="button" className="btn-parch px-4 py-2"
          onClick={() => transact((d) => (d.randomEvent ? skipRandomEvent(d, d.randomEvent) : null))}
        >
          {event.skipLabel}
        </button>
      </div>
      {!ready && (
        <p className="mt-2 text-sm font-semibold text-[#93331c]">
          A teljesítéshez {event.needsHorse && !horse ? "ló" : ""}{event.needsHorse && !horse && event.needsStaff && !person ? " és " : ""}{event.needsStaff && !person ? "ember" : ""} szükséges.
        </p>
      )}
    </OverlayPanel>
  );
}

// ── Versenyeredmények: táblázat minden indulóval, versenyfülekkel ───────────
function RaceResultsModal({ report, onClose }: {
  report: WeekReport; onClose: () => void;
}) {
  const [tab, setTab] = useState(0);
  const race = report.races[Math.min(tab, report.races.length - 1)];
  if (!race) return null;
  const medalColor = (place: number) =>
    place === 1 ? "#a87c2a" : place === 2 ? "#7d7d7d" : place === 3 ? "#9a5a2e" : undefined;
  const page = Math.min(tab, report.races.length - 1);
  return (
    <OverlayPanel title="Versenyeredmények" icon="⚑" onClose={onClose} wide>
      {report.races.length > 1 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button" className="btn-parch flex items-center px-2 py-1.5"
            aria-label="Előző verseny eredménye" disabled={page <= 0}
            onClick={() => setTab(Math.max(0, page - 1))}
          >
            <ChevronLeft size={17} aria-hidden />
          </button>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Versenyek">
            {report.races.map((r, i) => (
              <button
                key={r.competitionId} type="button" role="tab" aria-selected={page === i}
                className={`btn-leather px-3 py-1.5 text-sm ${page === i ? "active" : ""}`}
                onClick={() => setTab(i)}
              >
                {disciplineDef(r.discipline).icon} {disciplineDef(r.discipline).label} {"★".repeat(r.tier)}
              </button>
            ))}
          </div>
          <button
            type="button" className="btn-parch flex items-center px-2 py-1.5"
            aria-label="Következő verseny eredménye" disabled={page >= report.races.length - 1}
            onClick={() => setTab(Math.min(report.races.length - 1, page + 1))}
          >
            <ChevronRight size={17} aria-hidden />
          </button>
          <span className="ml-auto text-sm font-bold" aria-label={`${page + 1}. oldal a(z) ${report.races.length} közül`}>
            {page + 1} / {report.races.length}
          </span>
        </div>
      )}
      <h3 className="font-display text-lg leading-snug">
        {race.name}{" "}
        <span className="text-[#a87c2a]" aria-label={`${race.tier} csillagos, ${prestigeLabel(race.tier)}`}>
          {"★".repeat(race.tier)}{"☆".repeat(5 - race.tier)}
        </span>
      </h3>
      <p className="text-sm">
        {disciplineDef(race.discipline).label} · <strong>{prestigeLabel(race.tier)}</strong>
        {race.reputationGain > 0 && <> · szerzett farmhírnév: <strong>+{race.reputationGain}</strong></>}
      </p>
      {race.trophy && (
        <div className="parch-card mt-3 flex flex-wrap items-center gap-3 p-3" role="status">
          <TrophyVisual tier={race.trophy.tier} discipline={race.discipline} size={52} />
          <div>
            <p className="font-display text-[17px] leading-tight">Trófea a farmnak: {race.trophy.label}</p>
            <p className="text-sm">
              {race.trophy.desc} — {race.trophy.horseName} győzelméért
              {race.trophy.riderName ? ` (${race.trophy.riderName})` : ""}.
              A tulajdonosi ház trófeaszobájában találod.
            </p>
          </div>
        </div>
      )}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-[#8a6a3b] text-left">
              <th className="py-1.5 pr-2">Helyezés</th>
              <th className="py-1.5 pr-2">Ló</th>
              <th className="py-1.5 pr-2">Lovas</th>
              <th className="py-1.5 pr-2">Ranch</th>
              <th className="py-1.5 pr-2 text-right">Eredmény</th>
              <th className="py-1.5 text-right">Díj</th>
            </tr>
          </thead>
          <tbody>
            {race.rows.map((row) => (
              <tr
                key={`${row.place}-${row.horseName}`}
                className="border-b border-[#c9a86a]/60"
                style={row.isPlayer
                  ? { background: "rgba(233,196,106,0.4)", fontWeight: 700 }
                  : undefined}
              >
                <td className="py-1.5 pr-2">
                  <span className="inline-flex items-center gap-1">
                    {row.place <= 3 && (
                      <Medal size={17} style={{ color: medalColor(row.place) }} aria-hidden />
                    )}
                    <strong>{row.place}.</strong>
                  </span>
                </td>
                <td className="py-1.5 pr-2">{row.horseName}{row.isPlayer ? " ★" : ""}</td>
                <td className="py-1.5 pr-2">{row.riderName}</td>
                <td className="py-1.5 pr-2">{row.ranchName}</td>
                <td className="py-1.5 pr-2 text-right">{row.score.toLocaleString("hu-HU")}</td>
                <td className="py-1.5 text-right font-semibold">{row.prize > 0 ? fmt(row.prize) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {race.rows.filter((r) => r.isPlayer && r.feedback).map((row) => (
        <p key={row.horseName} className="mt-2 text-sm italic text-[#5f4127]">
          {row.feedback}
        </p>
      ))}
      <p className="mt-3 text-sm">
        Heti pénzügyek: bevétel <strong className="text-[#5c6b3c]">+{fmt(report.income)}</strong> ·
        kiadás <strong className="text-[#8a3b26]">−{fmt(report.expenses)}</strong>
        {report.reputationChange !== 0 && <> · hírnév {report.reputationChange > 0 ? "+" : ""}{report.reputationChange}</>}
      </p>
      <button type="button" className="btn-leather mt-4 px-5 py-2" onClick={onClose}>
        Folytatás
      </button>
    </OverlayPanel>
  );
}

function SettingsModal({ state, activeSlot, uiScale, onUiScale, onClose, onSwitchSlot, onNewGame, onManualSave, onPauseAndClose }: {
  state: GameState; activeSlot: number;
  uiScale: number; onUiScale: (scale: number) => void;
  onClose: () => void;
  onSwitchSlot: (slot: number) => void;
  onNewGame: (slot: number) => void;
  onManualSave: () => void;
  onPauseAndClose: () => void;
}) {
  const saves = useQuery({ queryKey: ["saves"], queryFn: () => api.listSaves({}) });
  const [confirmNew, setConfirmNew] = useState<number | null>(null);
  const [confirmFresh, setConfirmFresh] = useState(false);
  const [section, setSection] = useState<"save" | "guide">("save");
  const downloadText = (content: string, filename: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const downloadStoryText = () =>
    downloadText(storyTextExport(), "ROCKRIDGE-RANCH-fokuldetesek.txt");
  const downloadRulesText = () =>
    downloadText(rulesTextExport(), "ROCKRIDGE-RANCH-szabalyrendszer-es-matek.txt");
  return (
    <OverlayPanel title="Beállítások és mentés" icon="⚙" onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Beállítások menü">
        <button
          type="button"
          className={`btn-parch px-4 py-2 ${section === "save" ? "active" : ""}`}
          aria-pressed={section === "save"}
          onClick={() => setSection("save")}
        >
          Mentés és új játék
        </button>
        <button
          type="button"
          className={`btn-parch px-4 py-2 ${section === "guide" ? "active" : ""}`}
          aria-pressed={section === "guide"}
          onClick={() => setSection("guide")}
        >
          Így játszol
        </button>
      </div>
      {section === "guide" ? (
        <>
      <h3 className="font-display">Így játszol</h3>
      <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
        <li><strong>Húzd</strong> a lovak (fent) és az emberek (balra, legfelül te magad, {DEFAULT_PROTAGONIST.name}) portréit az épületek fölé: a beosztási ablakok húzáskor jelennek meg (vagy az alsó <strong>Beosztás</strong> gombbal, illetve TAB nyomva tartásával), és akkor is, ha az épület táblája fölé viszed a kurzort. Körkarám = edzés, lovarda = vendéglovagoltatás bevételért, regeneráció = gyorsított pihenés, tenyészistálló = párosítás. Kezdéskor csak a tulajdonosi ház, a főistálló és egy nagy körkarám áll; a cowboybarakkot, a lovardát, a regenerációs és a tenyészistállót, valamint a két kis körkarámot előbb meg kell építened a <strong>tulajdonosi ház Épületek</strong> fülén — meg nem épített épülethez beosztási ablak sem tartozik. Te magad is minden munkára beosztható vagy, versenyezhetsz is, de nem bocsátható el, és nem foglalsz barakkférőhelyet. A főképernyő mérete rögzített, a beállításokban állíthatod be (70–130%).</li>
        <li>Minden körkarámnak saját edzésprogramja van (kattints a karámra): <strong>képességedzésnél</strong> a hét alapképesség egyikét fejleszted célzottan, <strong>szakági edzésnél</strong> a ló és az oktató lovas is jártasságot szerez. Szakági képzettség csak a 18 hivatalos versenyszámban van (Galopp, Quarter, Ügető, Akadályverseny, Quarter Horse, Díjugratás, Díjlovaglás, Lovastusa, Távlovaglás, Fogathajtás, Hordókerülés, Pole bending, Reining, Cutting, Working cow horse, Lasszózás, Team roping, Trail); a Ranch versatilityben a Reining, a Cutting, a Working cow horse és a Trail átlaga számít. Az alapképességek hatékonyan csak képességedzésből fejlődnek; szakági edzés és versenyzés csak elhanyagolható mértékben fejleszti őket, szakági tapasztalatot viszont mindkettő ugyanannyit ad.</li>
        <li>Minden épületben egy emberhez legfeljebb <strong>két ló</strong> tartozhat, csoportonként. Körkarámban és lovardában egy ember pontosan két lóhelyet aktivál: előbb az embert oszd be, utána a lovait; ember nélkül a lóhelyek sötétek és nem használhatók. A <strong>regenerációs istállóba ember nélkül is</strong> beosztható a ló, de a csoport felügyelője az állatkezelésével arányosan gyorsítja a saját legfeljebb két lovának regenerációját. A <strong>tenyészistállóban</strong> (három szint, szintenként egy munkás és egy pár) előbb a munkást kell beosztani — alkalmazottat vagy magadat —, csak utána a kancát és a mént; munkás nélkül ló nem osztható be. Fogantatás után a munkás és a mén felszabadul, csak a vemhes kanca marad az ellésig, utána ő is felszabadul. Egy ló és egy ember hetente csak <strong>egy normál feladatot</strong> végezhet — a versenynevezés is teljes heti beosztás. Másik helyre húzva az előző feladat megszűnik.</li>
        <li>Az idő folyamatosan halad: normál sebességen egy hét <strong>5 másodperc</strong> (2× = 2,5 mp, 4× = 1,25 mp), <strong>szóközzel</strong> megállíthatod és újraindíthatod. Portré megfogásakor, adatlapnál, naptárnál, újságnál, nevezésnél, versenyeredménynél és véletlenszerű eseménynél az idő automatikusan megáll, bezáráskor folytatódik. Nincs kötelező heti jelentés.</li>
        <li>A jobb alsó sarokban az <strong>aktuális hét hivatalos versenyei</strong> látszanak. Kattints egy kártyára a nevezéshez. Hivatalos versenyre az <strong>5. fejezettől</strong> lehet nevezni; utána a történet már nem tart vissza rangosabb szintet. A rangosabb presztízsszintekhez hírnév kell: <strong>II. megyei 25, III. állami 80, IV. regionális 150, V. országos 400 ponttól</strong> — és minden versenyszámban külön legalább egy győzelem az eggyel alacsonyabb kategóriában, tehát megyei galopp csak megnyert helyi galopp után nevezhető. Helyi versenyen az 1–4. hely 4/3/2/1 hírnévpontot ad, rangosabb versenyen ezt a presztízsszint szorozza. A kisebb versenyek később is elérhetők, a kínálat csak bővül. Egy héten több versenyre is nevezhetsz, külön lovakkal és lovasokkal; nyolc állandó rivális ranch lovai ellen versenyezhetsz. Győzelemért presztízsszint szerinti trófea jár a farmnak.</li>
        <li>Az <strong>automatikus pihenés</strong> (tulajdonosi ház → Automatikus pihenés) alapból be van kapcsolva: ha egy ismétlődő munkát végző ló erőnléte 25% alá esik, pihenni megy a főistállóba, a helye fenntartva marad, és 90%-nál folytatja a feladatát. A küszöbök csúszkával állíthatók, kézzel bármikor felülírhatod.</li>
        <li>A <strong>véletlenszerű események</strong> a hét bármely pillanatában felugró ablakban jelentkeznek, és azonnal döntened kell róluk. Ezek kivételek: már beosztott ló vagy ember is részt vehet, a normál beosztás megmarad. A lovasíjászat, lovastorna, trükklovaglás, pólótorna és súlyhúzó verseny csak eseményként jelenik meg, csak lovat kér, és a ló képességei döntenek; a vándorcirkusz, westernfilm-forgatás, Wild West Show, városi felvonulás és marhaterelés szintén csak esemény, ahol semmilyen képesség nem számít, csak hogy a ló lovassal megjelenik. A rendőrségi alkalmassági vizsga sikeréért pénzdíj helyett vételi ajánlat jár a piaci érték másfélszereséért.</li>
        <li>Az <strong>újságban</strong> lovakat vehetsz, álláskeresőket vehetsz fel, saját álláshirdetést adhatsz fel, és a meghirdetett lovaidra érkező ajánlatokat kezelheted. Lovat azonnal (piaci érték ~50%-áért) vagy hirdetéssel (65–85%-os ajánlatokkal) adhatsz el a főistállóbeli adatlapjáról. Alkalmazott csak megépült cowboybarakkba, szabad helyre vehető fel.</li>
        <li>A történet <strong>minden küldetését külön kell teljesíteni</strong>: a haladás a fejezet párbeszédeinek lezárása után, a küldetés felvételekor indul nulláról. A korábban elért edzés, versenyzés, vásárlás vagy más eredmény nem számít bele az aktuális küldetésbe.</li>
        <li>A lóportré zöld karikája az <strong>erőnlétet</strong> mutatja arányosan. Beosztás nélküli ló automatikusan pihen; a regenerációs istálló gyorsabb. A lovak képességeit csak becsülni tudod — minél jobb valakinek a <strong>lóismerete</strong>, annál pontosabb a becslés. A kitöltött jelölés a jelenlegi képesség, a <strong>bordó keret</strong> az ismert lehetséges potenciál; verseny, képesség- és szakági edzés, valamint felügyelt regeneráció szűkíti ezt a sávot. A beosztást a piros × gombbal szüntetheted meg, TAB-bal áttekintheted az összes beosztást.</li>
      </ol>
        </>
      ) : (
        <>
      <div className="parch-card mb-3 flex flex-wrap items-center gap-3 p-3">
        <span className="icon-badge" aria-hidden><Settings size={19} /></span>
        <div className="min-w-[220px] flex-1">
          <h3 className="font-display text-lg leading-tight">Képernyőméret</h3>
          <p className="text-sm">
            A főképernyő mérete rögzített — hétváltáskor, a versenykártyák
            számától vagy nevezéstől nem ugrál. Itt állíthatod be, mekkora
            legyen: <strong>{Math.round(uiScale * 100)}%</strong>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button" className="btn-parch px-2.5 py-1 text-sm font-black"
              aria-label="Képernyőméret csökkentése"
              onClick={() => onUiScale(uiScale - 0.05)}
            >
              −
            </button>
            <input
              type="range" min={70} max={130} step={5}
              value={Math.round(uiScale * 100)}
              aria-label="Képernyőméret százalékban"
              className="min-w-[160px] flex-1 accent-[#8a3b26]"
              onChange={(e) => onUiScale(Number(e.target.value) / 100)}
            />
            <button
              type="button" className="btn-parch px-2.5 py-1 text-sm font-black"
              aria-label="Képernyőméret növelése"
              onClick={() => onUiScale(uiScale + 0.05)}
            >
              +
            </button>
            <button
              type="button" className="btn-parch px-2.5 py-1 text-sm"
              aria-label="Képernyőméret visszaállítása 100 százalékra"
              onClick={() => onUiScale(1)}
            >
              100%
            </button>
          </div>
        </div>
      </div>
      <div className="parch-card flex flex-wrap items-center gap-3 p-3">
        <span className="icon-badge" aria-hidden><Flag size={19} /></span>
        <div className="min-w-[220px] flex-1">
          <h3 className="font-display text-lg leading-tight">Új játék</h3>
          <p className="text-sm">
            {DEFAULT_PROTAGONIST.name} szerepében indulsz — karakteralkotás nincs.
            Egyetlen lóval (Rusty) és egyedüli dolgozóként kezdesz az aktív ({activeSlot}.) mentési helyen,
            csak tulajdonosi házzal, főistállóval és egy nagy körkarámmal.
          </p>
        </div>
        {confirmFresh ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">Felülírod az aktív mentést?</span>
            <button type="button" className="btn-leather px-3 py-2" onClick={() => onNewGame(activeSlot)}>
              Igen, új játék
            </button>
            <button type="button" className="btn-parch px-3 py-2" onClick={() => setConfirmFresh(false)}>Mégse</button>
          </span>
        ) : (
          <button type="button" className="btn-leather px-4 py-2" onClick={() => setConfirmFresh(true)}>
            Új játék indítása…
          </button>
        )}
      </div>
      <h3 className="font-display mt-4">Mentési helyek</h3>
      <p className="text-sm italic text-[#5f4127]">
        A játék minden módosítás után automatikusan ment az aktív helyre ({activeSlot}. hely).
      </p>
      <div className="mt-2 space-y-2">
        {[1, 2, 3].map((slot) => {
          const summary = saves.data?.slots.find((s) => s.slot === slot);
          const isActive = slot === activeSlot;
          return (
            <div key={slot} className="flex flex-wrap items-center gap-2 parch-card px-3 py-2">
              <span className="font-display">{slot}. hely{isActive ? " (aktív)" : ""}</span>
              <span className="text-sm">
                {isActive
                  ? `${dateLabel(state)} · ${state.horses.length} ló · ${employeeCount(state)} alkalmazott · ${fmt(state.money)}`
                  : summary?.exists
                    ? `${summary.month !== null && summary.week !== null ? `${MONTHS[summary.month]} W${summary.week}` : ""} · ${summary.horses ?? "?"} ló · ${summary.staff ?? "?"} alkalmazott · ${summary.money !== null && summary.money !== undefined ? fmt(summary.money) : ""}`
                    : "üres"}
              </span>
              <span className="ml-auto flex gap-1.5">
                {!isActive && (
                  <button type="button" className="btn-parch px-2.5 py-1 text-sm" onClick={() => onSwitchSlot(slot)}>
                    {summary?.exists ? "Betöltés" : "Új birtok itt"}
                  </button>
                )}
                {confirmNew === slot ? (
                  <>
                    <span className="text-sm font-semibold">Felülírod a mentést?</span>
                    <button type="button" className="btn-leather px-2.5 py-1 text-sm" onClick={() => onNewGame(slot)}>
                      Igen, új játék
                    </button>
                    <button type="button" className="btn-parch px-2.5 py-1 text-sm" onClick={() => setConfirmNew(null)}>
                      Mégse
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn-parch px-2.5 py-1 text-sm" onClick={() => setConfirmNew(slot)}>
                    Új játék…
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn-leather px-4 py-2" onClick={onManualSave}>
          Manuális mentés
        </button>
        <button type="button" className="btn-parch px-4 py-2" onClick={onClose}>
          Folytatás (játék folytatása)
        </button>
        <button type="button" className="btn-parch px-4 py-2" onClick={onPauseAndClose}>
          Mentés, szünet és kilépés a menüből
        </button>
        <button type="button" className="btn-parch px-4 py-2" onClick={downloadStoryText}>
          Főküldetések szövegének letöltése (.txt)
        </button>
        <button type="button" className="btn-parch px-4 py-2" onClick={downloadRulesText}>
          Szabályrendszer és matek letöltése (.txt)
        </button>
      </div>
      <p className="mt-2 text-sm italic text-[#5f4127]">
        A szabályrendszer sima, szerkeszthető szövegfájl: benne van a versenyek
        és az egész játék jelenlegi matematikája, a végén külön
        paraméterjegyzékkel. A .txt átírása önmagában nem módosítja a játékot,
        de a kívánt értékeket beírhatod és visszaküldheted.
      </p>
        </>
      )}
    </OverlayPanel>
  );
}

// ── Épületfejlesztés gomb (tulajdonosi házban és az épület saját felületén is) ─
function UpgradeButton({ state, building, transact }: {
  state: GameState; building: BuildingKey;
  transact: (fn: (d: GameState) => string | null | void) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const def = BUILDINGS[building];
  const level = state.buildings[building];
  if (level >= def.maxLevel) {
    return <p className="font-semibold text-[#5c6b3c]">Teljesen kiépítve ({level}. szint).</p>;
  }
  const cost = upgradeCost(state, building);
  const buildable = building === "bunkhouse" || building === "lovarda"
    || building === "smallpen1" || building === "smallpen2"
    || building === "regen" || building === "breeding";
  const label = level === 0 && buildable
    ? `Megépítés — ${fmt(cost)}`
    : `Fejlesztés ${level + 1}. szintre — ${fmt(cost)}`;
  const storyLock = storyLockMessage(state, { building });
  if (storyLock) {
    return (
      <p className="inline-flex items-center gap-1.5 font-semibold text-[#7a4a21]">
        <Lock size={16} aria-hidden /> {storyLock}
      </p>
    );
  }
  const doUpgrade = () => transact((d) => {
    const lock = storyLockMessage(d, { building });
    if (lock) return `!${lock}`;
    const c = upgradeCost(d, building);
    if (d.money < c) return `!Nincs elég pénz a fejlesztéshez (${fmt(c)} kell).`;
    if (d.buildings[building] >= def.maxLevel) return "!Ez az épület már teljesen ki van építve.";
    d.money -= c;
    d.buildings[building] += 1;
    d.discount = 0;
    d.ledger.unshift({
      label: d.buildings[building] === 1 && buildable
        ? `Megépítés: ${def.label}`
        : `Fejlesztés: ${def.label} ${d.buildings[building]}. szint`,
      amount: -c, when: dateLabel(d),
    });
    return `${def.label} elkészült (${d.buildings[building]}. szint).`;
  });
  if (cost >= 3000 && !confirming) {
    return (
      <button type="button" className="btn-leather px-3 py-1.5" disabled={state.money < cost}
        onClick={() => setConfirming(true)}>
        {label}…
      </button>
    );
  }
  if (confirming) {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">Biztosan megépíted {fmt(cost)}-ért?</span>
        <button type="button" className="btn-leather px-3 py-1.5" onClick={() => { doUpgrade(); setConfirming(false); }}>
          Igen
        </button>
        <button type="button" className="btn-parch px-3 py-1.5" onClick={() => setConfirming(false)}>Mégse</button>
      </span>
    );
  }
  return (
    <button type="button" className="btn-leather px-3 py-1.5" disabled={state.money < cost} onClick={doUpgrade}>
      {label}
    </button>
  );
}
function buildingEffectText(state: GameState, key: BuildingKey, level: number): string {
  void state;
  switch (key) {
    case "stable": return `férőhely: ${stableCapacity(level)} ló`;
    case "bunkhouse":
      return level === 0
        ? "nincs megépítve — alkalmazott még nem vehető fel"
        : `férőhely: ${bunkCapacity(level)} alkalmazott`;
    case "bigpen": return `${level} ember + ${level * 2} ló, edzésfejlődés +${(level - 1) * 8}%`;
    case "smallpen1":
    case "smallpen2":
      return level === 0
        ? "nincs megépítve"
        : `${level} ember + ${level * 2} ló, edzésfejlődés ${level === 1 ? "alap" : `+${(level - 1) * 8}%`}`;
    case "lovarda":
      return level === 0
        ? "nincs megépítve — vendéglovagoltatás még nincs"
        : `${level} ember + ${level * 2} ló vendéglovagoltatásra`;
    case "regen":
      return level === 0
        ? "nincs megépítve — a lovak csak beosztás nélkül pihenhetnek"
        : `${regenCapacity(level)} férőhely, ${regenSupervisorSlots(level)} felügyelő (max. 2 ló/ember), erőnlét +${Math.abs(regenFatigueFor({ ...state, buildings: { ...state.buildings, regen: level } }, null))}%/hét felügyelő nélkül, vele gyorsabb`;
    case "breeding":
      return level === 0
        ? "nincs megépítve — tenyésztés még nem lehetséges"
        : `${level} munkás + ${level} tenyészpár (kanca + mén) egyszerre, vemhességi esély +${(level - 1) * 6}%, párosítási díj −${(level - 1) * 10}%`;
    case "house":
      return level <= 1
        ? "épületáttekintő, pénzügyek, hírnév, trófeaszoba, történet"
        : `építési és fejlesztési kedvezmény −${(level - 1) * 6}%`;
    default: return "";
  }
}

const BUILDING_ICONS: Record<BuildingKey, SpotIcon> = {
  stable: Warehouse,
  bunkhouse: BedDouble,
  bigpen: Fence,
  smallpen1: Fence,
  smallpen2: Fence,
  lovarda: RidingIcon,
  regen: Plus,
  breeding: Dna,
  house: House,
};
const BUILDING_ORDER: BuildingKey[] = [
  "stable", "bunkhouse", "bigpen", "smallpen1", "smallpen2",
  "lovarda", "regen", "breeding", "house",
];

/** Központi épületáttekintő a tulajdonosi házban: minden épület építhető és
 *  fejleszthető innen, ugyanazzal a központi állapottal, mint a saját
 *  felületükön. */
function BuildingOverview({ state, transact }: {
  state: GameState;
  transact: (fn: (d: GameState) => string | null | void) => void;
}) {
  return (
    <div>
      <p className="mb-3 text-sm">
        A farm minden épülete egy helyen: a meg nem épített épületek itt
        építhetők meg, a meglévők itt fejleszthetők. Az épületek saját
        felületéről is elérhető ugyanez a fejlesztés.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {BUILDING_ORDER.map((key) => {
          const def = BUILDINGS[key];
          const level = state.buildings[key];
          const built = level >= 1;
          const Icon = BUILDING_ICONS[key];
          const slots = key === "stable" || key === "bunkhouse" || key === "house"
            ? null
            : buildingSlots(state, key as AssignBuilding);
          const maxSlots = key === "stable" || key === "bunkhouse" || key === "house"
            ? null
            : buildingSlots(
                { ...state, buildings: { ...state.buildings, [key]: def.maxLevel } },
                key as AssignBuilding,
              );
          const capacityText = key === "stable"
            ? `férőhely ${stableCapacity(level)}/${stableCapacity(def.maxLevel)} ló`
            : key === "bunkhouse"
              ? `férőhely ${bunkCapacity(level)}/${bunkCapacity(def.maxLevel)} alkalmazott`
              : slots && maxSlots
                ? `helyek: ${slots.staffSlots} ember + ${slots.horseSlots} ló (max. ${maxSlots.staffSlots} ember + ${maxSlots.horseSlots} ló)`
                : "adminisztrációs központ";
          return (
            <div key={key} className="parch-card flex flex-col gap-2 p-3">
              <div className="flex items-center gap-2.5">
                <span className="icon-badge" aria-hidden><Icon size={19} /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-[17px] leading-tight">{def.label}</h3>
                  <p className="text-xs font-semibold text-[#5f4127]">
                    {built ? `Megépítve · ${level}/${def.maxLevel}. szint` : "Még nincs megépítve"}
                  </p>
                </div>
                {!built && <Lock size={17} aria-hidden className="text-[#8a6a3b]" />}
              </div>
              <p className="text-sm">{capacityText}</p>
              <p className="text-sm text-[#5f4127]">
                {built ? buildingEffectText(state, key, level) : def.desc}
              </p>
              {level < def.maxLevel && (
                <p className="text-sm">
                  {level === 0 ? "Megépítés után" : "Következő szint"}:{" "}
                  <strong>{buildingEffectText(state, key, level + 1)}</strong>
                </p>
              )}
              <div className="mt-auto">
                <UpgradeButton state={state} building={key} transact={transact} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Egy meghirdetett ló megérkezett ajánlatai (főistállóban és újságban). */
function SaleOffersList({ state, horseId, transact }: {
  state: GameState; horseId: string;
  transact: (fn: (d: GameState) => string | null | void) => void;
}) {
  const listing = listingOfHorse(state, horseId);
  if (!listing) return null;
  const offers = arrivedOffers(state, listing);
  const pending = listing.offers.length - offers.length;
  return (
    <div className="parch-card mt-2 p-3 text-left">
      <p className="text-sm font-bold">Újsághirdetés aktív</p>
      {offers.length === 0 && (
        <p className="text-sm">Még nem érkezett ajánlat. A hirdetést követő 0–4 héten belül több ajánlat várható.</p>
      )}
      <ul className="mt-1 space-y-1.5">
        {offers.map((offer) => (
          <li key={offer.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c9a86a]/60 pb-1.5 text-sm">
            <span>{offer.buyer} ajánlata: <strong>{fmt(offer.amount)}</strong></span>
            <span className="flex gap-1.5">
              <button
                type="button" className="btn-leather px-2.5 py-1 text-xs"
                onClick={() => transact((d) => acceptSaleOffer(d, listing.id, offer.id))}
              >
                Elfogadom
              </button>
              <button
                type="button" className="btn-parch px-2.5 py-1 text-xs"
                onClick={() => transact((d) => { rejectSaleOffer(d, listing.id, offer.id); return `${offer.buyer} ajánlatát elutasítottad.`; })}
              >
                Elutasítom
              </button>
            </span>
          </li>
        ))}
      </ul>
      {pending > 0 && <p className="mt-1 text-xs italic text-[#5f4127]">További ajánlatok még úton lehetnek.</p>}
      <button
        type="button" className="btn-parch mt-2 px-3 py-1.5 text-sm"
        onClick={() => transact((d) => withdrawSaleListing(d, horseId))}
      >
        Hirdetés visszavonása
      </button>
    </div>
  );
}

// ── Főistálló és lóadatlap ───────────────────────────────────────────────────
function StableScreen({ state, knowledge, horse, onSelect, transact, onNavigate }: {
  state: GameState; knowledge: number; horse: Horse | null;
  onSelect: (id: string) => void;
  transact: (fn: (d: GameState) => string | null | void) => void;
  onNavigate: (s: Screen) => void;
}) {
  const [confirmSell, setConfirmSell] = useState(false);
  return (
    <div>
      <ScreenTitle sub={`Férőhely: ${state.horses.length} ló + ${reservedPlaces(state)} lefoglalt hely / ${stableCapacity(state.buildings.stable)} · A becslés pontosságát a legjobb lóismeret (${knowledge}/10) határozza meg.`}>
        Főistálló
      </ScreenTitle>
      <div className="flex flex-wrap gap-2" aria-label="Lovak az istállóban">
        {state.horses.map((h) => (
          <button
            key={h.id} type="button" onClick={() => { onSelect(h.id); setConfirmSell(false); }}
            aria-pressed={horse?.id === h.id}
            className={`btn-parch flex items-center gap-2 px-2 py-1.5 ${horse?.id === h.id ? "active" : ""}`}
          >
            <Portrait sheet="horse" index={h.portrait} size={38} round alt={h.name} />
            <span className="text-left leading-tight">
              <span className="block font-bold">{h.name}</span>
              <FatigueBar fatigue={h.fatigue} width={52} />
            </span>
          </button>
        ))}
        {state.horses.length === 0 && <p>Az istálló üres. Az újságban vásárolhatsz lovat.</p>}
      </div>

      {horse && (
        <div className="mt-4 grid gap-4 md:grid-cols-[220px_1fr]">
          <div className="text-center">
            <Portrait sheet="horse" index={horse.portrait} size={185} framed alt={`${horse.name} portréja`} />
            <div className="mt-2 flex items-center justify-center">
              <input
                type="text" aria-label="A ló neve" value={horse.name} maxLength={24}
                className="w-40 text-center font-display text-lg"
                onChange={(e) => {
                  const name = e.target.value;
                  transact((d) => {
                    const h = d.horses.find((x) => x.id === horse.id);
                    if (h) h.name = name;
                    return null;
                  });
                }}
              />
            </div>
            <p className="mt-1 text-sm italic text-[#5f4127]">
              {breedLabel(horse.breed)} · {horse.sex}<br />{horse.coat}, {horse.marking}
            </p>
            <p className="mt-1"><FatigueBar fatigue={horse.fatigue} width={105} /></p>
            <p className="text-xs italic text-[#5f4127]">{fatigueLabel(horse.fatigue)}</p>
            <p className="mt-1 text-sm">Heti feladat: <strong>{horseTaskLabel(state, horse)}</strong></p>
            <p className="text-sm">Piaci érték: <strong>{fmt(marketValue(horse))}</strong></p>
            {horse.pregnantWeeksLeft !== null && (
              <p className="text-sm font-semibold text-[#8a3b26]">
                Vemhes — az ellésig a tenyészistállóban marad (kb. {horse.pregnantWeeksLeft} hét).
              </p>
            )}
            {(horse.sire || horse.dam) && (
              <p className="mt-1 text-sm italic">Származás: {horse.sire ?? "?"} × {horse.dam ?? "?"}</p>
            )}
            {horse.breedCooldownWeeks > 0 && horse.pregnantWeeksLeft === null && (
              <p className="text-sm italic text-[#5f4127]">Tenyésztési lehűlés: még {horse.breedCooldownWeeks} hét</p>
            )}
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button" className="btn-parch px-3 py-1.5"
                disabled={horse.pregnantWeeksLeft !== null}
                title={horse.pregnantWeeksLeft !== null ? "A vemhes kanca az ellésig a tenyészistállóban marad" : undefined}
                onClick={() => transact((d) => {
                  clearHorseTask(d, horse.id);
                  removeEntryHorse(d, horse.id);
                  return `${horse.name} beosztása megszűnt, ezen a héten pihen.`;
                })}
              >
                Beosztás megszüntetése
              </button>
              {storyLockMessage(state, "sellHorse") ? (
                <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7a4a21]">
                  <Lock size={15} aria-hidden /> {storyLockMessage(state, "sellHorse")}
                </p>
              ) : horse.pregnantWeeksLeft !== null ? (
                <p className="text-sm italic text-[#5f4127]">
                  Vemhes kanca nem adható el és nem hirdethető meg az ellésig.
                </p>
              ) : (
                <>
                  {!listingOfHorse(state, horse.id) && (
                    <button
                      type="button" className="btn-parch px-3 py-1.5"
                      onClick={() => transact((d) => listHorseForSale(d, horse.id))}
                    >
                      Hirdetés feladása az újságban (65–85%-os ajánlatok)
                    </button>
                  )}
                  {!confirmSell ? (
                    <button type="button" className="btn-parch px-3 py-1.5" onClick={() => setConfirmSell(true)}>
                      Azonnali eladás kereskedőnek ({fmt(instantSellPrice(horse))})
                    </button>
                  ) : (
                    <span className="parch-card p-2.5 text-sm">
                      A kereskedő azonnal fizet <strong>{fmt(instantSellPrice(horse))}</strong>-t,
                      a piaci érték kb. felét. A ló kikerül a farmról, a beosztása,
                      nevezése és hirdetése megszűnik.
                      <span className="mt-2 flex justify-center gap-2">
                        <button
                          type="button" className="btn-leather px-3 py-1.5"
                          onClick={() => {
                            transact((d) => instantSellHorse(d, horse.id));
                            setConfirmSell(false);
                          }}
                        >
                          Biztosan eladom
                        </button>
                        <button type="button" className="btn-parch px-3 py-1.5" onClick={() => setConfirmSell(false)}>Mégse</button>
                      </span>
                    </span>
                  )}
                </>
              )}
            </div>
            <SaleOffersList state={state} horseId={horse.id} transact={transact} />
          </div>

          <div>
            <h3 className="font-display text-lg">Becsült képességek</h3>
            <p className="text-sm italic text-[#5f4127]">
              {knowledge >= 8
                ? "Kiváló lóismeret: tízfokozatú becslés."
                : knowledge >= 4
                  ? "Jó lóismeret: ötfokozatú csillagos becslés."
                  : "Alap lóismeret: három kategória. Fejleszd valaki lóismeretét a pontosabb becslésért."}{" "}
              A kitöltött jelölés a jelenlegi képesség, a bordó keret az ismert
              lehetséges potenciál. Verseny, edzés és felügyelt regeneráció
              fokozatosan szűkíti a bordó sávot.
            </p>
            <div className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {ABILITIES.map((ability) => (
                <div key={ability.key} className="flex items-center justify-between gap-2 border-b border-[#c9a86a]/60 pb-1.5">
                  <span className="font-semibold">{ability.label}</span>
                  <EstimateView
                    value={horse.abilities[ability.key]}
                    knownPotentialMin={horse.knownPotentialMin[ability.key]}
                    knownPotentialMax={horse.knownPotentialMax[ability.key]}
                    knowledge={knowledge}
                  />
                </div>
              ))}
            </div>
            {expertHint(horse, knowledge) && (
              <p className="mt-2 rounded border border-[#c9a86a] bg-[#f4ead2]/80 px-3 py-2 text-sm italic">
                Szakértői vélemény: {expertHint(horse, knowledge)}
              </p>
            )}

            <h3 className="font-display mt-4 text-lg">Szakági kiképzettség</h3>
            <p className="text-sm italic text-[#5f4127]">
              Csak a hivatalos versenyszámokban van szakági képzettség. A Ranch
              versatilityben a Reining, a Cutting, a Working cow horse és a Trail
              jártasságának átlaga számít; a lovasíjászat, vándorcirkusz és társaik
              csak eseményként jelennek meg, képzettség nélkül.
            </p>
            <DisciplineLevels xp={horse.disciplineXp} />

            <h3 className="font-display mt-4 text-lg">Legutóbbi versenyeredmények</h3>
            <p className="text-sm italic text-[#5f4127]">
              A trófeák a farmhoz tartoznak — a tulajdonosi ház trófeaszobájában láthatók.
            </p>
            {horse.results.length === 0 ? (
              <p className="italic text-[#5f4127]">Még nem indult versenyen. A jobb alsó versenykártyákon nevezheted.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {horse.results.map((r, i) => (
                  <li key={i} className="border-b border-[#c9a86a]/60 pb-1 text-sm">
                    <span className="flex flex-wrap justify-between gap-2">
                      <span>{r.when} — {r.label}{r.rider ? ` (${r.rider})` : ""}</span>
                      <span><strong>{r.place}. hely</strong> / {r.field}{r.prize > 0 ? ` · +${fmt(r.prize)}` : ""}</span>
                    </span>
                    {r.feedback && <span className="italic text-[#5f4127]">{r.feedback}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#c9a86a] pt-3">
        <span className="text-sm">
          Főistálló {state.buildings.stable}. szint — {buildingEffectText(state, "stable", state.buildings.stable)}
          {state.buildings.stable < BUILDINGS.stable.maxLevel
            && ` → ${buildingEffectText(state, "stable", state.buildings.stable + 1)}`}
        </span>
        <UpgradeButton state={state} building="stable" transact={transact} />
        <button type="button" className="btn-parch px-3 py-1.5" onClick={() => onNavigate("newspaper")}>
          Eladó lovak az újságban
        </button>
      </div>
    </div>
  );
}

// ── Cowboybarakk ─────────────────────────────────────────────────────────────
function StaffSkills({ state, person, transact }: {
  state: GameState; person: Staff;
  transact?: (fn: (d: GameState) => string | null | void) => void;
}) {
  void state;
  return (
    <div className="grid grid-cols-1 gap-x-5 gap-y-1 sm:grid-cols-2">
      {STAFF_SKILLS.map((skill) => {
        const value = person.skills[skill.key];
        const cost = skillPointCost(value);
        const canRaise = Boolean(transact) && person.skillPoints >= cost && value < 10;
        const nextSalary = person.isPlayer ? 0 : staffSalary({ ...person.skills, [skill.key]: Math.min(10, value + 1) });
        return (
          <div key={skill.key} className="flex items-center justify-between gap-1 text-sm">
            <span>{skill.label}</span>
            <span className="flex items-center gap-1">
              <span className="flex gap-[2px]" aria-hidden>
                {Array.from({ length: 10 }, (_, i) => (
                  <span key={i} className="inline-block h-2.5 w-[5px] rounded-sm border border-[#8a6a3b]"
                    style={{ background: i < value ? "#8a3b26" : "#e0cb9e" }} />
                ))}
              </span>
              <strong className="w-5 text-right">{value}</strong>
              {transact && (
                <button
                  type="button" disabled={!canRaise}
                  aria-label={`${person.name} ${skill.label} képességének növelése ${cost} pontért${person.isPlayer ? "" : `, új fizetés ${fmt(nextSalary)}`}`}
                  title={value >= 10
                    ? "Maximum"
                    : person.isPlayer
                      ? `Növelés: ${cost} képességpont · tulajdonosként nincs fizetésed`
                      : `Növelés: ${cost} képességpont · fizetés ${fmt(staffSalary(person.skills))} → ${fmt(nextSalary)}/hét`}
                  className="btn-parch px-1.5 py-0 text-sm leading-tight"
                  onClick={() => transact((d) => {
                    const p = d.staff.find((s) => s.id === person.id);
                    if (!p) return null;
                    const c = skillPointCost(p.skills[skill.key]);
                    if (p.skillPoints < c || p.skills[skill.key] >= 10) return "!Nincs elég képességpont.";
                    p.skillPoints -= c;
                    p.skills[skill.key] += 1;
                    return p.isPlayer
                      ? `${skill.label} képességed ${p.skills[skill.key]}-re nőtt.`
                      : `${p.name} ${skill.label.toLowerCase()} képessége ${p.skills[skill.key]}-re nőtt. Új fizetése ${fmt(staffSalary(p.skills))}/hét.`;
                  })}
                >
                  +
                </button>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function BunkhouseScreen({ state, person, onSelect, transact, onNavigate }: {
  state: GameState; person: Staff | null;
  onSelect: (id: string) => void;
  transact: (fn: (d: GameState) => string | null | void) => void;
  onNavigate: (s: Screen) => void;
}) {
  const [confirmFire, setConfirmFire] = useState(false);
  return (
    <div>
      <ScreenTitle sub={state.buildings.bunkhouse >= 1
        ? `Férőhely: ${employeeCount(state)}/${bunkCapacity(state.buildings.bunkhouse)} alkalmazott — te, a tulajdonos nem foglalsz férőhelyet. Nincs kötött munkakör: bárki edzhet, lovardában dolgozhat, versenyezhet, regenerálhat vagy tenyészthet, hetente egy normál feladatban.`
        : "A cowboybarakk még nincs megépítve: alkalmazottat csak megépítés után vehetsz fel az újságból. A saját adatlapod addig is elérhető, és egyedül is működtetheted a farmot."}>
        Cowboybarakk
      </ScreenTitle>
      <div className="flex flex-wrap gap-2" aria-label="Alkalmazottak">
        {[...state.staff].sort((a, b) => Number(b.isPlayer ?? false) - Number(a.isPlayer ?? false)).map((p) => (
          <button
            key={p.id} type="button" onClick={() => { onSelect(p.id); setConfirmFire(false); }}
            aria-pressed={person?.id === p.id}
            className={`btn-parch relative flex items-center gap-2 px-2 py-1.5 ${person?.id === p.id ? "active" : ""}`}
          >
            <Portrait sheet="staff" index={p.portrait} size={38} alt={p.name} />
            <span className="text-left leading-tight">
              <span className="block font-bold">{p.name}{p.isPlayer ? " (te)" : ""}</span>
              <span className="text-xs">{p.level}. szint · {p.isPlayer ? "tulajdonos" : `${fmt(salaryForStaff(p))}/hét`}</span>
            </span>
            {p.skillPoints > 0 && (
              <span className="absolute -right-1.5 -top-1.5 rounded-full border border-[#3a2410] bg-[#e9c46a] px-1 text-[11px] font-black text-[#33200f]" aria-hidden>+</span>
            )}
          </button>
        ))}
        {employeeCount(state) === 0 && <p className="text-sm italic">Még nincs alkalmazottad — a cowboybarakk megépítése után az újságból vehetsz fel embereket.</p>}
      </div>

      {person && (
        <div className="mt-4 grid gap-4 md:grid-cols-[200px_1fr]">
          <div className="text-center">
            <Portrait sheet="staff" index={person.portrait} size={165} framed alt={`${person.name} portréja`} />
            <h3 className="font-display mt-2 flex items-center justify-center gap-2 text-lg">
              {person.name}
              {person.isPlayer && <span className="icon-badge" style={{ width: 28, height: 28 }} aria-label="Te vagy a tulajdonos"><Crown size={15} aria-hidden /></span>}
            </h3>
            <p className="text-sm">
              {person.level}. szint · {person.isPlayer
                ? <>tulajdonos{person.gender ? ` (${person.gender})` : ""} — <strong>nincs fizetésed</strong></>
                : <>fizetés <strong>{fmt(salaryForStaff(person))}/hét</strong></>}
            </p>
            <p className="text-sm">Heti feladat: <strong>{staffTaskLabel(state, person)}</strong></p>
            {person.unavailableWeeks > 0 && (
              <p className="text-sm font-semibold text-[#93331c]">
                Ezen a héten nem beosztható (még {person.unavailableWeeks} hét).
              </p>
            )}
            <div className="mt-1 flex items-center justify-center gap-2 text-xs">
              <span>Tapasztalat</span>
              <span className="inline-block h-2 w-24 overflow-hidden rounded-sm border border-[#8a6a3b] bg-[#d9c08d]">
                <span className="block h-full bg-[#5c6b3c]" style={{ width: `${Math.min(100, (person.xp / xpForLevel(person.level)) * 100)}%` }} />
              </span>
              <span>{Math.floor(person.xp)}/{xpForLevel(person.level)} XP</span>
            </div>
            {person.skillPoints > 0 && (
              <p className="mt-2 rounded bg-[#8a3b26] px-2 py-1 font-bold text-[#f4ead2]">
                {person.skillPoints} elosztható képességpont
              </p>
            )}
            <div className="mt-3">
              {person.isPlayer ? (
                <p className="parch-card px-3 py-2 text-sm font-semibold">
                  Te vagy a birtok tulajdonosa — magadat nem bocsáthatod el.
                </p>
              ) : !confirmFire ? (
                <button type="button" className="btn-parch px-3 py-1.5" onClick={() => setConfirmFire(true)}>
                  Elbocsátás
                </button>
              ) : (
                <span className="flex justify-center gap-2">
                  <button
                    type="button" className="btn-leather px-3 py-1.5"
                    onClick={() => {
                      transact((d) => fireStaff(d, person.id));
                      setConfirmFire(false);
                    }}
                  >
                    Biztosan elbocsátom
                  </button>
                  <button type="button" className="btn-parch px-3 py-1.5" onClick={() => setConfirmFire(false)}>Mégse</button>
                </span>
              )}
            </div>
          </div>
          <div>
            <h3 className="font-display text-lg">Képességek (1–10)</h3>
            <p className="text-sm italic text-[#5f4127]">
              Minden képességszint pontosan 1 képességpontba kerül (maximum 10).
              Új pontot elvégzett heti feladatért, versenyért és egyes eseményekért
              járó XP-vel szerezhetsz; a következő ponthoz egyre több XP kell.
              {person.isPlayer
                ? " Tulajdonosként a fejlődésed nem jár fizetéssel."
                : " A fizetés progresszíven nő — a gomb fölé víve látod a várható új fizetést."}
              {" "}Érdemes 1–3 területre specializálódni.
            </p>
            <div className="mt-2">
              <StaffSkills state={state} person={person} transact={transact} />
            </div>
            <h3 className="font-display mt-4 text-lg">Szakági jártasság lovasként</h3>
            <p className="text-sm italic text-[#5f4127]">
              Szakági edzés oktatásával és versenyzéssel fejlődik, és a versenyen a
              ló kiképzettségével együtt számít. Ranch versatilityben a Reining, a
              Cutting, a Working cow horse és a Trail átlaga számít.
            </p>
            <DisciplineLevels xp={person.disciplineXp} />
            <h3 className="font-display mt-4 text-lg">Versenyeredmények</h3>
            {person.results.length === 0 ? (
              <p className="italic text-[#5f4127]">Még nem versenyzett lovasként.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-sm">
                {person.results.map((r, i) => (
                  <li key={i} className="flex justify-between gap-2 border-b border-[#c9a86a]/60 pb-1">
                    <span>{r.when} — {r.label}</span>
                    <strong>{r.place}. hely</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#c9a86a] pt-3">
        <span className="text-sm">
          Cowboybarakk {state.buildings.bunkhouse >= 1 ? `${state.buildings.bunkhouse}. szint` : "még nincs megépítve"} — {buildingEffectText(state, "bunkhouse", state.buildings.bunkhouse)}
          {state.buildings.bunkhouse < BUILDINGS.bunkhouse.maxLevel
            && ` → ${buildingEffectText(state, "bunkhouse", state.buildings.bunkhouse + 1)}`}
        </span>
        <UpgradeButton state={state} building="bunkhouse" transact={transact} />
        <button type="button" className="btn-parch px-3 py-1.5" onClick={() => onNavigate("newspaper")}>
          Álláskeresők az újságban
        </button>
      </div>
    </div>
  );
}

// ── Körkarám ─────────────────────────────────────────────────────────────────
function PenScreen({ state, building, transact, onOpenBuildings }: {
  state: GameState; building: PenBuilding;
  transact: (fn: (d: GameState) => string | null | void) => void;
  onOpenBuildings: () => void;
}) {
  const pen = state.pens[building];
  const slots = buildingSlots(state, building);
  const level = state.buildings[building];
  const horsesHere = state.horseTasks
    .filter((t) => t.building === building)
    .sort((a, b) => a.slot - b.slot)
    .map((t) => ({ slot: t.slot, horse: state.horses.find((h) => h.id === t.subjectId) }))
    .filter((x): x is { slot: number; horse: Horse } => Boolean(x.horse));
  const staffHere = state.staffTasks
    .filter((t) => t.building === building)
    .sort((a, b) => a.slot - b.slot)
    .map((t) => state.staff.find((x) => x.id === t.subjectId))
    .filter((x): x is Staff => Boolean(x));
  return (
    <div>
      <ScreenTitle sub={slots.built
        ? `${level}. szint · ${slots.staffSlots} ember- és ${slots.horseSlots} lóhely. Minden ember pontosan két lóhelyet aktivál és a saját két lováért felel; ember nélkül a lóhelyek inaktívak. Saját, a többi karámtól független edzésprogramja van, amely hétről hétre megmarad. A beosztás a főképernyőn, húzással történik.`
        : "Ez a kis körkarám még nincs megépítve, nem használható."}>
        {ASSIGN_BUILDING_LABELS[building]}
      </ScreenTitle>
      {!slots.built ? (
        <div>
          <p className="italic">
            A régi kerítés maradványai jelzik a helyét. Megépítése után saját,
            független edzésprogrammal működik: szintenként egy ember és a hozzá
            tartozó két lóhely nyílik meg (legfeljebb 3 ember, 6 ló).
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <UpgradeButton state={state} building={building} transact={transact} />
            <button type="button" className="btn-parch px-3 py-1.5" onClick={onOpenBuildings}>
              Épületáttekintő a tulajdonosi házban
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col text-sm font-semibold">
              Edzésprogram kategóriája
              <select
                aria-label="Edzésprogram kategóriája" value={pen.mode}
                onChange={(e) => transact((d) => {
                  d.pens[building].mode = e.target.value as "ability" | "discipline";
                  return null;
                })}
              >
                <option value="ability">A. Képességedzés</option>
                <option value="discipline">B. Szakági edzés</option>
              </select>
            </label>
            {pen.mode === "ability" ? (
              <label className="flex flex-col text-sm font-semibold">
                Fejlesztett alapképesség
                <select
                  aria-label="Fejlesztett alapképesség" value={pen.ability}
                  onChange={(e) => transact((d) => {
                    d.pens[building].ability = e.target.value as AbilityKey;
                    return null;
                  })}
                >
                  {ABILITIES.map((a) => (
                    <option key={a.key} value={a.key}>{a.label}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="flex flex-col text-sm font-semibold">
                Gyakorolt versenyszám
                <select
                  aria-label="Gyakorolt versenyszám" value={pen.discipline}
                  onChange={(e) => transact((d) => {
                    d.pens[building].discipline = e.target.value;
                    return null;
                  })}
                >
                  {TRAINABLE_DISCIPLINES.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
                </select>
              </label>
            )}
            <label className="flex flex-col text-sm font-semibold">
              Intenzitás
              <select
                aria-label="Edzés intenzitása" value={pen.intensity}
                onChange={(e) => transact((d) => {
                  d.pens[building].intensity = Number(e.target.value) as 1 | 2 | 3;
                  return null;
                })}
              >
                <option value={1}>Könnyű (+{CONFIG.trainingFatigue[1]}% fáradtság)</option>
                <option value={2}>Normál (+{CONFIG.trainingFatigue[2]}% fáradtság)</option>
                <option value={3}>Intenzív (+{CONFIG.trainingFatigue[3]}% fáradtság)</option>
              </select>
            </label>
          </div>
          <p className="mt-2 text-sm italic text-[#5f4127]">
            {pen.mode === "ability"
              ? `Képességedzés: minden ide beosztott, aktívan edző ló elsősorban a kiválasztott alapképességében (${abilityLabel(pen.ability).toLowerCase()}) fejlődik, lényegesen hatékonyabban, mint versenyzéssel vagy szakági edzéssel — de nem túl gyorsan, és a rejtett képességmaximumot soha nem lépve túl. Szakági tapasztalatot nem ad. Minél közelebb jár egy ló a maximumához, annál lassabb a fejlődés.`
              : `Szakági edzés: a lovak és az oktató lovas a(z) ${disciplineLabel(pen.discipline)} versenyszámban szereznek jártasságot. Csak a 18 hivatalos versenyszám gyakorolható; a Ranch versatility a Reining, a Cutting, a Working cow horse és a Trail átlagából áll, a többi lovas dolog pedig csak eseményként jelenik meg.` + ` Egy teljes heti szakági edzés ugyanannyi szakági tapasztalatot ad, mint egy hivatalos versenyen való részvétel, az alapképességeket viszont csak rendkívül kis mértékben fejleszti — azokhoz célzott képességedzés kell. A jártasság részben a rokon szakágakra is átterjed.`}
            {" "}A fejlődést az oktató oktatókészsége, a ló erőnléte és a karám szintje is befolyásolja.
            A program a következő hetekben automatikusan folytatódik, amíg meg nem változtatod;
            minden körkarámnak saját programja van.
          </p>

          <h3 className="font-display mt-4 text-lg">E heti edzésterv</h3>
          {horsesHere.length === 0 ? (
            <p className="italic text-[#5f4127]">
              Még nincs ló beosztva ide. A főképernyőn előbb húzz egy embert a
              kalapos helyre — ezzel két lóhely aktiválódik —, utána húzd a lovakat
              a kör alakú helyekre.
            </p>
          ) : (
            <ul className="mt-1 space-y-1.5">
              {horsesHere.map(({ slot, horse }) => {
                const staffSlot = Math.floor(slot / 2);
                const staffId = occupantStaff(state, building, staffSlot);
                const staff = state.staff.find((s) => s.id === staffId) ?? null;
                const preview = pen.mode === "ability"
                  ? trainingPreviewLabel(state, horse, staff, pen.ability, pen.intensity, building)
                  : null;
                const resting = isAutoResting(state, horse.id);
                return (
                  <li key={horse.id} className="flex flex-wrap items-center gap-2 border-b border-[#c9a86a]/60 pb-1.5 text-sm">
                    <Portrait sheet="horse" index={horse.portrait} size={32} round alt={horse.name} />
                    <strong>{horse.name}</strong>
                    <FatigueBar fatigue={horse.fatigue} width={60} />
                    {resting && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#3c4a57] bg-[#dfe8f0] px-2 py-0.5 text-[11px] font-bold text-[#3c4a57]">
                        <Moon size={11} aria-hidden /> automatikus pihenés — a helye fenntartva
                      </span>
                    )}
                    <span>{staff ? `oktató: ${staff.name}` : "oktató nélkül nem edzhet"}</span>
                    {preview && <span className="italic text-[#5f4127]">várható fejlődés: {preview}</span>}
                    <button
                      type="button" className="btn-parch ml-auto px-2 py-0.5 text-xs font-bold text-[#93331c]"
                      aria-label={`${horse.name} eltávolítása az edzésből`}
                      onClick={() => transact((d) => { clearHorseTask(d, horse.id); return `${horse.name} kikerült az edzésből.`; })}
                    >
                      ✕ Kiveszem
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <h3 className="font-display mt-4 text-lg">Beosztott oktatók</h3>
          {staffHere.length === 0 ? (
            <p className="italic text-[#5f4127]">Nincs oktató beosztva — a főképernyőn húzd egy ember portréját a kalapos helyre, ezzel két lóhely aktiválódik.</p>
          ) : (
            <ul className="mt-1 space-y-1.5">
              {staffHere.map((person) => (
                <li key={person.id} className="flex flex-wrap items-center gap-2 border-b border-[#c9a86a]/60 pb-1.5 text-sm">
                  <Portrait sheet="staff" index={person.portrait} size={32} alt={person.name} />
                  <strong>{person.name}</strong>
                  <span>oktatókészség {person.skills.teaching} · lovastudás {person.skills.riding}</span>
                  <button
                    type="button" className="btn-parch ml-auto px-2 py-0.5 text-xs font-bold text-[#93331c]"
                    aria-label={`${person.name} eltávolítása a(z) ${ASSIGN_BUILDING_LABELS[building]} beosztásából`}
                    onClick={() => transact((d) => { clearStaffTask(d, person.id); return `${person.name} kikerült a(z) ${ASSIGN_BUILDING_LABELS[building]} beosztásából.`; })}
                  >
                    ✕ Kiveszem
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#c9a86a] pt-3">
            <span className="text-sm">
              {buildingEffectText(state, building, level)}
              {level < BUILDINGS[building].maxLevel
                && ` → ${buildingEffectText(state, building, level + 1)}`}
            </span>
            <UpgradeButton state={state} building={building} transact={transact} />
          </div>
        </>
      )}
    </div>
  );
}

// ── Lovarda: vendéglovagoltatás ──────────────────────────────────────────────
function LovardaScreen({ state, transact, openHorse, onOpenBuildings }: {
  state: GameState;
  transact: (fn: (d: GameState) => string | null | void) => void;
  openHorse: (id: string) => void;
  onOpenBuildings: () => void;
}) {
  const slots = buildingSlots(state, "lovarda");
  const level = state.buildings.lovarda;
  const groups = Array.from({ length: slots.staffSlots }, (_, group) => {
    const staffId = occupantStaff(state, "lovarda", group);
    const person = state.staff.find((x) => x.id === staffId) ?? null;
    const horses = [group * 2, group * 2 + 1]
      .map((slot) => state.horses.find((h) => h.id === occupantHorse(state, "lovarda", slot)) ?? null);
    return { group, person, horses };
  });
  const expectedIncome = groups.reduce((sum, g) => {
    const person = g.person;
    if (!person) return sum;
    return sum + g.horses.reduce(
      (a, h) => a + (h && !isAutoResting(state, h.id) ? lovardaIncomeFor(h, person) : 0), 0);
  }, 0);
  return (
    <div>
      <ScreenTitle sub={slots.built
        ? `${level}. szint · ${slots.staffSlots} ember- és ${slots.horseSlots} lóhely. A farmra érkező vendégek lovagoltatása rendszeres, kisebb bevételt ad. Egy ember pontosan két lóhelyet aktivál; ember nélkül a lóhelyek inaktívak. A beosztás ismétlődő heti feladat, a főképernyőn húzással állítható be.`
        : "A lovarda még nincs megépítve, nem használható."}>
        Lovarda
      </ScreenTitle>
      {!slots.built ? (
        <div>
          <p className="italic">
            Itt vendéglovagoltató lovarda építhető. Megépítése
            után legalább egy emberrel (akár veled) és lovakkal rendszeres bevételt
            termel, miközben a lovak csak kis mértékben fáradnak. Különösen a
            fegyelmezett és bátor lovak alkalmasak a vendégekhez.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <UpgradeButton state={state} building="lovarda" transact={transact} />
            <button type="button" className="btn-parch px-3 py-1.5" onClick={onOpenBuildings}>
              Épületáttekintő a tulajdonosi házban
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-sm">
            Hetente várható bevétel a jelenlegi beosztással: <strong>{fmt(expectedIncome)}</strong>.
            A lovak erőnléte hetente csak {CONFIG.lovardaFatigue}%-kal csökken, a dolgozó
            ember XP-t kap. A fegyelmezett és bátor lovak, valamint a jó állatkezelő
            ember több bevételt hoznak.
          </p>
          <h3 className="font-display mt-4 text-lg">E heti lovardai csoportok</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {groups.map(({ group, person, horses }) => (
              <div key={group} className="parch-card p-3">
                <p className="text-sm font-bold">{group + 1}. csoport</p>
                {person ? (
                  <p className="mt-1 flex items-center gap-2 text-sm">
                    <Portrait sheet="staff" index={person.portrait} size={34} alt={person.name} />
                    <strong>{person.name}</strong>
                    <span>állatkezelés {person.skills.handling}</span>
                    <button
                      type="button" className="btn-parch ml-auto px-2 py-0.5 text-xs font-bold text-[#93331c]"
                      aria-label={`${person.name} eltávolítása a lovardából`}
                      onClick={() => transact((d) => { clearStaffTask(d, person.id); return `${person.name} kikerült a lovardából, a lovai felszabadultak.`; })}
                    >
                      ✕ Kiveszem
                    </button>
                  </p>
                ) : (
                  <p className="mt-1 text-sm italic text-[#5f4127]">
                    Nincs ember beosztva — a két lóhely inaktív. A főképernyőn húzz ide egy embert.
                  </p>
                )}
                <ul className="mt-2 space-y-1.5">
                  {horses.map((horse, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      {horse ? (
                        <>
                          <Portrait sheet="horse" index={horse.portrait} size={34} round alt={horse.name} />
                          <button type="button" className="font-bold underline" onClick={() => openHorse(horse.id)}>
                            {horse.name}
                          </button>
                          <FatigueBar fatigue={horse.fatigue} width={56} />
                          {isAutoResting(state, horse.id) ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#3c4a57] bg-[#dfe8f0] px-2 py-0.5 text-[11px] font-bold text-[#3c4a57]">
                              <Moon size={11} aria-hidden /> automatikus pihenés
                            </span>
                          ) : (
                            <span>kb. {fmt(person ? lovardaIncomeFor(horse, person) : 0)}/hét</span>
                          )}
                          <button
                            type="button" className="btn-parch ml-auto px-2 py-0.5 text-xs font-bold text-[#93331c]"
                            aria-label={`${horse.name} eltávolítása a lovardából`}
                            onClick={() => transact((d) => { clearHorseTask(d, horse.id); return `${horse.name} kikerült a lovardából.`; })}
                          >
                            ✕ Kiveszem
                          </button>
                        </>
                      ) : (
                        <span className="italic text-[#5f4127]">
                          {person ? "Üres lóhely — húzz ide egy lovat a főképernyőn." : "Inaktív lóhely (ember nélkül nem használható)."}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#c9a86a] pt-3">
            <span className="text-sm">
              {buildingEffectText(state, "lovarda", level)}
              {level < BUILDINGS.lovarda.maxLevel
                && ` → ${buildingEffectText(state, "lovarda", level + 1)}`}
            </span>
            <UpgradeButton state={state} building="lovarda" transact={transact} />
          </div>
        </>
      )}
    </div>
  );
}

// ── Regenerációs istálló ─────────────────────────────────────────────────────
function RegenScreen({ state, transact, openHorse, onOpenBuildings }: {
  state: GameState;
  transact: (fn: (d: GameState) => string | null | void) => void;
  openHorse: (id: string) => void;
  onOpenBuildings: () => void;
}) {
  const level = state.buildings.regen;
  const slots = buildingSlots(state, "regen");
  const groups = Array.from({ length: Math.ceil(slots.horseSlots / 2) }, (_, group) => ({
    group,
    person: state.staff.find((s) => s.id === occupantStaff(state, "regen", group)) ?? null,
    horses: [group * 2, group * 2 + 1]
      .filter((slot) => slot < slots.horseSlots)
      .map((slot) => state.horses.find((h) => h.id === occupantHorse(state, "regen", slot)) ?? null),
  }));
  if (state.buildings.regen < 1) {
    return (
      <div>
        <ScreenTitle sub="Még nincs megépítve — addig a lovak csak beosztás nélkül, lassabban pihennek.">
          Regenerációs istálló
        </ScreenTitle>
        <div className="parch-card flex flex-wrap items-center gap-4 p-4">
          <span className="icon-badge" style={{ width: 52, height: 52 }} aria-hidden><Plus size={27} /></span>
          <div className="min-w-[240px] flex-1">
            <h3 className="font-display text-lg">Építsd meg a pihenőistállót</h3>
            <p className="text-sm">
              Megépítés után {regenCapacity(1)} ló pihenhet itt egyszerre, az erőnlétük
              kb. 42%-kal nő hetente (jó állatkezelővel még gyorsabban),
              szemben a beosztás nélküli normál pihenés {Math.abs(CONFIG.restFatigue)}%-ával.
              Ember nélkül is beosztható ide ló; a regeneráció teljes heti feladat,
              versennyel nem kombinálható.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <UpgradeButton state={state} building="regen" transact={transact} />
            <button type="button" className="btn-parch px-3 py-1.5" onClick={onOpenBuildings}>
              Épületáttekintő a tulajdonosi házban
            </button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div>
      <ScreenTitle sub={`${level}. szint · ${regenCapacity(level)} férőhely · ${regenSupervisorSlots(level)} felügyelői hely (max. 2 ló/ember) · erőnlét felügyelő nélkül +${Math.abs(regenFatigueFor(state, null))}%/hét, beosztás nélkül pihenve +${Math.abs(CONFIG.restFatigue)}%/hét.`}>
        Regenerációs istálló
      </ScreenTitle>
      <p className="italic text-[#5f4127]">
        A beosztás a főképernyőn történik: húzd a fáradt ló portréját ide; ember nélkül is
        működik, de a csoport kalapos helyére beosztott felügyelő az állatkezelésével
        arányosan gyorsítja a saját legfeljebb két lovának regenerációját.
        A regeneráció teljes heti feladat: ugyanabban a hétben a ló nem edzhet és nem versenyezhet.
        Beosztás nélküli ló automatikusan, lassabban pihen. Teljes kipihentség esetén a beosztás magától megszűnik.
      </p>
      {currentStoryChapter(state)?.id === "ch24" && (
        <p className="parch-card mt-3 px-3 py-2 text-sm font-semibold" role="note">
          24. fejezet: egy lovat és egy alkalmazottat ossz be ugyanabba a
          csoportba ide, és hagyd őket beosztva a hét zárásáig. Jack önmagában nem számít alkalmazottnak.
          Akkor is teljesül a közös hét, ha a ló közben teljesen kipihente magát.
        </p>
      )}
      <h3 className="font-display mt-4 text-lg">Csoportok (legfeljebb 2 ló + 1 felügyelő)</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {groups.map(({ group, person, horses }) => (
          <div key={group} className="parch-card p-3">
            <p className="text-sm font-bold">{group + 1}. csoport</p>
            {person ? (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <Portrait sheet="staff" index={person.portrait} size={34} alt={person.name} />
                <strong>{person.name}</strong>
                <span>állatkezelés {person.skills.handling} · erőnlét +{Math.abs(regenFatigueFor(state, person))}%/hét</span>
                <button
                  type="button" className="btn-parch ml-auto px-2 py-0.5 text-xs font-bold text-[#93331c]"
                  aria-label={`${person.name} eltávolítása a regenerációs istálló beosztásából`}
                  onClick={() => transact((d) => { clearStaffTask(d, person.id); return `${person.name} kikerült a regenerációs istálló beosztásából, a lovak felügyelő nélkül maradnak.`; })}
                >
                  ✕ Kiveszem
                </button>
              </p>
            ) : (
              <p className="mt-1 text-sm italic text-[#5f4127]">
{group < slots.staffSlots
                  ? <>Nincs felügyelő — a lovak így is pihenhetnek itt, erőnlét +{Math.abs(regenFatigueFor(state, null))}%/hét. Emberrel (akár veled) gyorsabb.</>
                  : <>Ehhez a párhoz ezen a szinten nem tartozik felügyelői hely — a lovak felügyelő nélkül pihennek itt, erőnlét +{Math.abs(regenFatigueFor(state, null))}%/hét.</>}
              </p>
            )}
            <ul className="mt-2 space-y-1.5">
              {horses.map((horse, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                  {horse ? (
                    <>
                      <Portrait sheet="horse" index={horse.portrait} size={34} round alt={horse.name} />
                      <button type="button" className="font-bold underline decoration-[#c19a3d]" onClick={() => openHorse(horse.id)}>
                        {horse.name}
                      </button>
                      <FatigueBar fatigue={horse.fatigue} width={56} />
                      <span className="italic text-[#5f4127]">
                        {fatigueLabel(horse.fatigue)} · +{Math.abs(regenFatigueFor(state, person))}%/hét
                      </span>
                      <button
                        type="button" className="btn-parch ml-auto px-2 py-0.5 text-xs font-bold text-[#93331c]"
                        aria-label={`${horse.name} eltávolítása a regenerációból`}
                        onClick={() => transact((d) => { clearHorseTask(d, horse.id); return `${horse.name} kikerült a regenerációból.`; })}
                      >
                        ✕ Kiveszem
                      </button>
                    </>
                  ) : (
                    <span className="italic text-[#5f4127]">Üres lóhely — húzz ide egy lovat a főképernyőn.</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#c9a86a] pt-3">
        <span className="text-sm">
          {buildingEffectText(state, "regen", state.buildings.regen)}
          {state.buildings.regen < BUILDINGS.regen.maxLevel
            && ` → ${buildingEffectText(state, "regen", state.buildings.regen + 1)}`}
        </span>
        <UpgradeButton state={state} building="regen" transact={transact} />
      </div>
    </div>
  );
}

// ── Tenyészistálló ───────────────────────────────────────────────────────────
function BreedingScreen({ state, transact, openHorse, onOpenBuildings }: {
  state: GameState;
  transact: (fn: (d: GameState) => string | null | void) => void;
  openHorse: (id: string) => void;
  onOpenBuildings: () => void;
}) {
  const level = state.buildings.breeding;
  const pregnant = state.horses.filter((h) => h.pregnantWeeksLeft !== null);
  const bred = state.horses.filter((h) => h.sire || h.dam);
  const pairs = Array.from({ length: Math.max(0, level) }, (_, pair) => {
    const person = state.staff.find((s) => s.id === occupantStaff(state, "breeding", pair)) ?? null;
    return {
      pair,
      person,
      chance: Math.round(Math.min(0.92,
        CONFIG.breedingBaseChance + Math.max(0, level - 1) * 0.06
        + (person ? person.skills.handling * 0.025 : 0)) * 100),
      mare: state.horses.find((h) => h.id === occupantHorse(state, "breeding", pair * 2)) ?? null,
      stallion: state.horses.find((h) => h.id === occupantHorse(state, "breeding", pair * 2 + 1)) ?? null,
    };
  });
  if (level < 1) {
    return (
      <div>
        <ScreenTitle sub="Még nincs megépítve — tenyésztés csak az épület elkészülte után lehetséges.">
          Tenyészistálló
        </ScreenTitle>
        <div className="parch-card flex flex-wrap items-center gap-4 p-4">
          <span className="icon-badge" style={{ width: 52, height: 52 }} aria-hidden><Dna size={27} /></span>
          <div className="min-w-[240px] flex-1">
            <h3 className="font-display text-lg">Építsd meg a tenyészistállót</h3>
            <p className="text-sm">
              Összesen három szintje van: szintenként egy munkás és egy tenyészpár
              (kanca + mén) fér el benne. Előbb a munkást kell beosztani (alkalmazottat
              vagy magadat), csak utána a lovakat — munkás nélkül ló nem osztható be.
              Fogantatás után a munkás és a mén felszabadul; a vemhes kanca az ellésig
              (kb. {CONFIG.pregnancyWeeks} hét) itt marad, utána ő is felszabadul.
              Az utód képességei a szülők harmadából öröklődnek, független tehetségkerettel.
              A tenyésztés opcionális: nélküle is teljes értékű a játék.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <UpgradeButton state={state} building="breeding" transact={transact} />
            <button type="button" className="btn-parch px-3 py-1.5" onClick={onOpenBuildings}>
              Épületáttekintő a tulajdonosi házban
            </button>
          </div>
        </div>
        {pregnant.length > 0 && (
          <p className="mt-3 text-sm italic">Vemhes kancák: {pregnant.map((h) => h.name).join(", ")}.</p>
        )}
      </div>
    );
  }
  const horseCell = (horse: Horse | null, label: string) => (
    <span className="text-center">
      {horse
        ? <Portrait sheet="horse" index={horse.portrait} size={84} round alt={horse.name} />
        : <span className="flex h-[84px] w-[84px] items-center justify-center rounded-full border-2 border-dashed border-[#8a6a3b] text-3xl text-[#8a6a3b]" aria-hidden>♞</span>}
      <span className="block font-bold">{horse?.name ?? `— ${label} —`}</span>
      {horse?.pregnantWeeksLeft !== null && horse?.pregnantWeeksLeft !== undefined ? (
        <span className="mt-1 block rounded-full border border-[#8a6a3b] bg-[#f4ead2] px-2 py-0.5 text-xs font-bold text-[#8a3b26]">
          ♥ vemhes · ellés kb. {horse.pregnantWeeksLeft} hét
        </span>
      ) : horse ? (
        <button
          type="button" className="btn-parch mt-1 px-2 py-0.5 text-xs font-bold text-[#93331c]"
          aria-label={`${horse.name} eltávolítása a tenyészistálló beosztásából`}
          onClick={() => transact((d) => { clearHorseTask(d, horse.id); return `${horse.name} kikerült a tenyészistállóból.`; })}
        >
          ✕ Kiveszem
        </button>
      ) : null}
    </span>
  );
  const status = breedingStatus(state);
  return (
    <div>
      <ScreenTitle sub={`${level}. szint (a háromból) · ${level} munkás + ${level} tenyészpár. A beosztás a főképernyőn történik: előbb a munkás a csoport kalapos helyére, csak utána a kanca és a mén.`}>
        Tenyészistálló
      </ScreenTitle>
      <p
        role="status"
        className="parch-card mb-3 px-3 py-2 text-sm font-semibold"
        style={status.active ? { outline: "2px solid #5c8a3c", outlineOffset: -2 } : undefined}
      >
        {status.active
          ? "A tenyésztés aktív: a hét végén fogantatási kísérlet történik. Sikertelenség esetén a résztvevők a helyükön maradnak, és következő héten automatikusan új kísérlet indul."
          : status.pregnantPairs > 0 && status.completePairs === 0
            ? "Vemhes kanca foglalja a párhelyet az ellésig; új kísérlethez szabad párhely, kanca, mén és felügyelő kell."
            : `A tenyésztés még nem aktív — hiányzik: ${status.missing.length ? status.missing.join(", ") : "teljes tenyészpár"}. Munkás nélkül lovat sem lehet beosztani.`}
        {" "}Főistálló: {state.horses.length} ló + {reservedPlaces(state)} lefoglalt csikóhely
        / {stableCapacity(state.buildings.stable)} férőhely
        ({Math.max(0, freeStablePlaces(state))} szabad). Sikeres fogantatás csak lefoglalható
        csikóhellyel történhet.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {pairs.map(({ pair, mare, stallion, person, chance }) => (
          <div key={pair} className="parch-card p-3">
            <p className="text-sm font-bold">{pair + 1}. tenyészpár</p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              {horseCell(mare, "kanca")}
              <span className="font-display text-2xl" aria-hidden>×</span>
              {horseCell(stallion, "mén")}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-[#c9a86a] pt-2">
              {person
                ? <Portrait sheet="staff" index={person.portrait} size={40} alt={person.name} />
                : <span className="flex h-[40px] w-[40px] items-center justify-center rounded-md border-2 border-dashed border-[#8a6a3b]"><HatIcon size={22} /></span>}
              <div className="min-w-[160px] flex-1">
                <p className="text-sm font-bold">{person?.name ?? "— munkás (előbb ő kell) —"}</p>
                <p className="text-xs text-[#5f4127]">
                  {person
                    ? `Állatkezelés ${person.skills.handling} — növeli a vemhességi esélyt. Sikeres vemhesség után ${CONFIG.breedingStaffReleasedAfterPregnancy ? "azonnal felszabadul" : "beosztva marad"}.`
                    : "Ehhez a párhoz előbb munkás kell (alkalmazott vagy te magad): a főképernyőn húzz ide egy embert, csak utána oszthatsz be kancát és mént."}
                </p>
              </div>
              {person && (
                <button
                  type="button" className="btn-parch px-2 py-0.5 text-xs font-bold text-[#93331c]"
                  aria-label={`${person.name} eltávolítása a tenyészistálló beosztásából`}
                  onClick={() => transact((d) => { clearStaffTask(d, person.id); return `${person.name} kikerült a tenyészistálló beosztásából, a pár lovai felszabadultak.`; })}
                >
                  ✕ Kiveszem
                </button>
              )}
            </div>
            <p className="mt-2 text-center text-sm">
              {mare?.pregnantWeeksLeft !== null && mare?.pregnantWeeksLeft !== undefined
                ? <>{mare.name} vemhes, az ellésig itt marad és foglalja a párhelyet, valamint a csikónak lefoglalt főistállóbeli helyet. A mén már felszabadult.</>
                : mare && stallion && !person
                  ? <>Még nem aktív: saját felügyelő (alkalmazott vagy te magad) nélkül nem indulhat kísérlet.</>
                  : mare && stallion && (isAutoResting(state, mare.id) || isAutoResting(state, stallion.id))
                    ? <>Még nem aktív: az egyik résztvevő automatikus pihenésen van; a beosztás megmarad.</>
                    : mare && stallion
                      ? <>Ezen a héten kb. <strong>{chance}%</strong> eséllyel vemhesül {mare.name}. Siker esetén {fmt(breedingFeeFor(state))} díj, a kanca az ellésig (kb. {CONFIG.pregnancyWeeks} hét) itt marad, a mén{CONFIG.breedingStaffReleasedAfterPregnancy ? " és a pár felügyelője" : ""} azonnal felszabadul, a csikónak helyet foglalunk a főistállóban.</>
                      : person
                        ? "Most oszthatsz be kancát és mént ehhez a párhoz (herélt nem használható)."
                        : "Előbb munkást ossz be ehhez a párhoz — nélküle kanca és mén sem osztható be."}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm italic text-[#5f4127]">
        Az utód rejtett potenciálja képességenként a szülők harmadából öröklődik, független tehetségkerettel —
        így nem lehet könnyen mindenben kiváló szuperlovakat tenyészteni. A vemhes kanca az ellésig nem
        helyezhető át, nem versenyezhet és nem edzhet; elléskor a csikó a főistállóba kerül, a kanca
        felszabadul, és értesítést kapsz. A tenyésztés teljes heti feladat.
      </p>
      {pregnant.length > 0 && (
        <>
          <h3 className="font-display mt-4 text-lg">Vemhes kancák</h3>
          <ul className="mt-1 space-y-1">
            {pregnant.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-2 text-sm">
                <Portrait sheet="horse" index={h.portrait} size={34} round alt={h.name} />
                <button type="button" className="font-bold underline decoration-[#c19a3d]" onClick={() => openHorse(h.id)}>{h.name}</button>
                <span>× {h.pregnantSire ?? "?"} — a tenyészistállóban, ellés kb. {h.pregnantWeeksLeft} hét múlva</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {bred.length > 0 && (
        <>
          <h3 className="font-display mt-4 text-lg">Saját tenyésztésű lovak</h3>
          <ul className="mt-1 flex flex-wrap gap-2">
            {bred.map((h) => (
              <li key={h.id}>
                <button type="button" className="btn-parch px-2.5 py-1" onClick={() => openHorse(h.id)}>
                  {h.name} <span className="italic text-[#5f4127]">({h.sire} × {h.dam})</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#c9a86a] pt-3">
        <span className="text-sm">
          {buildingEffectText(state, "breeding", level)}
          {level < BUILDINGS.breeding.maxLevel
            && ` → ${buildingEffectText(state, "breeding", level + 1)}`}
        </span>
        <UpgradeButton state={state} building="breeding" transact={transact} />
      </div>
    </div>
  );
}

// ── Trófeaszoba: farmtrófeák 48 hetes ciklusonként ──────────────────────────
function TrophyRoom({ state }: { state: GameState }) {
  const currentCycle = Math.floor(state.absWeek / 48);
  const cycles = [...new Set([currentCycle, ...state.farmTrophies.map((t) => t.cycle)])]
    .sort((a, b) => b - a);
  const [cycleIndex, setCycleIndex] = useState(0);
  const cycle = cycles[Math.min(cycleIndex, cycles.length - 1)] ?? currentCycle;
  const trophies = state.farmTrophies.filter((t) => t.cycle === cycle);
  const cycleLabel = cycle === currentCycle
    ? "Aktuális ciklus"
    : cycle === currentCycle - 1
      ? "Előző ciklus"
      : `${currentCycle - cycle} ciklussal ezelőtt`;
  return (
    <div>
      <p className="text-sm">
        A trófeák kizárólag a farmhoz tartoznak, és 48 hetes naptári ciklusonként
        külön gyűjteménybe kerülnek. Minden megnyert hivatalos verseny után jár
        egy, a presztízsszintnek megfelelő típusban — a gyűjtemény így mutatja
        a farm fejlődését.
      </p>
      <ul className="mt-2 flex flex-wrap gap-2" aria-label="Trófeatípusok presztízsszint szerint">
        {PRESTIGE_LEVELS.map((level) => (
          <li key={level.tier} className="parch-card flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold">
            <TrophyVisual tier={level.tier} size={30} />
            {level.roman}. {level.label}: {level.trophyLabel}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button" className="btn-parch px-3 py-1.5" disabled={cycleIndex >= cycles.length - 1}
          onClick={() => setCycleIndex((i) => Math.min(cycles.length - 1, i + 1))}
        >
          ← Régebbi ciklus
        </button>
        <span className="font-display text-lg">{cycleLabel}</span>
        <span className="text-sm text-[#5f4127]">({trophies.length} trófea)</span>
        <button
          type="button" className="btn-parch px-3 py-1.5" disabled={cycleIndex <= 0}
          onClick={() => setCycleIndex((i) => Math.max(0, i - 1))}
        >
          Újabb ciklus →
        </button>
      </div>
      {trophies.length === 0 ? (
        <p className="mt-3 italic text-[#5f4127]">
          Ebben a ciklusban még nincs trófea — hivatalos verseny megnyerésével
          szerezhet a farm.
        </p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {trophies.map((trophy) => (
            <li key={trophy.id} className="parch-card flex items-start gap-3 p-3">
              <TrophyVisual tier={trophy.tier} discipline={trophy.discipline || undefined} size={52} />
              <span>
                <strong className="font-display">{prestigeDef(trophy.tier).trophyLabel}</strong>{" "}
                <span className="text-[#a87c2a]" aria-hidden>{"★".repeat(trophy.tier)}{"☆".repeat(5 - trophy.tier)}</span>
                <span className="block text-sm font-semibold">{prestigeLabel(trophy.tier)}</span>
                <span className="block text-sm">{trophy.title} — {trophy.horseName} ({trophy.riderName})</span>
                <span className="block text-sm italic text-[#5f4127]">
                  {trophy.place}. hely · {trophy.when}
                  {trophy.discipline ? ` · ${disciplineLabel(trophy.discipline)}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <h3 className="font-display mt-5 text-lg">Legutóbbi eredmények</h3>
      {state.resultsLog.length === 0 ? (
        <p className="italic text-[#5f4127]">Még nem versenyeztél. A jobb alsó versenykártyákon nevezhetsz.</p>
      ) : (
        <ul className="mt-1 space-y-1 text-sm">
          {state.resultsLog.slice(0, 16).map((r, i) => (
            <li key={i} className="border-b border-[#c9a86a]/60 pb-1">
              {r.place <= 3 && (
                <Medal
                  size={16}
                  className="mr-1 inline-block align-[-2px]"
                  style={{ color: r.place === 1 ? "#a87c2a" : r.place === 2 ? "#7d7d7d" : "#9a5a2e" }}
                  aria-hidden
                />
              )}
              {r.when} — <strong>{r.horseName}</strong> ({r.riderName}): {r.place}. hely / {r.field}
              <br /><span className="italic text-[#5f4127]">{r.competition}{r.prize > 0 ? ` · +${fmt(r.prize)}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Tulajdonosi ház ──────────────────────────────────────────────────────────
function HouseScreen({ state, tab, setTab, transact, openHorse, onNavigate, onContinueStory, onReplayScene }: {
  state: GameState;
  tab: HouseTab;
  setTab: (t: HouseTab) => void;
  transact: (fn: (d: GameState) => string | null | void) => void;
  openHorse: (id: string) => void;
  onNavigate: (s: Screen) => void;
  onContinueStory: () => void;
  onReplayScene: (sceneId: string) => void;
}) {
  const forecast = weeklyForecast(state);
  const rep = reputationLevel(state.reputation);
  const next = nextReputationLevel(state.reputation);
  const tabs = [
    { key: "buildings", label: "Épületek" },
    { key: "rest", label: "Automatikus pihenés" },
    { key: "finance", label: "Pénzügyek" },
    { key: "reputation", label: "Hírnév" },
    { key: "trophy", label: "Trófeaszoba" },
    { key: "story", label: `Történet${state.story.pendingScenes.length > 0 ? " (párbeszéd vár)" : ""}` },
  ] as const;
  const incomeRecent = state.ledger.filter((l) => l.amount > 0).slice(0, 30).reduce((s, l) => s + l.amount, 0);
  const expenseRecent = state.ledger.filter((l) => l.amount < 0).slice(0, 30).reduce((s, l) => s - l.amount, 0);
  return (
    <div>
      <ScreenTitle sub={`A farm irányításának központja: épületáttekintő, pénzügyek, hírnév, trófeák és a család története. A ház ${state.buildings.house}. szintje${state.buildings.house > 1 ? ` ${(state.buildings.house - 1) * 6}% építési és fejlesztési kedvezményt ad` : " — fejlesztve építési kedvezményt ad"}.`}>
        Tulajdonosi ház
      </ScreenTitle>
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Tulajdonosi ház részei">
        {tabs.map((t) => (
          <button
            key={t.key} type="button" role="tab" aria-selected={tab === t.key}
            className={`btn-leather px-3 py-1.5 text-sm ${tab === t.key ? "active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "buildings" && (
        <div>
          {state.discount > 0 && (
            <p className="parch-card mb-3 px-3 py-2 text-sm font-semibold">
              Aktív kedvezmény: a következő építés vagy fejlesztés {Math.round(state.discount * 100)}%-kal olcsóbb.
            </p>
          )}
          <BuildingOverview state={state} transact={transact} />
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#c9a86a] pt-3">
            <span className="text-sm">
              Tulajdonosi ház {state.buildings.house}. szint — {buildingEffectText(state, "house", state.buildings.house)}
              {state.buildings.house < BUILDINGS.house.maxLevel
                && ` → ${buildingEffectText(state, "house", state.buildings.house + 1)}`}
            </span>
            <UpgradeButton state={state} building="house" transact={transact} />
          </div>
        </div>
      )}

      {tab === "rest" && (
        <div>
          <p className="text-sm">
            Az ismétlődő munkát végző lovak (képesség- és szakági edzés, lovardai
            munka, tenyésztési kísérlet) erőnléte a beállított küszöb alá esve
            automatikusan pihenni mennek a főistállóba. Eredeti beosztásuk és
            helyük fenntartva marad — a portréjuk halványabban, holdikonnal
            látszik —, de pihenés közben nem dolgoznak és nem termelnek jutalmat,
            normál ütemben regenerálódnak. A visszatérési küszöb elérésekor
            automatikusan folytatják eredeti feladatukat, ha annak feltételei
            továbbra is teljesülnek; ha például megszűnt az oktató beosztása,
            szabaddá válnak. Kézzel bármikor felülírhatod a pihenést (levétel,
            áthelyezés vagy a saját helyre húzás). Az automatikus pihenés nem
            foglal helyet a regenerációs istállóban, nem töröl versenynevezést,
            és nem mozgat vemhes kancát.
          </p>
          <div className="parch-card mt-3 p-4">
            <label className="flex cursor-pointer items-center gap-3 font-bold">
              <input
                type="checkbox"
                checked={state.autoRest.enabled}
                aria-label="Automatikus pihenés bekapcsolása"
                className="h-5 w-5 accent-[#8a3b26]"
                onChange={(e) => transact((d) => {
                  setAutoRestSettings(d, { enabled: e.target.checked });
                  return e.target.checked
                    ? "Automatikus pihenés bekapcsolva."
                    : "Automatikus pihenés kikapcsolva — a pihenő lovak visszatérnek a feladatukhoz.";
                })}
              />
              Automatikus pihenés {state.autoRest.enabled ? "bekapcsolva" : "kikapcsolva"}
            </label>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-bold" htmlFor="auto-rest-threshold">
                Pihenés megkezdése: {state.autoRest.restThreshold}% erőnlét
                <input
                  id="auto-rest-threshold"
                  type="range" min={0} max={95} step={5}
                  value={state.autoRest.restThreshold}
                  disabled={!state.autoRest.enabled}
                  aria-label="Pihenés megkezdése erőnlét-százalékban"
                  className="mt-2 w-full accent-[#8a3b26]"
                  onChange={(e) => transact((d) => {
                    setAutoRestSettings(d, { restThreshold: Number(e.target.value) });
                    return null;
                  })}
                />
                <span className="mt-1 block font-normal italic text-[#5f4127]">
                  Ennyi vagy ennél alacsonyabb erőnlétnél megy pihenni a ló.
                </span>
              </label>
              <label className="block text-sm font-bold" htmlFor="auto-resume-threshold">
                Tevékenység folytatása: {state.autoRest.resumeThreshold}% erőnlét
                <input
                  id="auto-resume-threshold"
                  type="range" min={5} max={100} step={5}
                  value={state.autoRest.resumeThreshold}
                  disabled={!state.autoRest.enabled}
                  aria-label="Tevékenység folytatása erőnlét-százalékban"
                  className="mt-2 w-full accent-[#5c8a3c]"
                  onChange={(e) => transact((d) => {
                    setAutoRestSettings(d, { resumeThreshold: Number(e.target.value) });
                    return null;
                  })}
                />
                <span className="mt-1 block font-normal italic text-[#5f4127]">
                  Ennyi erőnlét elérésekor tér vissza az eredeti feladatához.
                  Mindig magasabb a pihenési küszöbnél.
                </span>
              </label>
            </div>
          </div>
          <h3 className="font-display mt-4 text-lg">Jelenleg automatikus pihenésen</h3>
          {state.restingHorseIds.length === 0 ? (
            <p className="italic text-[#5f4127]">Egy ló sem pihen automatikusan ezen a héten.</p>
          ) : (
            <ul className="mt-1 space-y-1.5">
              {state.restingHorseIds.map((horseId) => {
                const horse = state.horses.find((h) => h.id === horseId);
                if (!horse) return null;
                return (
                  <li key={horseId} className="flex flex-wrap items-center gap-2 border-b border-[#c9a86a]/60 pb-1.5 text-sm">
                    <span style={{ opacity: 0.55 }} className="block">
                      <Portrait sheet="horse" index={horse.portrait} size={32} round alt={horse.name} />
                    </span>
                    <button type="button" className="font-bold underline decoration-[#c19a3d]" onClick={() => openHorse(horse.id)}>
                      {horse.name}
                    </button>
                    <Moon size={15} aria-hidden className="text-[#3c4a57]" />
                    <FatigueBar fatigue={horse.fatigue} width={70} />
                    <span>{horseTaskLabel(state, horse)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {tab === "finance" && (
        <div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Készpénz", value: fmt(state.money), icon: Coins },
              { label: "Heti fix kiadás", value: `−${fmt(forecast.totalExpenses)}`, icon: Crown },
              { label: "Heti fix bevétel", value: `+${fmt(forecast.totalIncome)}`, icon: Heart },
              { label: forecast.net >= 0 ? "Várható heti haszon" : "Várható heti veszteség", value: `${forecast.net >= 0 ? "+" : "−"}${fmt(Math.abs(forecast.net))}`, icon: CalendarDays },
            ].map((stat) => (
              <div key={stat.label} className="parch-card px-3 py-3 text-center">
                <span className="icon-badge mx-auto" aria-hidden><stat.icon size={19} /></span>
                <div className="mt-1.5 text-xs font-bold uppercase tracking-wide text-[#5f4127]">{stat.label}</div>
                <div className="font-display text-xl">{stat.value}</div>
              </div>
            ))}
          </div>
          <div className="parch-card mt-3 p-4">
            <h3 className="font-display mb-2 text-lg">Heti várható fix kiadás, bevétel és haszon</h3>
            <WeeklyForecastPanel state={state} />
          </div>
          <p className="mt-2 text-sm">
            Legutóbbi tételek összesen: bevétel <strong className="text-[#5c6b3c]">+{fmt(incomeRecent)}</strong>,
            kiadás <strong className="text-[#8a3b26]">−{fmt(expenseRecent)}</strong>.
            A versenydíjak, lókereskedelem és történeti jutalmak a bevételek között szerepelnek.
          </p>
          <h3 className="font-display mt-4 text-lg">Pénzügyi kimutatás</h3>
          {state.ledger.length === 0 ? (
            <p className="italic text-[#5f4127]">Még nincs pénzmozgás. Az első hét elszámolása után itt látod a tételeket.</p>
          ) : (
            <ul className="mt-1 space-y-1">
              {state.ledger.slice(0, 24).map((entry, i) => (
                <li key={i} className="flex justify-between gap-3 border-b border-[#c9a86a]/60 pb-1 text-sm">
                  <span>{entry.when} — {entry.label}</span>
                  <strong className={entry.amount >= 0 ? "text-[#5c6b3c]" : "text-[#8a3b26]"}>
                    {entry.amount >= 0 ? "+" : "−"}{fmt(Math.abs(entry.amount))}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "reputation" && (
        <div>
          <p className="text-lg">
            Aktuális hírnév: <strong className="font-display">{rep.label}</strong> ({state.reputation} pont, {rep.level}. szint)
          </p>
          {next ? (
            <p className="mt-1">
              Következő szint: <strong>{next.label}</strong> — még {next.threshold - state.reputation} pont
              ({next.threshold} ponttól), ezzel a(z) {prestigeLabel(next.level)} azokban
              a versenyszámokban nyílik meg, ahol az eggyel alacsonyabb szinten már
              van győzelmed. A hírnév hivatalos versenyeken az 1–4. helyért 4/3/2/1
              alap pontot ad, amelyet a verseny presztízsszintje szoroz; egyes
              események is adhatnak hírnevet. Idővel nem csökken. Az 5. fejezet után
              a történet nem tart vissza rangosabb versenyt, az alacsonyabb
              kategóriák pedig később is elérhetők maradnak.
            </p>
          ) : (
            <p className="mt-1">
              Elérted a legmagasabb hírnévszintet — a Rockridge Ranch legendás farm.
              Az országos szint szakáganként akkor nyílik meg, ha regionális
              győzelmed is van ugyanabban a versenyszámban.
            </p>
          )}
          <p className="mt-2 text-sm">
            Rangosabb versenyhez két feltétel kell egyszerre: elég hírnév
            (megyei 25, állami 80, regionális 150, országos 400 pont), és
            minden versenyszámban külön legalább egy győzelem az eggyel
            alacsonyabb kategóriában. Megyei galopp tehát csak megnyert helyi
            galopp után nevezhető, állami galopphoz megyei galoppgyőzelem
            kell — másik szakág győzelme nem számít. Ha egy rangosabb heti
            helyre még nincs ilyen szakág, a helyet alacsonyabb szintű, még
            meg nem nyert szakágú verseny tölti ki.
          </p>
          <div className="mt-3 space-y-2">
            {REPUTATION_LEVELS.map((level) => (
              <div key={level.level} className="flex flex-wrap items-center gap-3 parch-card px-3 py-2"
                style={{ opacity: state.reputation >= level.threshold ? 1 : 0.65 }}>
                <span className="icon-badge" style={{ width: 30, height: 30 }} aria-hidden><Star size={15} /></span>
                <span className="font-display">{level.level}. {level.label}</span>
                <span className="text-sm">{level.threshold} ponttól</span>
                <span className="ml-auto text-sm italic">
                  {level.level === 1 && "heti 2 verseny: 2× I. helyi (Local)"}
                  {level.level === 2 && "heti 3 verseny: II. megyei (County) + 2× I. helyi"}
                  {level.level === 3 && "heti 4 verseny: III. állami (State) + II. megyei + 2× I. helyi; bajnokság, jobb jelentkezők"}
                  {level.level === 4 && "heti 5 verseny: IV. regionális (Regional) + III. állami + II. megyei + 2× I. helyi"}
                  {level.level === 5 && "heti 6 verseny: V. országos (National) + IV. regionális + III. állami + II. megyei + 2× I. helyi"}
                </span>
                {state.reputation >= level.threshold && <span aria-hidden className="font-black text-[#5c8a3c]">✓</span>}
              </div>
            ))}
          </div>
          <h3 className="font-display mt-5 text-lg">Versenyjogosultság szakáganként</h3>
          <p className="text-sm italic text-[#5f4127]">
            A legmagasabb szint, amelyre az adott versenyszámban jelenleg
            nevezhetsz (hírnév és győzelmi feltétel alapján), és a szintenkénti
            győzelmeid száma.
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {OFFICIAL_DISCIPLINES.map((disc) => {
              const unlockedTier = highestUnlockedCompetitionTier(state, disc.key);
              const wins = [1, 2, 3, 4, 5]
                .map((tier) => ({ tier, count: disciplineTierWinCount(state, disc.key, tier) }))
                .filter((w) => w.count > 0);
              return (
                <div key={disc.key} className="parch-card px-3 py-2 text-sm">
                  <span className="font-display">{disc.icon} {disc.label}</span>
                  <span className="block">
                    {unlockedTier >= 1
                      ? <>Legmagasabb elérhető: <strong>{prestigeLabel(unlockedTier)}</strong></>
                      : <>Még nem elérhető — {disc.minRepLevel}. hírnévszinttől</>}
                  </span>
                  <span className="block italic text-[#5f4127]">
                    {wins.length > 0
                      ? `Győzelmek: ${wins.map((w) => `${prestigeDef(w.tier).roman}×${w.count}`).join(" · ")}`
                      : "Még nincs győzelem ebben a szakágban."}
                  </span>
                </div>
              );
            })}
          </div>
          <h3 className="font-display mt-5 text-lg">Rivális farmok</h3>
          <p className="text-sm italic text-[#5f4127]">
            Nyolc állandó rivális ranch versenyez a megyében, mindegyik tíz lóval,
            négy lovassal és saját specializációval — de nem indul mindenki
            minden versenyen. A helyi mezőny is valódi ellenfelekből áll, a
            rangosabb versenyek erősebbek, ám a mezőnyök átfednek egymással:
            egy szinttel feljebb nem minden ellenfél sokkal jobb.
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {state.rivals.map((rival) => (
              <div key={rival.id} className="parch-card p-3">
                <p className="font-display text-[17px]">
                  <span aria-hidden className="mr-1.5 text-[#8a3b26]">{rival.emblem}</span>
                  {rival.name}
                </p>
                <p className="text-sm">
                  Specializáció: {rival.specialization.map((d) => disciplineLabel(d)).join(", ")}
                </p>
                <p className="text-sm text-[#5f4127]">
                  Lovak: {rival.horses.map((h) => h.name).join(", ")}
                </p>
                <p className="text-sm text-[#5f4127]">
                  Lovasok: {rival.riders.map((r) => r.name).join(", ")}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "trophy" && (
        <TrophyRoom state={state} />
      )}

      {tab === "story" && (() => {
        const chapter = currentStoryChapter(state);
        const completed = STORY_CHAPTERS.filter(
          (c) => state.story.completedChapters.includes(c.id));
        const cast = (["jack", "bennett", "earl", "mike", "caldwell", "evelyn", "walt", "sarah", "ruth"] as const)
          .filter((id) => id === "jack" || id === "bennett"
            || state.story.chapterIndex >= 1 && id === "earl"
            || state.story.chapterIndex >= 4 && id === "mike"
            || state.story.chapterIndex >= 6 && id === "caldwell"
            || state.story.chapterIndex >= 8 && id === "evelyn"
            || state.story.chapterIndex >= 18 && id === "walt"
            || state.story.chapterIndex >= 22 && id === "sarah"
            || state.story.chapterIndex >= 38 && id === "ruth");
        return (
          <div>
            <p>
              Jack Mercer története: egy eltűnt nagybácsi, egy leépült ranch,
              egy régi családi konfliktus, a szomszéd Blackwood birtok és
              Victor Caldwell, a Frontier bankfiók igazgatója.
              A történet két szereplő közötti párbeszédes jelenetekben
              bontakozik ki, a fejezetek céljai pedig a farm tényleges
              teljesítményéhez kötődnek. A befejezés után a játék szabadon
              folytatható.
            </p>
            {chapter ? (
              <div className="parch-card mt-3 px-3.5 py-3">
                <p className="font-display text-base font-bold">
                  {chapter.label} — {chapter.title}
                </p>
                <p className="mt-1 text-sm">
                  {state.story.pendingScenes.length > 0
                    ? "Párbeszéd vár rád — a jelenet a főképernyőn folytatható."
                    : <>Aktuális cél: <strong>{chapter.objective}</strong></>}
                </p>
                {state.story.pendingScenes.length === 0 && storyProgressLabel(state) && (
                  <p className="mt-1 text-sm font-semibold text-[#5f4127]">
                    {storyProgressLabel(state)}
                    {chapter.reward > 0 ? ` · jutalom: ${fmt(chapter.reward)}` : ""}
                  </p>
                )}
                {state.story.pendingScenes.length > 0 && (
                  <button
                    type="button"
                    className="btn-leather mt-2.5 px-4 py-1.5 text-sm"
                    onClick={onContinueStory}
                    aria-label="Történeti párbeszéd folytatása"
                  >
                    Párbeszéd folytatása
                  </button>
                )}
              </div>
            ) : (
              <p className="parch-card mt-3 px-3.5 py-3 font-semibold">
                A történet véget ért — a Rockridge Ranch a tiéd, a játék
                szabadon folytatható.
              </p>
            )}

            <h3 className="font-display mt-5 text-lg">Szereplők</h3>
            <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {cast.map((id) => (
                <div key={id} className="parch-card flex items-start gap-2.5 p-2.5">
                  <StoryPortrait charId={id} expr="neutral" size={56} />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold leading-tight">
                      {STORY_CHARACTERS[id].name}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-[#5f4127]">
                      {STORY_CHARACTERS[id].role}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <h3 className="font-display mt-5 text-lg">
              Teljesített fejezetek ({completed.length}/{STORY_CHAPTERS.length})
            </h3>
            {completed.length === 0 && (
              <p className="mt-1 italic">Még egyetlen fejezet sem teljesült.</p>
            )}
            <div className="mt-2 space-y-2">
              {completed.map((c) => (
                <div key={c.id} className="parch-card px-3.5 py-2.5">
                  <p className="font-display font-bold">{c.label} — {c.title}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {c.scenes.map((scene) => (
                      <button
                        key={scene.id}
                        type="button"
                        className="btn-parch px-2.5 py-1 text-[13px]"
                        onClick={() => onReplayScene(scene.id)}
                        aria-label={`Jelenet újranézése: ${scene.title}`}
                      >
                        {scene.title}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="btn-parch mt-4 px-3 py-1.5" onClick={() => onNavigate("calendar")}>
              Naptár és közelgő események
            </button>
          </div>
        );
      })()}
    </div>
  );
}

// ── Újság ────────────────────────────────────────────────────────────────────
function NewspaperScreen({ state, knowledge, tab, setTab, transact }: {
  state: GameState; knowledge: number;
  tab: "horses" | "staff" | "buyers" | "news";
  setTab: (t: "horses" | "staff" | "buyers" | "news") => void;
  transact: (fn: (d: GameState) => string | null | void) => void;
}) {
  const hasRoom = state.horses.length + reservedPlaces(state) < stableCapacity(state.buildings.stable);
  const bunkBuilt = state.buildings.bunkhouse >= 1;
  const hasBunk = bunkBuilt && employeeCount(state) < bunkCapacity(state.buildings.bunkhouse);
  const buyLock = storyLockMessage(state, "buyHorse");
  const hireLock = storyLockMessage(state, "hire");
  const sellLock = storyLockMessage(state, "sellHorse");
  const jobSeekers = state.candidates.filter((c) => c.source !== "application");
  const applicants = state.candidates.filter((c) => c.source === "application");
  const tabs = [
    { key: "horses", label: "Eladó lovak" },
    { key: "staff", label: "Állást keresnek" },
    { key: "buyers", label: "Lovakat keresnek" },
    { key: "news", label: "Helyi hírek" },
  ] as const;
  return (
    <div>
      <div className="mb-3 border-b-4 border-double border-[#8a6a3b] pb-2 text-center">
        <h2 className="font-display text-3xl">ROCKRIDGE NEWS</h2>
        <p className="text-sm italic text-[#5f4127]">
          {dateLabel(state)} · {seasonOf(state.month).name} · A kínálat hetente frissül, egyes hirdetések több hétig maradnak.
        </p>
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Újságrovatok">
        {tabs.map((t) => (
          <button
            key={t.key} type="button" role="tab" aria-selected={tab === t.key}
            className={`btn-leather px-3 py-1.5 text-sm ${tab === t.key ? "active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "horses" && (
        <div>
          {buyLock && (
            <p className="mb-2 inline-flex items-center gap-1.5 font-semibold text-[#7a4a21]">
              <Lock size={16} aria-hidden /> {buyLock}
            </p>
          )}
          {!hasRoom && (
            <p className="mb-2 font-semibold text-[#8a3b26]">
              Az istálló tele van ({state.horses.length} ló + {reservedPlaces(state)} lefoglalt hely / {stableCapacity(state.buildings.stable)}) — bővítsd a tulajdonosi ház Épületek fülén.
            </p>
          )}
          <p className="mb-2 text-sm italic text-[#5f4127]">
            A képességek becslése a legjobb lóismeretedtől ({knowledge}/10) függ. A kitöltött
            jelölés a jelenlegi képesség, a bordó keret az ismert lehetséges potenciál —
            ismeretlen lónál ez még a teljes sáv. Az ár nem tükrözi tökéletesen
            a rejtett potenciált: olcsó tehetség és drága, de kifutott ló is akadhat.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {state.marketHorses.map((horse) => (
              <div key={horse.id} className="parch-card p-3">
                <div className="flex gap-3">
                  <Portrait sheet="horse" index={horse.portrait} size={92} framed alt={`${horse.name} portréja`} />
                  <div>
                    <h3 className="font-display text-lg leading-tight">{horse.name}</h3>
                    <p className="text-sm italic text-[#5f4127]">
                      {breedLabel(horse.breed)} · {horse.sex}<br />{horse.coat}, {horse.marking}
                    </p>
                    <p className="mt-1 font-display text-lg">{fmt(horse.price)}</p>
                    <button
                      type="button" className="btn-leather mt-1 px-3 py-1.5"
                      disabled={Boolean(buyLock) || !hasRoom || state.money < horse.price}
                      title={buyLock ?? undefined}
                      onClick={() => transact((d) => {
                        const lock = storyLockMessage(d, "buyHorse");
                        if (lock) return `!${lock}`;
                        const idx = d.marketHorses.findIndex((h) => h.id === horse.id);
                        const found = d.marketHorses[idx];
                        if (!found) return "!Ez a hirdetés már nem elérhető.";
                        if (d.money < found.price) return "!Nincs elég pénz erre a lóra.";
                        if (d.horses.length + reservedPlaces(d) >= stableCapacity(d.buildings.stable)) return "!Az istálló tele van.";
                        const { price, weeksLeft, ...bought } = found;
                        void weeksLeft;
                        d.marketHorses.splice(idx, 1);
                        d.horses.push(bought);
                        d.story.stats.horsesBought += 1;
                        d.money -= price;
                        d.ledger.unshift({ label: `Lóvásárlás: ${bought.name}`, amount: -price, when: dateLabel(d) });
                        return `${bought.name} beköltözött az istállóba.`;
                      })}
                    >
                      Megvásárlom
                    </button>
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  {ABILITIES.map((a) => (
                    <div key={a.key} className="flex items-center justify-between gap-1">
                      <span>{a.label}</span>
                      <EstimateView
                        value={horse.abilities[a.key]}
                        knownPotentialMin={horse.knownPotentialMin[a.key]}
                        knownPotentialMax={horse.knownPotentialMax[a.key]}
                        knowledge={knowledge}
                        compact
                      />
                    </div>
                  ))}
                </div>
                {expertHint(horse, knowledge) && (
                  <p className="mt-1 text-xs italic text-[#5f4127]">Szakértői vélemény: {expertHint(horse, knowledge)}</p>
                )}
              </div>
            ))}
            {state.marketHorses.length === 0 && <p className="italic">Ezen a héten nincs eladó ló.</p>}
          </div>
        </div>
      )}

      {tab === "staff" && (
        <div>
          {hireLock && (
            <p className="mb-2 inline-flex items-center gap-1.5 font-semibold text-[#7a4a21]">
              <Lock size={16} aria-hidden /> {hireLock}
            </p>
          )}
          {!bunkBuilt && (
            <p className="mb-2 font-semibold text-[#8a3b26]">
              A cowboybarakk még nincs megépítve — alkalmazottat csak megépítés után
              vehetsz fel. Építsd meg a tulajdonosi ház Épületek fülén.
            </p>
          )}
          {bunkBuilt && !hasBunk && (
            <p className="mb-2 font-semibold text-[#8a3b26]">
              A cowboybarakk tele van ({employeeCount(state)}/{bunkCapacity(state.buildings.bunkhouse)} alkalmazott;
              te, a tulajdonos nem foglalsz helyet) — bővítsd a tulajdonosi ház Épületek fülén.
            </p>
          )}
          <p className="mb-2 text-sm italic text-[#5f4127]">
            Kétféleképpen kereshetsz embert: az álláskeresők hirdetéseiből közvetlenül
            felvehetsz valakit, vagy saját álláshirdetést adhatsz fel, amelyre időnként
            jelentkezők érkeznek. Nincs kötött foglalkozás: a képességprofil dönt.
            A magasabb képesség magasabb heti fizetéssel jár.
          </p>
          <div className="parch-card mb-4 flex flex-wrap items-center gap-3 p-3">
            <span className="icon-badge" aria-hidden><Megaphone size={19} /></span>
            <div className="min-w-[220px] flex-1">
              <h3 className="font-display text-lg leading-tight">Saját álláshirdetés</h3>
              <p className="text-sm">
                {state.jobAdActive
                  ? "A hirdetésed aktív: időnként új jelentkezők kereshetik meg a farmot (nem minden héten garantált). Új jelentkezőről jelzést kapsz az újságikonon."
                  : `Hirdetés feladása ${fmt(CONFIG.jobAdCost)}-ért. Aktív hirdetésnél időnként jelentkezők érkeznek, akiket elfogadhatsz vagy elutasíthatsz.`}
              </p>
            </div>
            {state.jobAdActive ? (
              <button type="button" className="btn-parch px-3 py-1.5"
                onClick={() => transact((d) => withdrawJobAd(d))}>
                Hirdetés visszavonása
              </button>
            ) : (
              <button type="button" className="btn-leather px-3 py-1.5"
                disabled={Boolean(hireLock) || state.money < CONFIG.jobAdCost}
                title={hireLock ?? undefined}
                onClick={() => transact((d) => postJobAd(d))}>
                Álláshirdetés feladása ({fmt(CONFIG.jobAdCost)})
              </button>
            )}
          </div>
          {[
            { title: "Jelentkezők a hirdetésedre", people: applicants, empty: state.jobAdActive
              ? "Még nem érkezett jelentkező a hirdetésedre."
              : "Nincs aktív álláshirdetésed." },
            { title: "Állást keresnek", people: jobSeekers, empty: "Most senki nem keres munkát a környéken." },
          ].map((section) => (
            <div key={section.title} className="mb-4">
              <h3 className="font-display text-lg">{section.title}</h3>
              {section.people.length === 0 ? (
                <p className="italic text-[#5f4127]">{section.empty}</p>
              ) : (
                <div className="mt-2 grid gap-3 lg:grid-cols-2">
                  {section.people.map((person) => (
                    <div key={person.id} className="parch-card p-3">
                      <div className="flex items-start gap-3">
                        <Portrait sheet="staff" index={person.portrait} size={72} framed alt={`${person.name} portréja`} />
                        <div>
                          <h4 className="font-display text-lg leading-tight">
                            {person.name}
                            {person.source === "application" && (
                              <span className="ml-2 rounded bg-[#5c6b3c] px-1.5 py-0.5 align-middle text-[11px] font-bold text-[#f4ead2]">
                                jelentkező
                              </span>
                            )}
                          </h4>
                          <p className="text-sm">Fizetési igény: <strong>{fmt(staffSalary(person.skills))}/hét</strong></p>
                          <p className="text-sm">Egyszeri felvételi díj: {fmt(person.signingFee)}</p>
                          <span className="mt-1 flex flex-wrap gap-1.5">
                            <button
                              type="button" className="btn-leather px-3 py-1.5"
                              disabled={Boolean(hireLock) || !hasBunk || state.money < person.signingFee}
                              title={hireLock ?? (!bunkBuilt
                                ? "Előbb építsd meg a cowboybarakkot"
                                : !hasBunk
                                  ? "A cowboybarakk tele van"
                                  : undefined)}
                              onClick={() => transact((d) => hireCandidate(d, person.id))}
                            >
                              {person.source === "application" ? "Elfogadom és felveszem" : "Felveszem"}
                            </button>
                            <button
                              type="button" className="btn-parch px-3 py-1.5"
                              onClick={() => transact((d) => rejectCandidate(d, person.id))}
                            >
                              Elutasítom
                            </button>
                          </span>
                        </div>
                      </div>
                      <div className="mt-2">
                        <StaffSkills state={state} person={person} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "buyers" && (
        <div>
          {sellLock && (
            <p className="mb-2 inline-flex items-center gap-1.5 font-semibold text-[#7a4a21]">
              <Lock size={16} aria-hidden /> {sellLock}
            </p>
          )}
          <h3 className="font-display text-lg">A te hirdetéseid</h3>
          {state.saleListings.length === 0 ? (
            <p className="mb-3 text-sm italic text-[#5f4127]">
              Nincs meghirdetett lovad. Lovat a főistállóbeli adatlapjáról hirdethetsz meg;
              0–4 héten belül a piaci érték 65–85%-a közötti ajánlatok érkeznek.
            </p>
          ) : (
            <div className="mb-4 space-y-3">
              {state.saleListings.map((listing) => {
                const horse = state.horses.find((h) => h.id === listing.horseId);
                if (!horse) return null;
                return (
                  <div key={listing.horseId} className="parch-card p-3">
                    <p className="flex items-center gap-2">
                      <Portrait sheet="horse" index={horse.portrait} size={40} round alt={horse.name} />
                      <strong className="font-display text-lg">{horse.name}</strong>
                      <span className="text-sm">piaci érték {fmt(marketValue(horse))}</span>
                    </p>
                    <SaleOffersList state={state} horseId={horse.id} transact={transact} />
                  </div>
                );
              })}
            </div>
          )}
          <h3 className="font-display text-lg">Vevők hirdetései</h3>
          <p className="mb-2 text-sm italic text-[#5f4127]">
            A vevők konkrét tulajdonságú lovakat keresnek, és a megfelelő lóért a piaci érték fölött fizetnek.
          </p>
          <div className="space-y-3">
            {state.buyerAds.map((ad) => {
              const matches = state.horses
                .map((h) => ({ horse: h, price: buyerPriceFor(ad, h) }))
                .filter((x): x is { horse: Horse; price: number } => x.price !== null);
              return (
                <div key={ad.id} className="parch-card p-3">
                  <h3 className="font-display text-base">{ad.buyer}</h3>
                  <p className="text-sm italic">„{ad.desc}”</p>
                  <p className="text-sm">
                    Keresett tulajdonság: <strong>{ABILITIES.find((a) => a.key === ad.ability)?.label}</strong>
                    {" "}· felár a piaci értékhez képest: kb. {Math.round((ad.premium - 1) * 100)}%
                  </p>
                  {matches.length === 0 ? (
                    <p className="mt-1 text-sm italic text-[#5f4127]">Jelenleg egyik lovad sem felel meg ennek a hirdetésnek.</p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {matches.map(({ horse, price }) => (
                        <span key={horse.id} className="flex items-center gap-2 rounded border border-[#c9a86a] bg-[#f7efdb] px-2 py-1">
                          <Portrait sheet="horse" index={horse.portrait} size={32} round alt={horse.name} />
                          <span className="text-sm"><strong>{horse.name}</strong> — {fmt(price)}</span>
                          <button
                            type="button" className="btn-leather px-2 py-0.5 text-sm"
                            disabled={Boolean(sellLock)}
                            title={sellLock ?? undefined}
                            aria-label={`${horse.name} eladása ${ad.buyer} részére ${fmt(price)}-ért`}
                            onClick={() => transact((d) => {
                              const h = d.horses.find((x) => x.id === horse.id);
                              const currentAd = d.buyerAds.find((x) => x.id === ad.id);
                              if (!h || !currentAd) return "!Ez az ajánlat már nem elérhető.";
                              const p = buyerPriceFor(currentAd, h);
                              if (p === null) return "!Ez a ló nem felel meg a vevő igényének.";
                              const result = sellHorse(d, h.id, p, ad.buyer);
                              if (result.startsWith("!")) return result;
                              d.buyerAds = d.buyerAds.filter((x) => x.id !== ad.id);
                              return result;
                            })}
                          >
                            Eladom
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {state.buyerAds.length === 0 && <p className="italic">Most nincs vevőhirdetés.</p>}
          </div>
        </div>
      )}

      {tab === "news" && (
        <div>
          <h3 className="font-display text-lg">Helyi hírek</h3>
          {state.news.length === 0 ? (
            <p className="italic text-[#5f4127]">Csendes hét a megyében.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {state.news.map((item, i) => (
                <li key={i} className="border-b border-[#c9a86a]/60 pb-2">
                  <span className="text-sm font-semibold">{item.when}</span>
                  <p>{item.text}</p>
                </li>
              ))}
            </ul>
          )}
          <h3 className="font-display mt-5 text-lg">Közelgő rendezvények</h3>
          {state.plannedEvents.length === 0 ? (
            <p className="italic text-[#5f4127]">Nincs bejelentett rendezvény.</p>
          ) : (
            <ul className="mt-1 space-y-1 text-sm">
              {[...state.plannedEvents].sort((a, b) => a.absWeek - b.absWeek).slice(0, 8).map((p, i) => {
                const weeks = calendarWeeks(state, 20).find((w) => w.absWeek === p.absWeek);
                return (
                  <li key={i} className="flex flex-wrap justify-between gap-2 border-b border-[#c9a86a]/60 pb-1">
                    <span>{p.name} <span className="italic text-[#5f4127]">({p.special})</span></span>
                    <span className="font-semibold">{weeks ? `${MONTHS[weeks.month]} W${weeks.week}` : ""}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// ── Naptár ───────────────────────────────────────────────────────────────────
function CalendarScreen({ state, onOpenCompetition }: {
  state: GameState;
  onOpenCompetition: (id: string) => void;
}) {
  const weeks = calendarWeeks(state, 12);
  return (
    <div>
      <ScreenTitle sub="Papíralapú falinaptár: aktuális hét, hivatalos versenyek, ismert rendezvények és várható ellések. A véletlenszerű események előre nem szerepelnek benne.">
        Naptár — {dateLabel(state)}
      </ScreenTitle>
      <h3 className="font-display text-lg">E heti hivatalos versenyek (a hét váltásakor zajlanak)</h3>
      <div className="mt-1 flex flex-wrap gap-2">
        {state.competitions.filter((comp) => competitionUnlocked(state, comp)).map((comp) => (
          <button
            key={comp.id} type="button" className="btn-parch px-3 py-1.5 text-sm"
            onClick={() => onOpenCompetition(comp.id)}
          >
              <span aria-hidden>{disciplineDef(comp.discipline).icon}</span> {comp.name}
            <span className="italic text-[#5f4127]"> ({prestigeLabel(comp.tier)})</span>
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {weeks.map((week) => (
          <div
            key={week.absWeek}
            className="parch-card p-3"
            style={week.isCurrent ? { outline: "3px solid #8a3b26", outlineOffset: -3 } : undefined}
          >
            <p className="font-display flex items-center gap-2">
              <span className="icon-badge" style={{ width: 30, height: 30 }} aria-hidden>
                {seasonOf(week.month).name === "Tél" ? <Snowflake size={15} />
                  : seasonOf(week.month).name === "Ősz" ? <Leaf size={15} />
                  : seasonOf(week.month).name === "Nyár" ? <Sun size={15} />
                  : <Flower2 size={15} />}
              </span>
              {MONTHS[week.month]} W{week.week}
              {week.isCurrent && <span className="rounded bg-[#8a3b26] px-1.5 py-0.5 text-xs font-bold text-[#f4ead2]">aktuális hét</span>}
            </p>
            <p className="mt-1 text-xs font-semibold italic text-[#5f4127]">{seasonOf(week.month).name}</p>
            {week.planned.length === 0 && week.foalings.length === 0 ? (
              <p className="mt-1 text-sm italic text-[#5f4127]">Hivatalos versenyek a hét váltásakor.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-sm">
                {week.planned.map((p, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <Flag size={15} className="mt-0.5 shrink-0 text-[#8a3b26]" aria-hidden />
                    <span>{p.name} <span className="italic text-[#5f4127]">({p.special}, {prestigeLabel(p.tier)})</span></span>
                  </li>
                ))}
                {week.foalings.map((name) => (
                  <li key={name} className="flex items-start gap-1.5">
                    <Heart size={15} className="mt-0.5 shrink-0 text-[#8a3b26]" aria-hidden />
                    <span>Várható ellés: {name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm italic text-[#5f4127]">
        A főképernyő jobb alsó sarkában az aktuális hét hivatalos versenyei látszanak.
        Rangosabb versenyek a ranch hírnevének növekedésével kerülnek a naptárba.
        A véletlenszerű események nem szerepelnek előre a naptárban: a hét bármely
        pillanatában felugró ablakban jelentkezhetnek. A történet aktuális célja a
        főképernyő célkártyáján és a tulajdonosi ház Történet fülén olvasható.
      </p>
    </div>
  );
}

// ── Kisváros ─────────────────────────────────────────────────────────────────
function TownScreen({ state, onNavigate }: {
  state: GameState;
  onNavigate: (s: Screen) => void;
}) {
  const periodicThisWeek = state.competitions.filter(
    (c) => disciplineDef(c.discipline).category === "periodic");
  return (
    <div>
      <ScreenTitle sub="A háttérben látható kisváros a külvilág kapuja: vásár, aukció, seriffhivatal és meghívásos rendezvények.">
        Kisváros
      </ScreenTitle>
      {periodicThisWeek.length > 0 ? (
        <p className="rounded border border-[#c19a3d] bg-[#f4ead2]/80 px-3 py-2">
          Ezen a héten időszakos hivatalos verseny is zajlik:{" "}
          <strong>{periodicThisWeek.map((c) => c.name).join(", ")}</strong>.
          A főképernyő jobb alsó versenykártyáján nevezhetsz rá.
        </p>
      ) : (
        <p className="italic">
          A város csendes ezen a héten. A lovasíjászat, lovastorna, trükklovaglás,
          pólótorna, súlyhúzó verseny, vándorcirkusz, westernfilm-forgatás, Wild
          West Show, városi felvonulás, marhaterelés és a rendőrségi alkalmassági
          vizsga nem hivatalos verseny: kizárólag véletlenszerű eseményként,
          felugró ablakban érkezhetnek, bármikor a hét folyamán.
        </p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="parch-card p-3">
          <h3 className="font-display text-base">Újság és kereskedelem</h3>
          <p className="text-sm">Eladó lovak, álláskeresők, saját álláshirdetés, vevőhirdetések és helyi hírek a nyomtatott újságban.</p>
          <button type="button" className="btn-leather mt-2 px-3 py-1.5" onClick={() => onNavigate("newspaper")}>
            Újság megnyitása
          </button>
        </div>
        <div className="parch-card p-3">
          <h3 className="font-display text-base">Naptár és rendezvények</h3>
          <p className="text-sm">Közelgő hivatalos versenyek, bajnokságok és várható ellések egy falinaptárban. Az események nem szerepelnek előre a naptárban.</p>
          <button type="button" className="btn-leather mt-2 px-3 py-1.5" onClick={() => onNavigate("calendar")}>
            Naptár megnyitása
          </button>
        </div>
        <div className="parch-card p-3">
          <h3 className="font-display text-base">Közelgő időszakos versenyek</h3>
          {state.plannedEvents.length === 0 ? (
            <p className="text-sm italic">Nincs bejelentett időszakos verseny.</p>
          ) : (
            <ul className="mt-1 space-y-1 text-sm">
              {[...state.plannedEvents]
                .sort((a, b) => a.absWeek - b.absWeek)
                .slice(0, 5)
                .map((planned, i) => {
                  const week = calendarWeeks(state, 20).find((w) => w.absWeek === planned.absWeek);
                  return (
                    <li key={i}>
                      <span aria-hidden>{disciplineDef(planned.discipline).icon}</span> {planned.name}
                      {week ? ` — ${MONTHS[week.month]} W${week.week}` : ""}
                    </li>
                  );
                })}
            </ul>
          )}
        </div>
        <div className="parch-card p-3">
          <h3 className="font-display text-base">A megye hírei</h3>
          {state.news.length === 0 ? (
            <p className="text-sm italic">Csendes hét a megyében.</p>
          ) : (
            <ul className="mt-1 space-y-1 text-sm">
              {state.news.slice(0, 4).map((item, i) => (
                <li key={i}><strong>{item.when}:</strong> {item.text}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
