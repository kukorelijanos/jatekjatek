import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronRight, Clock, FastForward, X } from "lucide-react";
import ranchImg from "./assets/ranch-autumn.webp";
import stableImg from "./assets/stable.webp";
import portraitsA from "./assets/story-portraits-a.webp";
import portraitsB from "./assets/story-portraits-b.webp";
import portraitsC from "./assets/story-portraits-c.webp";
import portraitsBennett from "./assets/story-portraits-bennett.webp";
import backgroundsImg from "./assets/story-backgrounds.webp";
import {
EXPRESSION_COLUMN, STORY_CHARACTERS,
type CharId, type DialogueLine, type Expression, type StoryBackground, type StoryScene,
} from "./story";

// A történet párbeszédes jelenetei: pontosan két beszélő, a helyszínhez
// illeszkedő háttér, a hangulathoz változó arckifejezések. A játékidő a
// párbeszéd alatt áll (az App modalOpen állapota gondoskodik róla).
// A választások eltérő párbeszédet adnak, de ugyanahhoz a történeti
// eredményhez vezetnek.

const BG_POSITION: Record<string, string> = {
  office: "0% 0%",
  frontier: "100% 0%",
  town: "0% 100%",
  arena: "100% 100%",
};

function SceneBackground({ bg }: { bg: StoryBackground }) {
  if (bg === "ranch" || bg === "stable") {
    return (
      <img
        src={bg === "ranch" ? ranchImg : stableImg}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
      />
    );
  }
  return (
    <div
      aria-hidden
      className="absolute inset-0"
      style={{
        backgroundImage: `url(${backgroundsImg})`,
        backgroundSize: "200% 200%",
        backgroundPosition: BG_POSITION[bg] ?? "0% 0%",
      }}
    />
  );
}

export function StoryPortrait({ charId, expr, size, dimmed }: {
  charId: CharId; expr: Expression; size?: number; dimmed?: boolean;
}) {
  const def = STORY_CHARACTERS[charId];
  const col = EXPRESSION_COLUMN[expr];
  return (
    <span
      role="img"
      aria-label={def.name}
      className="block shrink-0 overflow-hidden rounded-lg"
      style={{
        width: size ?? "100%",
        aspectRatio: "1",
        backgroundImage: `url(${def.sheet === "a" ? portraitsA : def.sheet === "b" ? portraitsB : def.sheet === "bennett" ? portraitsBennett : portraitsC})`,
        // Bennett külön négypaneles sáv (egy sor), a többiek 4×4-es lapok.
        backgroundSize: def.sheet === "bennett" ? "400% 100%" : "400% 400%",
        backgroundPosition: `${col * (100 / 3)}% ${def.sheet === "bennett" ? 0 : def.row * (100 / 3)}%`,
        border: "3px solid #c19a3d",
        outline: "2px solid #54350f",
        boxShadow: "0 10px 28px rgba(20,10,2,0.65)",
        filter: dimmed ? "brightness(0.62) saturate(0.8)" : "none",
        transition: "filter 0.2s ease",
      }}
    />
  );
}

export function StoryDialogue({ scene, chapterLabel, chapterTitle, replay, onComplete, onDefer }: {
  scene: StoryScene;
  chapterLabel: string;
  chapterTitle: string;
  replay?: boolean;
  onComplete: (choicesMade: number) => void;
  onDefer: () => void;
}) {
  const [nodeIndex, setNodeIndex] = useState(0);
  const [extraLines, setExtraLines] = useState<DialogueLine[] | null>(null);
  const [extraIndex, setExtraIndex] = useState(0);
  const [choicesMade, setChoicesMade] = useState(0);
  const [rightChar, setRightChar] = useState<CharId>(scene.speakers[1]);
  const [exprByChar, setExprByChar] = useState<Partial<Record<CharId, Expression>>>({});
  const lastLineRef = useRef<DialogueLine | null>(null);
  const doneRef = useRef(false);

  const node = scene.nodes[nodeIndex];
  // A választás az őt megelőző sorral együtt, ugyanabban az ablakban
  // jelenik meg: nem kell előbb Tovább gombbal végigkattintani ugyanazt a
  // sort, majd újra elolvasni a válaszlehetőségek fölött.
  const nextNode = scene.nodes[nodeIndex + 1];
  const choiceNodeIndex = !extraLines && node && "choice" in node
    ? nodeIndex
    : !extraLines && node && !("choice" in node) && nextNode && "choice" in nextNode
      ? nodeIndex + 1
      : null;
  const choiceNode = choiceNodeIndex !== null ? scene.nodes[choiceNodeIndex] : null;
  const isChoice = Boolean(choiceNode && "choice" in choiceNode);
  const currentLine: DialogueLine | null = useMemo(() => {
    if (extraLines) return extraLines[extraIndex] ?? null;
    if (node && !("choice" in node)) return node;
    return lastLineRef.current;
  }, [extraLines, extraIndex, node]);

  useEffect(() => {
    if (!currentLine) return;
    lastLineRef.current = currentLine;
    if (currentLine.who !== scene.speakers[0]) setRightChar(currentLine.who);
    if (currentLine.expr) {
      setExprByChar((prev) => ({ ...prev, [currentLine.who]: currentLine.expr }));
    }
  }, [currentLine, scene.speakers]);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onComplete(choicesMade);
  }, [choicesMade, onComplete]);

  const advance = useCallback(() => {
    if (isChoice) return;
    if (extraLines) {
      if (extraIndex < extraLines.length - 1) {
        setExtraIndex(extraIndex + 1);
        return;
      }
      setExtraLines(null);
      setExtraIndex(0);
      if (nodeIndex + 1 >= scene.nodes.length) finish();
      else setNodeIndex(nodeIndex + 1);
      return;
    }
    if (nodeIndex + 1 >= scene.nodes.length) finish();
    else setNodeIndex(nodeIndex + 1);
  }, [isChoice, extraLines, extraIndex, nodeIndex, scene.nodes.length, finish]);

  const choose = useCallback((label: string, lines: DialogueLine[]) => {
    const chosenNodeIndex = choiceNodeIndex ?? nodeIndex;
    setChoicesMade((n) => n + 1);
    // A választás kattintása azonnal továbbviszi a párbeszédet: ha az első
    // sor csak megismétli a választott gomb feliratát, azt nem mutatjuk
    // külön ablakban — rögtön a másik szereplő reakciója következik.
    const normalize = (s: string) =>
      s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
    // „Udvariasan: …” / „Earl: …” típusú feliratoknál a kettőspont utáni
    // rész a ténylegesen kimondott mondat.
    const spoken = label.replace(/^[\p{L} ]{1,20}: /u, "");
    const first = lines[0];
    const rest = first && normalize(first.text).startsWith(normalize(spoken))
      ? lines.slice(1)
      : lines;
    if (rest.length === 0) {
      if (chosenNodeIndex + 1 >= scene.nodes.length) finish();
      else setNodeIndex(chosenNodeIndex + 1);
      return;
    }
    // A választási csomópontra állunk, hogy a folytatás sorai után a
    // következő csomópont következzen, ne a választás ismétlődjön.
    setNodeIndex(chosenNodeIndex);
    setExtraLines(rest);
    setExtraIndex(0);
  }, [choiceNodeIndex, nodeIndex, scene.nodes.length, finish]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " " || e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) advance();
      }
      if (e.key === "Escape") onDefer();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [advance, onDefer]);

  const leftChar = scene.speakers[0];
  const speaker = currentLine?.who;
  const progress = Math.min(1, (nodeIndex + (extraLines ? 0.5 : 0)) / Math.max(1, scene.nodes.length));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Történeti jelenet: ${chapterLabel} — ${chapterTitle}, ${scene.title}`}
      className="fixed inset-0 z-[80] flex flex-col overflow-hidden"
      style={{ background: "#1d1106" }}
    >
      <SceneBackground bg={scene.bg} />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(20,10,2,0.42) 0%, transparent 26%, transparent 46%, rgba(20,10,2,0.55) 78%, rgba(20,10,2,0.82) 100%)",
        }}
      />

      {/* Fejezetcím */}
      <div className="relative flex justify-center px-3 pt-safe">
        <div className="parchment mt-2 rounded-md px-4 py-1.5 text-center shadow-xl">
          <span className="font-display text-sm font-bold sm:text-base">
            {chapterLabel} — {chapterTitle}
          </span>
          <span className="block text-xs italic text-[#5f4127]">{scene.title}</span>
        </div>
      </div>

      {/* A két beszélő portréja fix helyen: a színpad aljához rögzítve,
          a párbeszéddoboz méretétől függetlenül. */}
      <div className="pointer-events-none relative min-h-0 flex-1">
        <div className="absolute bottom-2 left-2 w-[min(36vw,24dvh,240px)] sm:left-10 sm:w-[min(28vw,36dvh,300px)]">
          <StoryPortrait
            charId={leftChar}
            expr={exprByChar[leftChar] ?? "neutral"}
            dimmed={speaker !== leftChar}
          />
          <div className="name-tag font-display mt-1.5 text-center text-[13px] font-bold sm:text-[15px]">
            {STORY_CHARACTERS[leftChar].name}
          </div>
        </div>
        <div className="absolute bottom-2 right-2 w-[min(36vw,24dvh,240px)] sm:right-10 sm:w-[min(28vw,36dvh,300px)]">
          <StoryPortrait
            charId={rightChar}
            expr={exprByChar[rightChar] ?? "neutral"}
            dimmed={speaker !== rightChar}
          />
          <div className="name-tag font-display mt-1.5 text-center text-[13px] font-bold sm:text-[15px]">
            {STORY_CHARACTERS[rightChar].name}
          </div>
        </div>
      </div>

      {/* Párbeszéddoboz rögzített magassággal: a szöveg és a válaszok
          belül görgethetők, a portrék helye ettől nem változik. */}
      <div className="relative shrink-0 px-2 pb-safe sm:px-6">
        <div className="parchment mx-auto mb-2 flex h-[min(44dvh,360px)] max-w-3xl flex-col rounded-lg p-3.5 shadow-2xl sm:h-[330px] sm:p-5">
          <div
            aria-hidden
            className="mb-2.5 h-1.5 overflow-hidden rounded-full border border-[#a98a5a] bg-[rgba(122,84,32,0.25)]"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#8a3b26] to-[#c19a3d] transition-[width] duration-300"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          {currentLine && (
            <p aria-live="polite" className="scroll-thin min-h-0 flex-1 overflow-y-auto pr-1 text-[16px] leading-snug sm:text-lg">
              <strong className="font-display text-[#8a3b26]">
                {STORY_CHARACTERS[currentLine.who].name}:{" "}
              </strong>
              {currentLine.text}
            </p>
          )}
          {isChoice && choiceNode && "choice" in choiceNode ? (
            <div className="scroll-thin mt-2 flex max-h-[46%] shrink-0 flex-col gap-1.5 overflow-y-auto pr-1" role="group" aria-label="Válaszlehetőségek">
              {choiceNode.choice.map((option) => (
                <button
                  key={option.label}
                  type="button"
                  className="btn-parch px-3.5 py-2 text-left text-[15px]"
                  onClick={() => choose(option.label, option.lines)}
                >
                  {option.label}
                </button>
              ))}
              <span className="mt-1 flex justify-end gap-1.5">
                {!replay ? (
                  <>
                    <button
                      type="button"
                      className="btn-parch inline-flex items-center gap-1 px-3 py-1.5 text-sm"
                      onClick={onDefer}
                      aria-label="Párbeszéd folytatása később"
                      title="A jelenet később folytatható a történeti célkártyáról vagy a tulajdonosi ház Történet füléről."
                    >
                      <Clock size={15} aria-hidden /> Később
                    </button>
                    <button
                      type="button"
                      className="btn-parch inline-flex items-center gap-1 px-3 py-1.5 text-sm"
                      onClick={finish}
                      aria-label="Jelenet átugrása"
                    >
                      <FastForward size={15} aria-hidden /> Átugrás
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn-parch inline-flex items-center gap-1 px-3 py-1.5 text-sm"
                    onClick={onDefer}
                    aria-label="Jelenet bezárása"
                  >
                    <X size={15} aria-hidden /> Bezárás
                  </button>
                )}
              </span>
            </div>
          ) : (
            <div className="mt-2 flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                className="btn-leather inline-flex items-center gap-1 px-5 py-2 text-[15px]"
                onClick={advance}
                aria-label="Tovább a párbeszédben"
              >
                Tovább <ChevronRight size={17} aria-hidden />
              </button>
              <span className="ml-auto flex gap-1.5">
                {!replay && (
                  <>
                    <button
                      type="button"
                      className="btn-parch inline-flex items-center gap-1 px-3 py-1.5 text-sm"
                      onClick={onDefer}
                      aria-label="Párbeszéd folytatása később"
                      title="A jelenet később folytatható a történeti célkártyáról vagy a tulajdonosi ház Történet füléről."
                    >
                      <Clock size={15} aria-hidden /> Később
                    </button>
                    <button
                      type="button"
                      className="btn-parch inline-flex items-center gap-1 px-3 py-1.5 text-sm"
                      onClick={finish}
                      aria-label="Jelenet átugrása"
                    >
                      <FastForward size={15} aria-hidden /> Átugrás
                    </button>
                  </>
                )}
                {replay && (
                  <button
                    type="button"
                    className="btn-parch inline-flex items-center gap-1 px-3 py-1.5 text-sm"
                    onClick={onDefer}
                    aria-label="Jelenet bezárása"
                  >
                    <X size={15} aria-hidden /> Bezárás
                  </button>
                )}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Stáblista az epilógus után; utána szabad játék következik. */
export function StoryCredits({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Escape" || e.key === " ") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [onClose]);
  const cast: CharId[] = ["jack", "walt", "earl", "bennett", "evelyn", "caldwell", "sarah", "mike"];
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Stáblista — a történet véget ért"
      className="fixed inset-0 z-[80] overflow-y-auto"
      style={{ background: "#1d1106" }}
    >
      <SceneBackground bg="ranch" />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: "linear-gradient(180deg, rgba(20,10,2,0.35), rgba(20,10,2,0.78))" }}
      />
      <div className="relative mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center px-4 py-10 text-center">
        <p className="font-display text-sm font-bold uppercase tracking-[0.3em] text-[#e9c46a]">
          Rockridge Ranch
        </p>
        <h2 className="font-display mt-2 text-4xl font-black text-[#f4ead2] [text-shadow:0_2px_10px_rgba(0,0,0,0.8)]">
          Vége
        </h2>
        <p className="mt-3 max-w-md italic text-[#f0dfb8]">
          Jack Mercer újjáépítette a ranchot, Walt hazatért, a két birtok
          újra egy kézben van, Caldwell pedig felelt a tetteiért. A történet
          véget ért — a birtok működtetése szabadon folytatható.
        </p>
        <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {cast.map((charId) => (
            <figure key={charId} className="w-[104px] sm:w-[118px]">
              <StoryPortrait charId={charId} expr="smile" />
              <figcaption className="name-tag mt-1.5 px-1 text-[12px] font-bold leading-tight">
                {STORY_CHARACTERS[charId].name}
              </figcaption>
            </figure>
          ))}
          <figure className="flex w-[104px] flex-col items-center justify-center sm:w-[118px]">
            <span className="icon-badge" style={{ width: 52, height: 52 }}>
              <BookOpen size={26} aria-hidden />
            </span>
            <figcaption className="name-tag mt-1.5 px-1 text-[12px] font-bold leading-tight">
              és Rusty, a ló
            </figcaption>
          </figure>
        </div>
        <button
          type="button"
          className="btn-leather mt-8 px-6 py-2.5 text-base"
          onClick={onClose}
          aria-label="Vissza a ranchra — szabad játék"
        >
          Vissza a ranchra
        </button>
      </div>
    </div>
  );
}
