import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { RefObject } from "preact";
import { translations } from "../i18n/translations";
import {
  bitsOf,
  LABEL_MAX,
  numberLimit,
  optionLabels,
  PART_HEADER,
  partNumber,
  PART_KINDS,
  COMPONENT_ICONS,
  type ComponentIcon,
  autoLayout,
  autoLayoutGroups,
  connectBus,
  canvasBuses,
  connectGroups,
  portGroups,
  canRotate,
  flatInputPorts,
  flatOutputPorts,
  frameSize,
  isTurned,
  withoutSwitchState,
  expandView,
  type ViewGroup,
  clampShift,
  connect,
  copyParts,
  inputPorts,
  duplicatePins,
  libraryOf,
  nameTaken,
  outputKey,
  outputPorts,
  parseCircuit,
  BUILTIN_GATES,
  GATE_TRANSISTORS,
  builtinFor,
  isBuiltinId,
  partCount,
  transistorCount,
  exportComponents,
  importComponents,
  IMPORT_MAX_SIZE,
  legacyRemaps,
  parseCanvases,
  parseComponents,
  partHeight,
  partWidth,
  pinText,
  partsInRect,
  pinsIn,
  pinsOut,
  pasteParts,
  portRemap,
  pruneWires,
  remapPorts,
  sortPins,
  removeComponentInstances,
  type Wire,
  usersOf,
  removeParts,
  removeWire,
  simulate,
  usesComponent,
  type Circuit,
  type Clip,
  type Component,
  type Library,
  type Part,
  type PartKind,
} from "../libraries/logic-circuit";
import { useLang } from "./use-lang";
import {
  BjtSymbol,
  GateSymbol,
  PieceSymbol,
  type PieceKind,
  type SymbolKind,
} from "./gate-symbol";

const STORAGE_KEY = "logic-sim-circuit";
const COMPONENTS_KEY = "logic-sim-components";
const CANVASES_KEY = "logic-sim-canvases";
/** Set once the saved circuits have their component ports ordered by the names of the boxes. */
const ORDER_KEY = "logic-sim-port-order";
/** Canvas size before the page has been measured. */
const FIRST_SIZE = { w: 960, h: 560 };
/** Empty room kept around the parts when the canvas has to grow to hold them. */
const EDGE = 40;
/** Empty room left of and above the drawing origin, so parts can be moved past the first edge. */
const MARGIN = 1200;
/** Gates that show their transistors and truth table in the Properties panel. */
const GATE_KINDS: PartKind[] = ["not", "and", "or", "xor", "nand", "nor"];
type GateName = "not" | "and" | "or" | "xor" | "nand" | "nor";
/** The simple pieces a gate is made of; they are drawn as symbols too. */
const PIECE_KINDS: PartKind[] = [
  "power",
  "transistor",
  "transistorInv",
  "join",
  "bjt",
];

/** Truth table of each gate: the output for the inputs in order, A and B. */
const TRUTH: Record<GateName, { header: string[]; rows: number[][] }> = {
  not: {
    header: ["A", "Y"],
    rows: [
      [0, 1],
      [1, 0],
    ],
  },
  and: {
    header: ["A", "B", "Y"],
    rows: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 0, 0],
      [1, 1, 1],
    ],
  },
  or: {
    header: ["A", "B", "Y"],
    rows: [
      [0, 0, 0],
      [0, 1, 1],
      [1, 0, 1],
      [1, 1, 1],
    ],
  },
  xor: {
    header: ["A", "B", "Y"],
    rows: [
      [0, 0, 0],
      [0, 1, 1],
      [1, 0, 1],
      [1, 1, 0],
    ],
  },
  nand: {
    header: ["A", "B", "Y"],
    rows: [
      [0, 0, 1],
      [0, 1, 1],
      [1, 0, 1],
      [1, 1, 0],
    ],
  },
  nor: {
    header: ["A", "B", "Y"],
    rows: [
      [0, 0, 1],
      [0, 1, 0],
      [1, 0, 0],
      [1, 1, 0],
    ],
  },
};

/** The gate's truth table and how many transistors it is made of, with a way into its insides. */
function GateInfo({ gate, onOpen }: { gate: GateName; onOpen: () => void }) {
  const lang = useLang();
  const t = translations[lang].logicSim;
  const table = TRUTH[gate];
  return (
    <div class="ls-gate">
      <button type="button" class="ls-btn" onClick={onOpen}>
        {t.openInside}
      </button>
      <p class="ls-muted">
        {t.transistors}: {GATE_TRANSISTORS[gate]}
      </p>
      <table class="ls-truth">
        <thead>
          <tr>
            {table.header.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Names of the four bits, highest first: A3 is worth 8, A0 is worth 1. */
const BIT_NAMES = ["A3", "A2", "A1", "A0"];
/** The names of a block's bits, the lowest first for the 8 bits blocks (A0, A1...). */
const bitNames = (part: Part): string[] =>
  part.kind === "number8" || part.kind === "display8"
    ? Array.from({ length: bitsOf(part) }, (_, i) => `A${i}`)
    : BIT_NAMES;

/** What the Parts list offers: the input, the output, the power supply and the transistor. Everything
 * else (gates, number and display) is built by the user from these, and saved as a component. */
const PARTS_LIST: PartKind[] = [
  "pinIn",
  "pinOut",
  "power",
  "clock",
  "bjt",
  "number8",
  "display8",
];

/** The speeds a clock can run at, in flips per second. */
const CLOCK_SPEEDS = [0.5, 1, 2, 4];
/** How often the clocks are looked at, in milliseconds. */
const CLOCK_STEP = 125;

const EMPTY: Circuit = { parts: [], wires: [] };
/** Id of the main canvas tab. Component tabs use the component's id. */
const MAIN = "main";

/** Several parts can be selected together; a wire is selected on its own. */
interface Selection {
  parts: string[];
  wire: string | null;
}

const NOTHING: Selection = { parts: [], wire: null };

/** Kinds that have a name in the translations. */
type Named = Exclude<PartKind, "custom" | "buffer">;

type Drag =
  | {
      type: "palette";
      kind: PartKind;
      component?: string;
      label: string;
      clientX: number;
      clientY: number;
      moved: boolean;
    }
  | {
      type: "move";
      id: string;
      /** Where every dragged part was when the drag began. */
      origins: Record<string, { x: number; y: number }>;
      startCX: number;
      startCY: number;
      moved: boolean;
      startX: number;
      startY: number;
      additive: boolean;
    }
  | {
      type: "wire";
      from: string;
      fromPort: number;
      x: number;
      y: number;
      /** Set when a whole group of outputs is being dragged: how many ports it holds. */
      count?: number;
      /** For a bus on the canvas: the outputs it is made of, in order. */
      bus?: { id: string; port: number }[];
    }
  /** Moving the view: where the press began and where the canvas was scrolled to. */
  | { type: "pan"; startX: number; startY: number; left: number; top: number }
  | {
      type: "box";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      /** Parts that stay selected under the box when Shift/Ctrl/⌘ was held. */
      base: string[];
      moved: boolean;
    };

let counter = 0;
const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;

interface Saved {
  main: Circuit;
  /** Components open in their own tab, with the edits not saved yet. */
  tabs: { id: string; circuit: Circuit }[];
  active: string;
}

/** Reads what the page saved last time. Older saves had one canvas that was either the main
 * circuit or a component being edited, with the main circuit set aside. */
function parseSaved(raw: string | null): Saved {
  const none: Saved = { main: EMPTY, tabs: [], active: MAIN };
  if (!raw) return none;
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return none;
    if ("main" in data) {
      const tabs = (Array.isArray(data.tabs) ? data.tabs : [])
        .filter((x: { id?: unknown }) => typeof x?.id === "string")
        .map((x: { id: string; circuit: unknown }) => ({
          id: x.id,
          circuit: parseCircuit(x.circuit),
        }));
      return {
        main: parseCircuit(data.main),
        tabs,
        active: typeof data.active === "string" ? data.active : MAIN,
      };
    }
    if ("circuit" in data) {
      const e = data.editing;
      if (e && typeof e.id === "string") {
        return {
          main: parseCircuit(e.stash),
          tabs: [{ id: e.id, circuit: parseCircuit(data.circuit) }],
          active: e.id,
        };
      }
      return { ...none, main: parseCircuit(data.circuit) };
    }
    return { ...none, main: parseCircuit(data) };
  } catch {
    return none;
  }
}

const MAP_W = 180;
const MAP_H = 120;

/** A small picture of the whole circuit, with a dotted frame on the part of it the canvas shows. Clicking or
 * dragging on it moves the canvas there. */
function CodeMap({
  parts,
  lib,
  width,
  height,
  margin,
  zoom,
  stage,
  room,
  onGo,
}: {
  parts: Part[];
  lib: Library;
  width: number;
  height: number;
  /** Empty room before the drawing origin, in drawing units. */
  margin: number;
  zoom: number;
  /** The scrolling canvas, watched here so the page does not re-render on every scroll. */
  stage: RefObject<HTMLDivElement>;
  room: { w: number; h: number };
  onGo: (x: number, y: number) => void;
}) {
  const k = Math.min(MAP_W / width, MAP_H / height);
  const [view, setView] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      setView((v) =>
        v.x === el.scrollLeft && v.y === el.scrollTop
          ? v
          : { x: el.scrollLeft, y: el.scrollTop },
      );
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [stage]);
  const go = (e: PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    onGo((e.clientX - r.left) / k, (e.clientY - r.top) / k);
  };
  return (
    <div
      class="ls-codemap"
      style={{ width: MAP_W, height: MAP_H }}
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        go(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons === 1) go(e);
      }}
    >
      <svg width={MAP_W} height={MAP_H} aria-hidden="true">
        {parts.map((p) => (
          <rect
            key={p.id}
            class={`ls-codemap-part ls-${p.kind}`}
            x={(p.x + margin) * k}
            y={(p.y + margin) * k}
            width={Math.max(2, partWidth(p, lib) * k)}
            height={Math.max(2, partHeight(p, lib) * k)}
          />
        ))}
        <rect
          class="ls-codemap-view"
          x={(view.x / zoom) * k}
          y={(view.y / zoom) * k}
          width={(room.w / zoom) * k}
          height={(room.h / zoom) * k}
        />
      </svg>
    </div>
  );
}

interface MetricsStats {
  simMs: number;
  fps: number;
  frameMs: number;
  worstMs: number;
  longFrames: number;
  heapMb: number | null;
  heapLimitMb: number | null;
}

/** Numbers about the page, to tell when it is busy: frame times, slow frames, the simulation step and memory.
 * Browsers do not give a web page its CPU usage, so the frame times stand in for it. */
function Metrics({
  simTime,
  parts,
  wires,
  onClose,
}: {
  simTime: { current: number };
  parts: number;
  wires: number;
  onClose: () => void;
}) {
  const lang = useLang();
  const t = translations[lang].logicSim;
  const [stats, setStats] = useState<MetricsStats | null>(null);
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    // Frame gaps of the last second, and the start of each frame slower than 50 ms in the last ten seconds.
    let gaps: number[] = [];
    let slow: number[] = [];
    const tick = (now: number) => {
      gaps.push(now - last);
      if (now - last > 50) slow.push(now);
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const sample = () => {
      const now = performance.now();
      const recent = gaps;
      gaps = [];
      slow = slow.filter((at) => now - at < 10000);
      const avg = recent.length
        ? recent.reduce((a, b) => a + b, 0) / recent.length
        : 0;
      const memory = (
        performance as unknown as {
          memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
        }
      ).memory;
      setStats({
        simMs: simTime.current,
        fps: recent.length,
        frameMs: avg,
        worstMs: recent.length ? Math.max(...recent) : 0,
        longFrames: slow.length,
        heapMb: memory ? memory.usedJSHeapSize / 1048576 : null,
        heapLimitMb: memory ? memory.jsHeapSizeLimit / 1048576 : null,
      });
    };
    sample();
    const timer = setInterval(sample, 1000);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
    };
  }, [simTime]);
  const fmt = (n: number) => n.toFixed(1);
  return (
    <div class="ls-metrics" role="status" aria-label={t.metricsTitle}>
      <div class="ls-metrics-head">
        <strong>{t.metricsTitle}</strong>
        <button
          type="button"
          class="ls-zoom-btn"
          aria-label={t.metricsClose}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {stats && (
        <dl>
          <dt>{t.metricsFps}</dt>
          <dd>{stats.fps}</dd>
          <dt>{t.metricsFrame}</dt>
          <dd>{fmt(stats.frameMs)} ms</dd>
          <dt>{t.metricsWorst}</dt>
          <dd>{fmt(stats.worstMs)} ms</dd>
          <dt>{t.metricsLong}</dt>
          <dd>{stats.longFrames}</dd>
          <dt>{t.metricsSim}</dt>
          <dd>{fmt(stats.simMs)} ms</dd>
          <dt>{t.metricsHeap}</dt>
          <dd>
            {stats.heapMb === null
              ? t.metricsNoHeap
              : `${fmt(stats.heapMb)} / ${Math.round(stats.heapLimitMb ?? 0)} MB`}
          </dd>
          <dt>{t.metricsSize}</dt>
          <dd>
            {parts} · {wires}
          </dd>
        </dl>
      )}
      <p class="ls-muted">{t.metricsCpu}</p>
    </div>
  );
}

export default function LogicSim() {
  const lang = useLang();
  const t = translations[lang].logicSim;
  const [main, setMain] = useState<Circuit>(EMPTY);
  const [components, setComponents] = useState<Component[]>([]);
  const [edits, setEdits] = useState<Record<string, Circuit>>({});
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [active, setActive] = useState(MAIN);
  const [naming, setNaming] = useState<string | null>(null);
  /** What the name dialog is asking a name for. */
  const [namingFor, setNamingFor] = useState<
    "component" | "canvas" | "newComponent" | "newCanvas"
  >("component");
  /** Canvases saved in the browser, by name, next to the components. */
  const [canvases, setCanvases] = useState<Component[]>([]);
  /** The component name being typed, so an empty field can show its error without losing the name. */
  const [renameDraft, setRenameDraft] = useState<string | null>(null);
  /** What is being typed in the name field, kept apart while it clashes with another box. */
  /** The group name being typed for the selected boxes, kept apart so spaces can be typed. */
  const [groupDraft, setGroupDraft] = useState<string | null>(null);
  /** The base name typed for several selected boxes. */
  const [multiDraft, setMultiDraft] = useState<string | null>(null);
  /** The option names being typed for an input bits block, kept apart so empty lines can be typed. */
  const [labelsDraft, setLabelsDraft] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState<{
    id: string;
    value: string;
  } | null>(null);
  /** A question the page asks in its own dialog, and what happens on OK. */
  const [asking, setAsking] = useState<{
    text: string;
    yes: () => void;
    /** Lists of names shown under the question, each with a title. */
    lists?: { title: string; names: string[] }[];
    /** The answer cannot be undone: the OK button is red. */
    danger?: boolean;
  } | null>(null);
  /** The result of an export or an import, told in a dialog of its own. */
  const [info, setInfo] = useState<{ text: string; error: boolean } | null>(
    null,
  );
  const [message, setMessage] = useState("");
  /** Good news for the user, such as what an import brought in. */
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const askOkRef = useRef<HTMLButtonElement>(null);
  const infoOkRef = useRef<HTMLButtonElement>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);
  /** Which menu of the menu bar is open, if any. */
  const [openMenu, setOpenMenu] = useState<"file" | "components" | null>(null);
  const [selected, setSelectedState] = useState<Selection>(NOTHING);
  const [drag, setDrag] = useState<Drag | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState(FIRST_SIZE);
  /** Zoom of the canvas: 1 is one drawing unit per pixel. */
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;
  /** A scroll to apply once a zoom has been drawn, so the point under the pointer stays under it. */
  const pendingScroll = useRef<{ left: number; top: number } | null>(null);
  /** Zooms to `next`, keeping the point at (ox, oy) inside the canvas view where it is. */
  const zoomTo = (next: number, ox: number, oy: number) => {
    const el = stageRef.current;
    if (!el) return;
    const z = zoomRef.current;
    const clamped = Math.min(3, Math.max(0.25, next));
    const cx = (el.scrollLeft + ox) / z;
    const cy = (el.scrollTop + oy) / z;
    pendingScroll.current = {
      left: cx * clamped - ox,
      top: cy * clamped - oy,
    };
    setZoom(clamped);
  };
  /** Zooms by a step, around the middle of the view. */
  const zoomBy = (factor: number) => {
    const el = stageRef.current;
    if (!el) return;
    zoomTo(zoomRef.current * factor, el.clientWidth / 2, el.clientHeight / 2);
  };
  const dragRef = useRef<Drag | null>(null);
  const selectedRef = useRef<Selection>(NOTHING);
  const clipRef = useRef<Clip | null>(null);
  const pasteCount = useRef(0);
  const loaded = useRef(false);

  // A name being typed belongs to the box it was typed for: drop it when the selection moves.
  useEffect(() => {
    setNameDraft(null);
    setRenameDraft(null);
  }, [selected.parts.join(","), active]);

  // The name dialog puts the cursor in its field every time it opens.
  const dialogOpen = naming !== null;
  useEffect(() => {
    if (dialogOpen) nameInputRef.current?.focus();
  }, [dialogOpen]);

  // An open menu closes on a press outside the menu bar, or Escape.
  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e: PointerEvent) => {
      if (!menuBarRef.current?.contains(e.target as Node)) setOpenMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);

  // The OK button has the focus when a question opens, so Enter confirms it.
  useEffect(() => {
    if (asking) askOkRef.current?.focus();
  }, [asking]);
  useEffect(() => {
    if (info) infoOkRef.current?.focus();
  }, [info]);

  const lib = useMemo(() => libraryOf(components), [components]);
  /** Saved components and the gates' own definitions: what a tab can show. */
  const allDefs = useMemo(
    () => [...components, ...BUILTIN_GATES],
    [components],
  );
  /** Shows every part opened up to the transistors instead of as a box. It is a view: nothing can be edited. */
  const [showInternals, setShowInternals] = useState(false);
  const [showBasic, setShowBasic] = useState(false);
  /** A gate's insides are for looking at: they cannot be changed, only played with. The same goes for
   * the view of all the insides. */
  const isBuiltin = isBuiltinId(active);
  const readOnly = isBuiltin || showInternals || showBasic;
  const readOnlyRef = useRef(false);
  readOnlyRef.current = readOnly;
  const lastTap = useRef({ id: "", at: 0 });
  /** The hand tool, for moving around by dragging. Holding Space does the same while it is held. */
  const [panTool, setPanTool] = useState(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const panning = panTool || spaceDown;
  const panningRef = useRef(false);
  panningRef.current = panning;
  const activeRef = useRef(active);
  activeRef.current = active;

  /** The circuit of the open tab: the main canvas, or the component. This is what gets saved. */
  const realCircuit = active === MAIN ? main : (edits[active] ?? EMPTY);
  /** With the insides shown, every box is replaced by what it is made of and laid out again. */
  const view = useMemo(() => {
    if (!showInternals && !showBasic) return null;
    const groups: ViewGroup[] = [];
    const opened = expandView(realCircuit, lib, !showInternals, groups);
    // Locks belong to the real circuit: the view is always tidied from scratch.
    const plain = {
      ...opened,
      parts: opened.parts.map(({ locked: _locked, ...rest }) => rest),
    };
    const bounds = { width: Math.max(stage.w, 1200), height: stage.h };
    // The basic view keeps the frame of every component it opened, so the groups stay readable.
    if (showBasic && groups.length > 0) {
      const laid = autoLayoutGroups(plain, lib, bounds, groups);
      return { circuit: laid.circuit, boxes: laid.boxes };
    }
    return { circuit: autoLayout(plain, lib, bounds), boxes: [] };
  }, [showInternals, showBasic, realCircuit, lib, stage.w, stage.h]);
  const expanded = view?.circuit ?? null;
  const frames = view?.boxes ?? [];
  /** What is drawn: the circuit, or its insides. */
  const circuit = expanded ?? realCircuit;
  /** Inputs that have at least one wire, as "id:port". */
  const wiredInputs = useMemo(
    () => new Set(circuit.wires.map((w) => `${w.to}:${w.toPort}`)),
    [circuit],
  );

  /** Changes the circuit of the open tab. Handlers that outlive a render still reach the right tab. */
  const setCircuit = (update: Circuit | ((c: Circuit) => Circuit)) => {
    const id = activeRef.current;
    const apply = (c: Circuit) =>
      typeof update === "function" ? update(c) : update;
    if (id === MAIN) {
      setMain(apply);
    } else {
      setEdits((all) => (all[id] ? { ...all, [id]: apply(all[id]) } : all));
    }
  };

  const circuitRef = useRef(circuit);
  const libRef = useRef(lib);
  circuitRef.current = circuit;
  libRef.current = lib;

  // The canvas fills the room the page gives it, and grows past that only to keep every part
  // reachable. One drawing unit is one pixel, so the size doubles as the limit for moving parts.
  const svgW = Math.max(
    stage.w / zoom,
    ...circuit.parts.map((p) => p.x + partWidth(p, lib) + EDGE),
  );
  const svgH = Math.max(
    stage.h / zoom,
    ...circuit.parts.map((p) => p.y + partHeight(p, lib) + EDGE),
  );
  const boundsRef = useRef({
    width: svgW,
    height: svgH,
    left: -MARGIN,
    top: -MARGIN,
  });
  boundsRef.current = {
    width: svgW,
    height: svgH,
    left: -MARGIN,
    top: -MARGIN,
  };

  // Start with the drawing origin in the top left corner, with the margin above and left to scroll into.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    el.scrollLeft = MARGIN * zoomRef.current;
    el.scrollTop = MARGIN * zoomRef.current;
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    const pending = pendingScroll.current;
    if (el && pending) {
      el.scrollLeft = pending.left;
      el.scrollTop = pending.top;
      pendingScroll.current = null;
    }
  }, [zoom]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () =>
      setStage({
        w: Math.max(320, Math.floor(el.clientWidth)),
        h: Math.max(240, Math.floor(el.clientHeight)),
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The tool is a full-screen workspace: keep the page behind it from scrolling.
  useEffect(() => {
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = before;
    };
  }, []);

  // Load once on the client, then keep the canvas and the components saved.
  useEffect(() => {
    let saved = parseSaved(localStorage.getItem(STORAGE_KEY));
    let list = parseComponents(localStorage.getItem(COMPONENTS_KEY));
    let stored = parseCanvases(localStorage.getItem(CANVASES_KEY), list);
    if (localStorage.getItem(ORDER_KEY) !== "alphabetical") {
      // Circuits saved before the ports followed the names of the boxes: move the ends of every wire so it
      // keeps joining the same box, and put the boxes of each component in alphabetical order too.
      const remaps = legacyRemaps(list);
      const fix = (c: Circuit) => remapPorts(c, remaps);
      stored = stored.map((c) => ({ ...c, circuit: fix(c.circuit) }));
      saved = {
        main: fix(saved.main),
        tabs: saved.tabs.map((x) => ({
          ...x,
          circuit: sortPins(fix(x.circuit)),
        })),
        active: saved.active,
      };
      list = list.map((c) => ({ ...c, circuit: sortPins(fix(c.circuit)) }));
      localStorage.setItem(ORDER_KEY, "alphabetical");
    }
    const known = new Set([
      ...list.map((c) => c.id),
      ...stored.map((c) => c.id),
      ...BUILTIN_GATES.map((c) => c.id),
    ]);
    const tabs = saved.tabs.filter((x) => known.has(x.id));
    setComponents(list);
    setCanvases(stored);
    setMain(saved.main);
    setOpenTabs(tabs.map((x) => x.id));
    setEdits(
      Object.fromEntries(
        tabs.map((x) => [
          x.id,
          BUILTIN_GATES.find((d) => d.id === x.id)?.circuit ?? x.circuit,
        ]),
      ),
    );
    setActive(tabs.some((x) => x.id === saved.active) ? saved.active : MAIN);
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (loaded.current)
      localStorage.setItem(
        CANVASES_KEY,
        JSON.stringify(
          canvases.map((c) => ({
            ...c,
            circuit: withoutSwitchState(c.circuit),
          })),
        ),
      );
  }, [canvases]);
  useEffect(() => {
    if (!loaded.current) return;
    const saved: Saved = {
      main: withoutSwitchState(main),
      tabs: openTabs.map((id) => ({
        id,
        circuit: withoutSwitchState(edits[id] ?? EMPTY),
      })),
      active,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  }, [main, edits, openTabs, active]);
  useEffect(() => {
    if (loaded.current)
      localStorage.setItem(
        COMPONENTS_KEY,
        JSON.stringify(
          components.map((c) => ({
            ...c,
            circuit: withoutSwitchState(c.circuit),
          })),
        ),
      );
  }, [components]);

  // What the gates held last time, per tab, so a loop (a latch) keeps its state while switches change.
  const memory = useRef(new Map<string, Map<string, boolean>>());
  /** How long the last simulation step took, in milliseconds, for the metrics panel. */
  const simTime = useRef(0);
  const sim = useMemo(() => {
    const key = `${active}${expanded ? (showInternals ? "*" : "+") : ""}`;
    const started = performance.now();
    const result = simulate(circuit, lib, memory.current.get(key));
    simTime.current = performance.now() - started;
    memory.current.set(key, result.values);
    return result;
  }, [circuit, lib]);
  const [metricsOpen, setMetricsOpen] = useState(false);
  // Clocks flip by themselves: one look every CLOCK_STEP ms, each clock flips when its half period has passed.
  const hasClock =
    !readOnly &&
    realCircuit.parts.some((p) => p.kind === "clock" && (p.hz ?? 0) > 0);
  useEffect(() => {
    if (!hasClock) return;
    let n = 0;
    const timer = setInterval(() => {
      n++;
      setCircuit((c) => ({
        ...c,
        parts: c.parts.map((p) => {
          const hz = p.kind === "clock" ? (p.hz ?? 0) : 0;
          if (hz <= 0) return p;
          const every = Math.max(1, Math.round(500 / hz / CLOCK_STEP));
          return n % every === 0 ? { ...p, on: !p.on } : p;
        }),
      }));
    }, CLOCK_STEP);
    return () => clearInterval(timer);
  }, [hasClock, active]);
  // The simulation always runs: every change shows its result at once.
  const live = sim;

  const kindLabel = (kind: Named): string => t[kind];
  const componentName = (part: Part): string =>
    lib.get(part.component ?? "")?.name ?? "?";
  const labelOf = (part: Part): string => {
    if (part.kind === "custom") return componentName(part);
    if (part.kind === "buffer") return "";
    const named = part.name?.trim();
    const isBox = ["input", "output", "pinIn", "pinOut"].includes(part.kind);
    const base = isBox && named ? named : kindLabel(part.kind);
    return part.kind === "input" ||
      part.kind === "pinIn" ||
      part.kind === "clock"
      ? `${base} ${part.on ? 1 : 0}`
      : base;
  };

  /** Client pixels to circuit coordinates. */
  const toCircuit = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };

  /** A selected bus: the ports it is made of. Its cables are the ones that reach these ports. */
  const [busSel, setBusSel] = useState<{
    ends: { id: string; port: number; out: boolean }[];
  } | null>(null);

  const setSelected = (next: Selection) => {
    selectedRef.current = next;
    setSelectedState(next);
    setBusSel(null);
  };

  const setDragState = (d: Drag | null) => {
    dragRef.current = d;
    setDrag(d);
  };

  const addPart = (
    kind: PartKind,
    x: number,
    y: number,
    component?: string,
  ) => {
    if (readOnlyRef.current) return;
    const shape = { kind, component };
    const part: Part = {
      id: newId(),
      kind,
      x: Math.max(
        boundsRef.current.left,
        Math.min(
          boundsRef.current.width - partWidth(shape, libRef.current),
          Math.round(x),
        ),
      ),
      y: Math.max(
        boundsRef.current.top,
        Math.min(
          boundsRef.current.height - partHeight(shape, libRef.current),
          Math.round(y),
        ),
      ),
      ...(kind === "input" || kind === "pinIn" || kind === "clock"
        ? { on: false }
        : {}),
      ...(kind === "clock" ? { hz: 1 } : {}),
      ...(component ? { component } : {}),
    };
    setCircuit((c) => ({ ...c, parts: [...c.parts, part] }));
    setSelected({ parts: [part.id], wire: null });
  };

  /** One set of window listeners serves every kind of drag. */
  const track = (start: Drag) => {
    setDragState(start);
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (d.type === "palette") {
        setDragState({
          ...d,
          clientX: e.clientX,
          clientY: e.clientY,
          moved: true,
        });
      } else if (d.type === "move") {
        const p = toCircuit(e.clientX, e.clientY);
        const moved =
          d.moved || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 4;
        if (moved) {
          const dragged = circuitRef.current.parts
            .filter((part) => d.origins[part.id])
            .map((part) => ({ ...part, ...d.origins[part.id] }));
          const { dx, dy } = clampShift(
            dragged,
            libRef.current,
            p.x - d.startCX,
            p.y - d.startCY,
            boundsRef.current,
          );
          setCircuit((c) => ({
            ...c,
            parts: c.parts.map((part) => {
              const o = d.origins[part.id];
              return o
                ? { ...part, x: Math.round(o.x + dx), y: Math.round(o.y + dy) }
                : part;
            }),
          }));
        }
        setDragState({ ...d, moved });
      } else if (d.type === "box") {
        const p = toCircuit(e.clientX, e.clientY);
        const next = { ...d, x2: p.x, y2: p.y, moved: true };
        const inside = partsInRect(circuitRef.current, libRef.current, next);
        setSelected({
          parts: [...new Set([...d.base, ...inside])],
          wire: null,
        });
        setDragState(next);
      } else if (d.type === "pan") {
        const el = stageRef.current;
        if (el) {
          el.scrollLeft = d.left - (e.clientX - d.startX);
          el.scrollTop = d.top - (e.clientY - d.startY);
        }
      } else {
        const p = toCircuit(e.clientX, e.clientY);
        setDragState({ ...d, x: p.x, y: p.y });
      }
    };
    const up = (e: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const d = dragRef.current;
      setDragState(null);
      if (!d) return;
      if (d.type === "palette") {
        const rect = svgRef.current?.getBoundingClientRect();
        const inside =
          rect &&
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom;
        const shape = { kind: d.kind, component: d.component };
        const height = partHeight(shape, libRef.current);
        const width = partWidth(shape, libRef.current);
        if (d.moved && inside) {
          const p = toCircuit(e.clientX, e.clientY);
          addPart(d.kind, p.x - width / 2, p.y - height / 2, d.component);
        } else if (!d.moved && d.component && libRef.current.has(d.component)) {
          // A tap on a saved component opens it for editing; dragging is what places it.
          const def = [...components].find((c) => c.id === d.component);
          if (def) startEdit(def);
        } else if (!d.moved) {
          // A tap adds the part in a free spot, for touch screens and keyboards.
          const n = circuitRef.current.parts.length;
          addPart(d.kind, 40 + (n % 6) * 24, 40 + (n % 6) * 24, d.component);
        }
      } else if (d.type === "move") {
        if (!d.moved && !d.additive) {
          // A plain click on one part of a group keeps only that part selected.
          if (Object.keys(d.origins).length > 1) {
            setSelected({ parts: [d.id], wire: null });
          }
          const part = circuitRef.current.parts.find((p) => p.id === d.id);
          if (
            part?.kind === "input" ||
            part?.kind === "pinIn" ||
            part?.kind === "clock"
          ) {
            setCircuit((c) => ({
              ...c,
              parts: c.parts.map((p) =>
                p.id === d.id ? { ...p, on: !p.on } : p,
              ),
            }));
          }
        }
      } else if (d.type === "wire" && (d.count || d.bus)) {
        // A whole group or bus dropped on a group of inputs, or on the boxes of an output bus: each source
        // is wired to the target of the same place in the list.
        // The nearest group or bus is the target, so brackets that touch each other are still reachable.
        const hit = nearestTarget(
          Array.from(
            document.querySelectorAll<HTMLElement>(
              "[data-in-group],[data-in-bus]",
            ),
          ),
          e.clientX,
          e.clientY,
        );
        if (hit) {
          const group = hit.getAttribute("data-in-group");
          const bus = hit.getAttribute("data-in-bus");
          const targets = group
            ? (() => {
                const [to, start, count] = group.split(":");
                return Array.from({ length: Number(count) }, (_, i) => ({
                  id: to,
                  port: Number(start) + i,
                }));
              })()
            : (bus ?? "")
                .split(",")
                .filter(Boolean)
                .map((id) => ({ id, port: 0 }));
          const sources =
            d.bus ??
            Array.from({ length: d.count ?? 0 }, (_, i) => ({
              id: d.from,
              port: d.fromPort + i,
            }));
          // Different sizes: the first ones join the first ones, up to the smaller group's size.
          const n = Math.min(sources.length, targets.length);
          if (n > 0)
            setCircuit((c) =>
              connectBus(
                c,
                libRef.current,
                sources.slice(0, n),
                targets.slice(0, n),
                newId,
              ),
            );
        }
      } else if (d.type === "wire") {
        const target = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest("[data-in]");
        const spec = target?.getAttribute("data-in");
        if (spec) {
          const [to, port] = spec.split(":");
          setCircuit((c) =>
            connect(
              c,
              libRef.current,
              d.from,
              d.fromPort,
              to,
              Number(port),
              newId(),
            ),
          );
        }
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const onPalettePointerDown =
    (kind: PartKind, label: string, component?: string) =>
    (e: PointerEvent) => {
      e.preventDefault();
      if (readOnlyRef.current) return;
      track({
        type: "palette",
        kind,
        component,
        label,
        clientX: e.clientX,
        clientY: e.clientY,
        moved: false,
      });
    };

  /** Opens what a placed component or gate is made of in its own tab. True when there was something to open. */
  const openInside = (part: Part): boolean => {
    const def =
      part.kind === "custom"
        ? libRef.current.get(part.component ?? "")
        : builtinFor(part.kind);
    if (!def) return false;
    startEdit(def);
    return true;
  };

  /** Starts moving the view: dragging scrolls the canvas. */
  const startPan = (e: PointerEvent) => {
    const el = stageRef.current;
    if (!el) return;
    track({
      type: "pan",
      startX: e.clientX,
      startY: e.clientY,
      left: el.scrollLeft,
      top: el.scrollTop,
    });
  };

  const onPartPointerDown = (part: Part) => (e: PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (panningRef.current || e.button === 1) {
      startPan(e);
      return;
    }
    // Two presses on the same part in quick succession go inside it.
    const now = performance.now();
    const before = lastTap.current;
    lastTap.current = { id: part.id, at: now };
    if (before.id === part.id && now - before.at < 400) {
      lastTap.current = { id: "", at: 0 };
      if (openInside(part)) return;
    }
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    const current = selectedRef.current.parts;
    let parts = current;
    if (additive) {
      parts = current.includes(part.id)
        ? current.filter((id) => id !== part.id)
        : [...current, part.id];
    } else if (!current.includes(part.id)) {
      parts = [part.id];
    }
    setSelected({ parts, wire: null });
    if (readOnlyRef.current) {
      // Inside a gate only the switches can be played with.
      if (
        part.kind === "input" ||
        part.kind === "pinIn" ||
        part.kind === "clock"
      )
        updatePart(part.id, { on: !part.on });
      return;
    }
    if (!parts.includes(part.id)) return; // Shift-click removed it: nothing to drag.
    const origins: Record<string, { x: number; y: number }> = {};
    for (const q of circuitRef.current.parts) {
      // Locked parts keep their structure: dragging one moves all of them together.
      const lockedTogether = part.locked === true && q.locked === true;
      if (parts.includes(q.id) || lockedTogether)
        origins[q.id] = { x: q.x, y: q.y };
    }
    const p = toCircuit(e.clientX, e.clientY);
    track({
      type: "move",
      id: part.id,
      origins,
      startCX: p.x,
      startCY: p.y,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      additive,
    });
  };

  /** Pressing on empty canvas starts a selection box (and clears, unless Shift/Ctrl/⌘ is held). */
  const onCanvasPointerDown = (e: PointerEvent) => {
    e.preventDefault();
    if (panningRef.current || e.button === 1) {
      startPan(e);
      return;
    }
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    const base = additive ? selectedRef.current.parts : [];
    setSelected({ parts: base, wire: null });
    const p = toCircuit(e.clientX, e.clientY);
    track({
      type: "box",
      x1: p.x,
      y1: p.y,
      x2: p.x,
      y2: p.y,
      base,
      moved: false,
    });
  };

  const onOutputPointerDown =
    (part: Part, port: number) => (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (panningRef.current || e.button === 1) {
        startPan(e);
        return;
      }
      if (readOnlyRef.current) return;
      const spot = outputPorts(part, libRef.current)[port];
      if (spot)
        track({
          type: "wire",
          from: part.id,
          fromPort: port,
          x: spot.x,
          y: spot.y,
        });
    };

  /** Starts a wire from a whole group of outputs: dropped on a group of inputs it joins them one by one. */
  const onGroupPointerDown =
    (part: Part, start: number, count: number) => (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (panningRef.current || e.button === 1) {
        startPan(e);
        return;
      }
      if (readOnlyRef.current) return;
      const spot = outputPorts(part, libRef.current)[start];
      if (spot)
        track({
          type: "wire",
          from: part.id,
          fromPort: start,
          count,
          x: spot.x,
          y: spot.y,
        });
    };

  /** Starts a wire from a bus on the canvas: its inputs, in order, go to a group or to an output bus. */
  const onBusPointerDown = (members: Part[]) => (e: PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (panningRef.current || e.button === 1) {
      startPan(e);
      return;
    }
    if (readOnlyRef.current || members.length === 0) return;
    const first = members[0];
    const spot = outputPorts(first, libRef.current)[0];
    if (spot)
      track({
        type: "wire",
        from: first.id,
        fromPort: 0,
        count: members.length,
        bus: members.map((p) => ({ id: p.id, port: 0 })),
        x: spot.x,
        y: spot.y,
      });
  };

  /** The group or bus nearest to a point, within `reach` pixels. Brackets that touch are told apart by it. */
  const nearestTarget = (
    targets: HTMLElement[],
    x: number,
    y: number,
    reach = 32,
  ): HTMLElement | null => {
    let best: HTMLElement | null = null;
    let bestD = reach;
    for (const el of targets) {
      const r = el.getBoundingClientRect();
      const d = Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y);
      if (d <= bestD) {
        bestD = d;
        best = el;
      }
    }
    return best;
  };

  const hasSelection = selected.parts.length > 0 || selected.wire !== null;
  /** Turns the selected gates and components between left-to-right and top-to-bottom. */
  const rotateSelected = () => {
    if (readOnlyRef.current) return;
    const ids = new Set(selectedRef.current.parts);
    const turnable = circuitRef.current.parts.filter(
      (p) => ids.has(p.id) && canRotate(p.kind),
    );
    if (turnable.length === 0) return;
    const make = !turnable.every((p) => p.rotated === true);
    const turn = new Set(turnable.map((p) => p.id));
    setCircuit((c) => ({
      ...c,
      parts: c.parts.map((p) => {
        if (!turn.has(p.id)) return p;
        const { rotated: _old, ...rest } = p;
        return make ? { ...rest, rotated: true } : rest;
      }),
    }));
  };
  /** Renames the selected boxes at once: the name typed is the base, and the boxes are named base0, base1...
   * in the order they sit on the canvas (top to bottom, then left to right). */
  const multiNameField = () => {
    if (isBuiltin) return null;
    const picked = circuit.parts
      .filter((p) => selected.parts.includes(p.id))
      .sort((a, b) => a.y - b.y || a.x - b.x);
    if (
      picked.length < 2 ||
      !picked.every((p) =>
        ["input", "output", "pinIn", "pinOut"].includes(p.kind),
      )
    )
      return null;
    const shownBase = multiDraft ?? "";
    const apply = (base: string) => {
      const clash = picked.some((p, i) => {
        const name = base.trim() ? `${base.trim()}${i}` : "";
        return (
          name !== "" &&
          nameTaken(circuit, p.kind as "pinIn" | "pinOut", name, p.id)
        );
      });
      if (clash) {
        setMessage(t.duplicateInput);
        return;
      }
      setMessage("");
      const ids = new Map(picked.map((p, i) => [p.id, i]));
      setCircuit((c) => ({
        ...c,
        parts: c.parts.map((p) => {
          const i = ids.get(p.id);
          if (i === undefined) return p;
          const name = base.trim()
            ? `${base.trim().slice(0, 20)}${i}`
            : undefined;
          return { ...p, name };
        }),
      }));
    };
    return (
      <label class="ls-field">
        <span>{t.nameField}</span>
        <input
          class="ls-input"
          type="text"
          maxLength={20}
          placeholder={t.multiNamePlaceholder}
          disabled={readOnly}
          value={shownBase}
          onInput={(e) => {
            const value = (e.target as HTMLInputElement).value;
            setMultiDraft(value);
            apply(value);
          }}
          onBlur={() => setMultiDraft(null)}
        />
        <span class="ls-muted">{t.multiNameHint}</span>
      </label>
    );
  };
  /** The group the selected input or output boxes are in: typing a name puts them all in that group. */
  const groupField = () => {
    if (isBuiltin) return null;
    const picked = circuit.parts.filter((p) => selected.parts.includes(p.id));
    if (
      picked.length === 0 ||
      !picked.every((p) =>
        ["pinIn", "pinOut", "input", "output"].includes(p.kind),
      )
    )
      return null;
    const shared = new Set(picked.map((p) => p.group ?? ""));
    const names = [
      ...new Set(
        circuit.parts
          .map((p) => p.group)
          .filter((g): g is string => typeof g === "string" && g !== ""),
      ),
    ];
    return (
      <label class="ls-field">
        <span>{t.groupField}</span>
        <input
          class="ls-input"
          type="text"
          maxLength={24}
          list="ls-group-names"
          placeholder={t.groupNone}
          disabled={readOnly}
          value={groupDraft ?? (shared.size === 1 ? [...shared][0] : "")}
          onInput={(e) => {
            const raw = (e.target as HTMLInputElement).value;
            setGroupDraft(raw);
            const group = raw.trim().slice(0, 24);
            const ids = new Set(picked.map((p) => p.id));
            setCircuit((c) => ({
              ...c,
              parts: c.parts.map((p) => {
                if (!ids.has(p.id)) return p;
                const { group: _old, ...rest } = p;
                return group ? { ...rest, group } : rest;
              }),
            }));
          }}
          onBlur={() => setGroupDraft(null)}
        />
        <datalist id="ls-group-names">
          {names.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
      </label>
    );
  };
  /** The check that turns the selected parts to run top to bottom. */
  const rotateCheck = () => {
    const picked = circuit.parts.filter((p) => selected.parts.includes(p.id));
    if (picked.length === 0 || !picked.every((p) => canRotate(p.kind)))
      return null;
    return (
      <label class="ls-check">
        <input
          type="checkbox"
          disabled={readOnly}
          checked={picked.every((p) => p.rotated === true)}
          onChange={rotateSelected}
        />
        <span>{t.rotatedField}</span>
      </label>
    );
  };
  /** The check that keeps the selected parts where they are when the canvas is auto-aligned. */
  const lockCheck = () => {
    const picked = circuit.parts.filter((p) => selected.parts.includes(p.id));
    const all = picked.length > 0 && picked.every((p) => p.locked === true);
    return (
      <label class="ls-check">
        <input
          type="checkbox"
          disabled={readOnly}
          checked={all}
          onChange={(e) => {
            const locked = (e.target as HTMLInputElement).checked;
            const ids = new Set(selected.parts);
            setCircuit((c) => ({
              ...c,
              parts: c.parts.map((p) => {
                if (!ids.has(p.id)) return p;
                const { locked: _old, ...rest } = p;
                return locked ? { ...rest, locked: true } : rest;
              }),
            }));
          }}
        />
        <span>{t.lockedField}</span>
      </label>
    );
  };

  /** The one selected switch, light or box, when it can be given a name. */
  const only =
    selected.parts.length === 1
      ? circuit.parts.find((p) => p.id === selected.parts[0])
      : undefined;
  // Input and output boxes, and the number and display blocks, take a name.
  const nameable =
    only &&
    [
      "input",
      "output",
      "pinIn",
      "pinOut",
      "number",
      "number8",
      "display",
      "display8",
    ].includes(only.kind)
      ? only
      : undefined;
  /** Input and output boxes need names no other box of their kind has. */
  const pinKind =
    nameable && (nameable.kind === "pinIn" || nameable.kind === "pinOut")
      ? nameable.kind
      : null;
  const typedName =
    nameable && nameDraft?.id === nameable.id
      ? nameDraft.value
      : (nameable?.name ?? "");
  const clash =
    !!nameable &&
    pinKind !== null &&
    nameTaken(circuit, pinKind, typedName, nameable.id);
  const duplicateIds = new Set(duplicatePins(circuit).map((p) => p.id));

  /** Sets the number a number block shows, kept to what its bits can hold. */
  const setNumber = (part: Part, value: number) =>
    updatePart(part.id, {
      value: Number.isFinite(value)
        ? Math.min(numberLimit(part), Math.max(0, Math.round(value)))
        : 0,
    });

  /** Changes one part's own settings: its name, or the position of a switch. */
  const updatePart = (id: string, change: Partial<Part>) =>
    setCircuit((c) => ({
      ...c,
      parts: c.parts.map((p) => (p.id === id ? { ...p, ...change } : p)),
    }));

  /** The component whose tab is open, or nothing on the main canvas. */
  const activeComponent =
    active === MAIN ? undefined : allDefs.find((c) => c.id === active);

  /** The saved canvas whose tab is open, if the tab is one. */
  const activeCanvas = canvases.find((c) => c.id === active);

  const renameComponent = (id: string, name: string) =>
    setComponents((list) =>
      list.map((c) => (c.id === id ? { ...c, name: name.slice(0, 40) } : c)),
    );

  const deleteSelected = () => {
    if (readOnlyRef.current) return;
    const sel = selectedRef.current;
    if (sel.parts.length > 0) {
      setCircuit((c) => removeParts(c, sel.parts));
    } else if (sel.wire) {
      const id = sel.wire;
      setCircuit((c) => removeWire(c, id));
    }
    setSelected(NOTHING);
  };

  const copySelected = (): boolean => {
    const ids = selectedRef.current.parts;
    if (ids.length === 0) return false;
    clipRef.current = copyParts(circuitRef.current, ids);
    pasteCount.current = 0;
    return true;
  };

  const pasteClip = (): boolean => {
    const clip = clipRef.current;
    if (readOnlyRef.current || !clip || clip.parts.length === 0) return false;
    pasteCount.current += 1;
    const step = 30 * pasteCount.current;
    const result = pasteParts(
      circuitRef.current,
      libRef.current,
      clip,
      step,
      step,
      newId,
      boundsRef.current,
    );
    setCircuit(result.circuit);
    setSelected({ parts: result.ids, wire: null });
    return true;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLElement &&
        /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
      )
        return;
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
      } else if (mod && key === "c") {
        if (copySelected()) e.preventDefault();
      } else if (mod && key === "x") {
        if (copySelected()) {
          e.preventDefault();
          deleteSelected();
        }
      } else if (mod && key === "v") {
        if (pasteClip()) e.preventDefault();
      } else if (mod && key === "a") {
        e.preventDefault();
        setSelected({
          parts: circuitRef.current.parts.map((p) => p.id),
          wire: null,
        });
      } else if (!mod && !e.altKey && key === "r") {
        rotateSelected();
      } else if (e.key === "Escape") {
        setSelected(NOTHING);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Holding Space turns the pointer into the hand until it is let go.
  useEffect(() => {
    const typing = (e: KeyboardEvent) =>
      e.target instanceof HTMLElement &&
      /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName);
    const down = (e: KeyboardEvent) => {
      if (e.key !== " " || typing(e)) return;
      e.preventDefault();
      setSpaceDown(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " ") setSpaceDown(false);
    };
    const reset = () => setSpaceDown(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", reset);
    };
  }, []);

  const clear = () => {
    if (readOnly) return;
    const empty = () => {
      setCircuit(EMPTY);
      setSelected(NOTHING);
    };
    if (realCircuit.parts.length === 0) empty();
    else ask(t.confirmClear, empty);
  };

  /** Asks a question in the page's own dialog; `yes` runs only on OK. */
  const ask = (
    text: string,
    yes: () => void,
    extra?: { lists?: { title: string; names: string[] }[]; danger?: boolean },
  ) => {
    setOpenMenu(null);
    setAsking({ text, yes, ...extra });
  };

  // ── Components ──

  /** Stops a save while two input boxes, or two output boxes, share a name. */
  const refuseDuplicateNames = (c: Circuit): boolean => {
    const dup = duplicatePins(c)[0];
    if (!dup) return false;
    const text = dup.kind === "pinIn" ? t.duplicateInput : t.duplicateOutput;
    setMessage(`${text} (${dup.name})`);
    return true;
  };

  /** Saves what is on screen as a new component under a name, and opens it in a tab of its own.
   * From the canvas, the canvas is emptied for the next build. From a component's tab it makes a
   * copy: the component being edited keeps what it had saved, and its tab closes. */
  const saveAsComponent = () => {
    const name = (naming ?? "").trim().slice(0, 40);
    if (!name) {
      setMessage(t.nameRequired);
      return;
    }
    if (refuseDuplicateNames(realCircuit)) return;
    const from = active;
    const id = newId();
    const ordered = withoutSwitchState(sortPins(realCircuit));
    setComponents((list) => [...list, { id, name, circuit: ordered }]);
    // The canvas and a saved canvas stay as they are; a component's tab becomes the copy.
    const stays = from === MAIN || isCanvasId(from);
    setEdits((all) => {
      if (stays) return { ...all, [id]: ordered };
      const { [from]: _source, ...rest } = all;
      return { ...rest, [id]: ordered };
    });
    setOpenTabs((tabs) => [...tabs.filter((x) => stays || x !== from), id]);
    if (from === MAIN) setMain(EMPTY);
    setActive(id);
    setSelected(NOTHING);
    setNaming(null);
    setMessage("");
    setNotice("");
  };

  /** Whether a tab is a saved canvas, which works like a component's tab. */
  const isCanvasId = (id: string) => canvases.some((c) => c.id === id);

  /** Asks for the name to save what is on screen as a canvas. From a canvas's own tab it starts from its
   * name, to make a copy. */
  const askForCanvasName = () => {
    setOpenMenu(null);
    if (realCircuit.parts.length === 0) return;
    const current = canvases.find((c) => c.id === active);
    setNamingFor("canvas");
    setNaming(current ? `${current.name} 2` : "");
    setMessage("");
  };

  /** Asks for the name of a new, empty canvas. */
  const askForNewCanvas = () => {
    setOpenMenu(null);
    setNamingFor("newCanvas");
    setNaming("");
    setMessage("");
  };

  /** Asks for the name of a new, empty component. */
  const askForNewComponent = () => {
    setOpenMenu(null);
    setNamingFor("newComponent");
    setNaming("");
    setMessage("");
  };

  /** Makes the empty component and opens it in a tab, ready to be built. */
  const createComponent = () => {
    const name = (naming ?? "").trim().slice(0, 40);
    if (!name) {
      setMessage(t.nameRequired);
      return;
    }
    const id = newId();
    setComponents((list) => [...list, { id, name, circuit: EMPTY }]);
    setEdits((all) => ({ ...all, [id]: EMPTY }));
    setOpenTabs((tabs) => [...tabs, id]);
    setActive(id);
    setSelected(NOTHING);
    setNaming(null);
    setMessage("");
    setNotice("");
  };

  /** A name for a canvas that no other canvas has: `name`, or `name 2`, `name 3`... */
  const freeCanvasName = (name: string) => {
    const taken = new Set(canvases.map((c) => c.name.trim().toLowerCase()));
    let candidate = name;
    for (let n = 2; taken.has(candidate.toLowerCase()); n++)
      candidate = `${name} ${n}`;
    return candidate;
  };

  /** Makes a new canvas with `circuit`, saved in the browser and open in a tab of its own. */
  const addCanvas = (name: string, circuit: Circuit) => {
    const made = { id: newId(), name, circuit: withoutSwitchState(circuit) };
    setCanvases((list) => [...list, made]);
    setOpenTabs((tabs) => [...tabs, made.id]);
    setEdits((all) => ({ ...all, [made.id]: circuit }));
    setActive(made.id);
    setSelected(NOTHING);
    setNaming(null);
    setMessage("");
    setNotice("");
  };

  /** Saves what is on screen as a new canvas under a name, and opens it in its own tab. */
  const saveCanvas = () => {
    const name = (naming ?? "").trim().slice(0, 40);
    if (!name) {
      setMessage(t.nameRequired);
      return;
    }
    addCanvas(freeCanvasName(name), realCircuit);
    setNotice(t.canvasSaved);
  };

  /** Makes an empty canvas and opens it in a tab, ready to be built. */
  const createCanvas = () => {
    const name = (naming ?? "").trim().slice(0, 40);
    if (!name) {
      setMessage(t.nameRequired);
      return;
    }
    addCanvas(freeCanvasName(name), EMPTY);
  };

  /** Opens a saved canvas in a tab of its own, so several can be open together. */
  const openCanvas = (saved: Component) => startEdit(saved);

  const renameCanvas = (id: string, name: string) =>
    setCanvases((list) =>
      list.map((c) => (c.id === id ? { ...c, name: name.slice(0, 40) } : c)),
    );

  const deleteCanvas = (saved: Component) =>
    ask(
      t.confirmDeleteCanvas,
      () => {
        setCanvases((list) => list.filter((c) => c.id !== saved.id));
        closeTab(saved.id, false);
      },
      { danger: true },
    );

  /** Asks for a name for a new component. A copy of a component starts from its own name. */
  const askForName = () => {
    const source = allDefs.find((c) => c.id === active);
    setNamingFor("component");
    setNaming(source ? `${source.name} 2` : "");
    setMessage("");
    setOpenMenu(null);
  };

  /** True when the tab holds edits that are not saved into the component yet. */
  const isDirty = (id: string) => {
    if (isBuiltinId(id)) return false;
    const saved =
      lib.get(id)?.circuit ?? canvases.find((c) => c.id === id)?.circuit;
    // Where the switches stand is not part of what is saved.
    return (
      !!edits[id] &&
      JSON.stringify(withoutSwitchState(edits[id])) !==
        JSON.stringify(saved && withoutSwitchState(saved))
    );
  };

  /** Moves an open tab to where another one is. The canvas tab stays first. */
  const moveTab = (from: string, to: string) => {
    if (from === to) return;
    setOpenTabs((tabs) => {
      const without = tabs.filter((x) => x !== from);
      const at = without.indexOf(to);
      if (at < 0 || !tabs.includes(from)) return tabs;
      without.splice(at, 0, from);
      return without;
    });
  };
  /** The tab being dragged, and the tab it is over. */
  const [dragTab, setDragTab] = useState<string | null>(null);
  const [overTab, setOverTab] = useState<string | null>(null);

  const switchTab = (id: string) => {
    if (id === active) return;
    setActive(id);
    setSelected(NOTHING);
    setNaming(null);
    setMessage("");
    setNotice("");
  };

  // ── Sharing ──

  /** Hands the browser a JSON file to download. */
  const download = (text: string, name: string) => {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const today = () => new Date().toISOString().slice(0, 10);

  /** Downloads the components and the saved canvases as one JSON file, with a version so later releases can still read it. */
  const exportAll = () => {
    download(
      exportComponents(components, canvases),
      `logic-components-${today()}.json`,
    );
    setMessage("");
    setInfo({
      error: false,
      text: [
        components.length > 0 ? `${components.length} ${t.exportedCount}` : "",
        canvases.length > 0 ? `${canvases.length} ${t.exportedCanvases}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
    });
  };

  /** What the Save item does on its own: save the canvas under a name, or save the open component. */
  const primarySave = () => {
    setOpenMenu(null);
    if (active === MAIN) askForCanvasName();
    else saveTab(active);
  };

  /** Reads an exported file: its components and canvases join what the browser has. Nothing changes
   * unless the whole file reads. */
  const importFile = async (file: File) => {
    setNotice("");
    if (file.size > IMPORT_MAX_SIZE) {
      setInfo({ error: true, text: t.importInvalid });
      return;
    }
    const result = importComponents(
      await file.text(),
      components,
      newId,
      canvases,
    );
    if (result.ok === false) {
      setInfo({
        error: true,
        text:
          result.error === "newer"
            ? t.importNewer
            : result.error === "empty"
              ? t.importEmpty
              : t.importInvalid,
      });
      return;
    }
    setComponents(result.components);
    setCanvases(result.canvases);
    setMessage("");
    setInfo({
      error: false,
      text: [
        result.added > 0 ? `${result.added} ${t.importedCount}` : "",
        result.addedCanvases > 0
          ? `${result.addedCanvases} ${t.importedCanvases}`
          : "",
        result.skipped + result.skippedCanvases > 0
          ? `${result.skipped + result.skippedCanvases} ${t.importedSkipped}`
          : "",
        result.dropped > 0 ? `${result.dropped} ${t.importedDropped}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
    });
  };

  /** Opens a component in its own tab, or goes to the tab if it is already open. */
  const startEdit = (component: Component) => {
    if (!openTabs.includes(component.id)) {
      setOpenTabs((tabs) => [...tabs, component.id]);
      setEdits((all) => ({ ...all, [component.id]: component.circuit }));
    }
    switchTab(component.id);
  };

  const closeTab = (id: string, check = true) => {
    if (check && isDirty(id)) {
      ask(t.confirmDiscard, () => closeTab(id, false));
      return;
    }
    setOpenTabs((tabs) => tabs.filter((x) => x !== id));
    setEdits((all) => {
      const { [id]: _gone, ...rest } = all;
      return rest;
    });
    if (activeRef.current === id) {
      setActive(MAIN);
      setSelected(NOTHING);
    }
    setMessage("");
  };

  /** Writes the tab's circuit into its component, so every copy of it updates. Its boxes are put in
   * alphabetical order, and wherever the component is placed the wires keep joining the same boxes even if
   * a rename or a new box changed which port is which. */
  const saveTab = (id: string) => {
    const typed = edits[id];
    if (!typed || isBuiltinId(id)) return;
    if (isCanvasId(id)) {
      // A saved canvas is only its drawing: nothing else depends on its ports.
      setCanvases((list) =>
        list.map((c) =>
          c.id === id ? { ...c, circuit: withoutSwitchState(typed) } : c,
        ),
      );
      setMessage("");
      setNotice(t.canvasSaved);
      return;
    }
    if (refuseDuplicateNames(typed)) return;
    if (usesComponent(typed, lib, id)) {
      setMessage(t.cycle);
      return;
    }
    const edited = withoutSwitchState(sortPins(typed));
    const before = lib.get(id)?.circuit;
    const remaps = new Map(before ? [[id, portRemap(before, edited)]] : []);
    const follow = (c: Circuit) => remapPorts(c, remaps);
    const next = components.map((c) =>
      c.id === id
        ? { ...c, circuit: edited }
        : { ...c, circuit: follow(c.circuit) },
    );
    const nextLib = libraryOf(next);
    // A box that is gone leaves wires that no longer fit: drop them.
    setComponents(
      next.map((c) => ({ ...c, circuit: pruneWires(c.circuit, nextLib) })),
    );
    setMain((m) => pruneWires(follow(m), nextLib));
    setCanvases((list) =>
      list.map((c) => ({
        ...c,
        circuit: pruneWires(follow(c.circuit), nextLib),
      })),
    );
    setEdits((all) =>
      Object.fromEntries(
        Object.entries(all).map(([k, v]) => [
          k,
          k === id ? edited : pruneWires(follow(v), nextLib),
        ]),
      ),
    );
    setMessage("");
  };

  const deleteComponent = (component: Component) => {
    // Everything that places it loses its copies: say which, so the user knows what the delete costs.
    const used = usersOf(component.id, components, [
      { id: MAIN, name: t.canvasTab, circuit: main },
      ...canvases,
    ]);
    const lists = [
      { title: t.usedByComponents, names: used.components.map((c) => c.name) },
      { title: t.usedByCanvases, names: used.canvases.map((c) => c.name) },
    ].filter((l) => l.names.length > 0);
    ask(
      lists.length > 0
        ? `${t.confirmDeleteComponent} ${t.deleteEffect}`
        : `${t.confirmDeleteComponent} ${t.usedByNothing}`,
      () => {
        setComponents((list) =>
          list
            .filter((c) => c.id !== component.id)
            .map((c) => ({
              ...c,
              circuit: removeComponentInstances(c.circuit, component.id),
            })),
        );
        setMain((m) => removeComponentInstances(m, component.id));
        setEdits((all) =>
          Object.fromEntries(
            Object.entries(all)
              .filter(([k]) => k !== component.id)
              .map(([k, v]) => [k, removeComponentInstances(v, component.id)]),
          ),
        );
        setCanvases((list) =>
          list.map((c) => ({
            ...c,
            circuit: removeComponentInstances(c.circuit, component.id),
          })),
        );
        setOpenTabs((tabs) => tabs.filter((x) => x !== component.id));
        if (activeRef.current === component.id) setActive(MAIN);
        setSelected(NOTHING);
      },
      { lists, danger: true },
    );
  };

  // Every component stays in the list. The one open in a tab is shown faded and cannot be dragged onto
  // its own canvas, since a component cannot be placed inside itself.
  const listed = components;

  /** A wire leaves an output to the right, or downwards from a turned part, and enters an input from
   * the left, or from above into a turned part. */
  const wirePath = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    down1 = false,
    down2 = false,
  ) => {
    const dx = Math.max(40, Math.abs(x2 - x1) / 2);
    const dy = Math.max(40, Math.abs(y2 - y1) / 2);
    const c1 = down1 ? `${x1} ${y1 + dy}` : `${x1 + dx} ${y1}`;
    const c2 = down2 ? `${x2} ${y2 - dy}` : `${x2 - dx} ${y2}`;
    return `M ${x1} ${y1} C ${c1}, ${c2}, ${x2} ${y2}`;
  };

  /** Wires run in straight horizontal and vertical lines. A wire that goes forward turns once, half way
   * between its two ends. A wire that goes backwards (a feedback loop) leaves its output, goes up to a lane
   * above the circuit, runs across and comes down into its input, so it never crosses a part. */
  const orthoPath = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    lane: number,
    channel: number,
    bend = 0.5,
  ) => {
    if (x2 > x1 + 24) {
      // Each wire turns at its own point of the gap, so lines leaving one output do not stack up.
      const mid = Math.round(x1 + (x2 - x1) * bend);
      return `M ${x1} ${y1} H ${mid} V ${y2} H ${x2}`;
    }
    // Each loop steps a little further out, so two loops do not share a line.
    const up = Math.max(4, channel - lane * 6);
    const out = x1 + 14 + lane * 6;
    const into = x2 - 14 - lane * 6;
    return `M ${x1} ${y1} H ${out} V ${up} H ${into} V ${y2} H ${x2}`;
  };
  /** The lane a feedback wire uses above the circuit: the highest the parts allow, down a little each time. */
  const channelTop = Math.max(
    4,
    Math.min(...circuit.parts.map((p) => p.y), 1000) - 14,
  );

  const partById = (id: string) => circuit.parts.find((p) => p.id === id);

  /** Where each forward wire turns. Wires that run through the same gap turn at their own x, ordered by
   * their ends, so they fan out as separate lines instead of one bundle. */
  const bendOf = new Map<string, number>();
  {
    const gaps = new Map<string, { id: string; y1: number; y2: number }[]>();
    for (const w of circuit.wires) {
      const from = partById(w.from);
      const to = partById(w.to);
      const a = from && outputPorts(from, lib)[w.fromPort ?? 0];
      const b = to && inputPorts(to, lib)[w.toPort];
      if (!a || !b || b.x <= a.x + 24) continue;
      const key = `${Math.round(a.x)}:${Math.round(b.x)}`;
      gaps.set(key, [...(gaps.get(key) ?? []), { id: w.id, y1: a.y, y2: b.y }]);
    }
    for (const list of gaps.values()) {
      list.sort((p, q) => p.y1 - q.y1 || p.y2 - q.y2);
      list.forEach((item, i) =>
        bendOf.set(
          item.id,
          list.length === 1 ? 0.5 : 0.15 + (0.7 * i) / (list.length - 1),
        ),
      );
    }
  }

  /** Lane of each feedback wire, so two loops never share a line. */
  const laneOf = new Map<string, number>();
  {
    let lane = 0;
    for (const w of circuit.wires) {
      const from = partById(w.from);
      const to = partById(w.to);
      const a = from && outputPorts(from, lib)[w.fromPort ?? 0];
      const b = to && inputPorts(to, lib)[w.toPort];
      if (!from || !a || !b) continue;
      if (!isTurned(from) && !isTurned(to) && b.x <= a.x + 24)
        laneOf.set(w.id, lane++);
    }
  }

  /** One wire: its line, and a wide invisible line on top of it for clicking. */
  /** Wires that touch a selected part: they are highlighted, so every connection of a point can be seen. */
  // Selecting a box that belongs to a bus selects the whole bus: all of its boxes' cables are lit.
  const selBusEnds = (() => {
    const picked = new Set(selected.parts);
    if (picked.size === 0) return null;
    const bus = canvasBuses(circuit).find((b) =>
      b.members.some((m) => picked.has(m.id)),
    );
    return bus
      ? bus.members.map((p) => ({
          id: p.id,
          port: 0,
          out: bus.kind === "input",
        }))
      : null;
  })();
  const litEnds = busSel ? busSel.ends : selBusEnds;
  /** Clicking one pin lights only the cables that are connected to it. */
  const pickPort = (id: string, port: number, out: boolean) => {
    setSelected(NOTHING);
    setBusSel({ ends: [{ id, port, out }] });
  };
  const litWire = (w: Wire) => {
    if (litEnds)
      return litEnds.some((e) =>
        e.out
          ? w.from === e.id && (w.fromPort ?? 0) === e.port
          : w.to === e.id && w.toPort === e.port,
      );
    return selected.parts.includes(w.from) || selected.parts.includes(w.to);
  };
  const drawWire = (w: Wire) => {
    const from = partById(w.from);
    const to = partById(w.to);
    const a = from && outputPorts(from, lib)[w.fromPort ?? 0];
    const b = to && inputPorts(to, lib)[w.toPort];
    if (!from || !a || !b) return null;
    const key = outputKey(from, w.fromPort ?? 0, lib);
    const on = key !== null && live?.values.get(key) === true;
    const isSelected = selected.wire === w.id;
    const turned = isTurned(from) || isTurned(to);
    const bend = bendOf.get(w.id) ?? 0.5;
    const d = turned
      ? wirePath(a.x, a.y, b.x, b.y, isTurned(from), isTurned(to))
      : orthoPath(a.x, a.y, b.x, b.y, laneOf.get(w.id) ?? 0, channelTop, bend);
    // While something is selected, the wires that do not touch it step back.
    const focusing =
      litEnds !== null || selected.parts.length > 0 || selected.wire !== null;
    const dim = focusing && !isSelected && !litWire(w);
    return (
      <g key={w.id}>
        {/* A halo under the highlighted wires: it shows even when a wire is also on (green). */}
        {litWire(w) && !isSelected && <path d={d} class="ls-wire-halo" />}
        <path
          d={d}
          class={`ls-wire${on ? " ls-on" : ""}${isSelected ? " ls-selected" : ""}${litWire(w) && !isSelected ? " ls-lit" : ""}${dim ? " ls-dim" : ""}`}
        />
        <path
          d={d}
          class="ls-wire-hit"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (panningRef.current || e.button === 1) {
              e.preventDefault();
              startPan(e);
              return;
            }
            setSelected({ parts: [], wire: w.id });
          }}
        />
      </g>
    );
  };

  return (
    <div class="ls">
      <header class="ls-header">
        <div class="ls-bar ls-appbar">
          <strong class="ls-title">{t.title}</strong>
          <div class="ls-menubar" ref={menuBarRef} role="menubar">
            <div class="ls-menu-wrap">
              <button
                type="button"
                class="ls-menu-btn"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={openMenu === "file"}
                onClick={() => setOpenMenu(openMenu === "file" ? null : "file")}
                onPointerEnter={() => openMenu && setOpenMenu("file")}
              >
                {t.menuFile}
              </button>
              {openMenu === "file" && (
                <div class="ls-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    class="ls-menu-item"
                    onClick={askForNewCanvas}
                  >
                    {t.newCanvas}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    class="ls-menu-item"
                    onClick={askForNewComponent}
                  >
                    {t.newComponent}
                  </button>
                  <div class="ls-menu-sep" role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    class="ls-menu-item"
                    disabled={
                      active === MAIN
                        ? realCircuit.parts.length === 0
                        : !isDirty(active)
                    }
                    onClick={primarySave}
                  >
                    {active === MAIN ? t.saveCanvas : t.save}
                  </button>
                  {isCanvasId(active) && (
                    <button
                      type="button"
                      role="menuitem"
                      class="ls-menu-item"
                      onClick={askForCanvasName}
                    >
                      {t.saveAsNewCanvas}
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    class="ls-menu-item"
                    onClick={askForName}
                  >
                    {active === MAIN || isCanvasId(active)
                      ? t.saveAsComponent
                      : t.saveAsNew}
                  </button>
                  <div class="ls-menu-sep" role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    class="ls-menu-item"
                    disabled={readOnly || circuit.parts.length < 2}
                    onClick={() => {
                      setOpenMenu(null);
                      // Laid out to the visible width, so it fits the screen at the current zoom.
                      const view = {
                        width: stage.w / zoomRef.current,
                        height: stage.h / zoomRef.current,
                      };
                      setCircuit((c) => autoLayout(c, lib, view));
                    }}
                  >
                    {t.autoAlign}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    class="ls-menu-item"
                    disabled={readOnly}
                    onClick={() => {
                      setOpenMenu(null);
                      clear();
                    }}
                  >
                    {t.clear}
                  </button>
                </div>
              )}
            </div>
            <div class="ls-menu-wrap">
              <button
                type="button"
                class="ls-menu-btn"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={openMenu === "components"}
                onClick={() =>
                  setOpenMenu(openMenu === "components" ? null : "components")
                }
                onPointerEnter={() => openMenu && setOpenMenu("components")}
              >
                {t.menuComponents}
              </button>
              {openMenu === "components" && (
                <div class="ls-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    class="ls-menu-item"
                    disabled={components.length === 0 && canvases.length === 0}
                    onClick={() => {
                      setOpenMenu(null);
                      exportAll();
                    }}
                  >
                    {t.exportComponents}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    class="ls-menu-item"
                    onClick={() => {
                      setOpenMenu(null);
                      fileRef.current?.click();
                    }}
                  >
                    {t.importComponents}
                  </button>
                </div>
              )}
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label={t.importComponents}
            onChange={(e) => {
              const field = e.target as HTMLInputElement;
              const file = field.files?.[0];
              field.value = "";
              if (file) void importFile(file);
            }}
          />
          {!sim.stable && <span class="ls-warn">{t.unstable}</span>}
        </div>

        {naming !== null && (
          <div
            class="ls-modal-backdrop"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) setNaming(null);
            }}
          >
            <form
              class="ls-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ls-modal-title"
              onSubmit={(e) => {
                e.preventDefault();
                if (namingFor === "canvas") saveCanvas();
                else if (namingFor === "newCanvas") createCanvas();
                else if (namingFor === "newComponent") createComponent();
                else saveAsComponent();
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setNaming(null);
              }}
            >
              <h2 id="ls-modal-title" class="ls-modal-title">
                {namingFor === "canvas" || namingFor === "newCanvas"
                  ? t.canvasNameLabel
                  : t.nameLabel}
              </h2>
              <input
                class="ls-input"
                type="text"
                maxLength={40}
                placeholder={
                  namingFor === "canvas" || namingFor === "newCanvas"
                    ? t.canvasNameLabel
                    : t.nameLabel
                }
                aria-label={
                  namingFor === "canvas" || namingFor === "newCanvas"
                    ? t.canvasNameLabel
                    : t.nameLabel
                }
                ref={nameInputRef}
                value={naming}
                onInput={(e) => setNaming((e.target as HTMLInputElement).value)}
              />
              <div class="ls-modal-actions">
                <button
                  type="button"
                  class="ls-btn"
                  onClick={() => setNaming(null)}
                >
                  {t.cancel}
                </button>
                <button type="submit" class="ls-run">
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        )}

        {asking && (
          <div
            class="ls-modal-backdrop"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) setAsking(null);
            }}
          >
            <div
              class="ls-modal"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="ls-ask-text"
              onKeyDown={(e) => {
                if (e.key === "Escape") setAsking(null);
              }}
            >
              <p id="ls-ask-text" class="ls-modal-title">
                {asking.text}
              </p>
              {asking.lists?.map((list) => (
                <div class="ls-modal-list" key={list.title}>
                  <strong>{list.title}</strong>
                  <ul>
                    {list.names.map((name, i) => (
                      <li key={`${name}${i}`}>{name}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <div class="ls-modal-actions">
                <button
                  type="button"
                  class="ls-btn"
                  onClick={() => setAsking(null)}
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  class={`ls-run${asking.danger ? " ls-danger" : ""}`}
                  ref={askOkRef}
                  onClick={() => {
                    const yes = asking.yes;
                    setAsking(null);
                    yes();
                  }}
                >
                  {t.confirmOk}
                </button>
              </div>
            </div>
          </div>
        )}

        {info && (
          <div
            class="ls-modal-backdrop"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) setInfo(null);
            }}
          >
            <div
              class="ls-modal"
              role={info.error ? "alertdialog" : "dialog"}
              aria-modal="true"
              aria-labelledby="ls-info-text"
              onKeyDown={(e) => {
                if (e.key === "Escape") setInfo(null);
              }}
            >
              <p id="ls-info-text" class="ls-modal-title">
                {info.text}
              </p>
              <div class="ls-modal-actions">
                <button
                  type="button"
                  class="ls-run"
                  ref={infoOkRef}
                  onClick={() => setInfo(null)}
                >
                  {t.confirmOk}
                </button>
              </div>
            </div>
          </div>
        )}

        {message && (
          <p class="ls-warn" role="alert">
            {message}
          </p>
        )}
        {notice && (
          <p class="ls-note" role="status">
            {notice}
          </p>
        )}

        <div
          class="ls-tabs"
          role="tablist"
          data-lenis-prevent
          onWheel={(e) => {
            // A wheel turned up or down moves the tabs sideways, as a mouse does on a horizontal list.
            const el = e.currentTarget as HTMLElement;
            if (el.scrollWidth <= el.clientWidth) return;
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              e.preventDefault();
              el.scrollLeft += e.deltaY;
            }
          }}
        >
          <button
            type="button"
            role="tab"
            class="ls-tab"
            aria-selected={active === MAIN}
            onClick={() => switchTab(MAIN)}
          >
            {t.canvasTab}
          </button>
          {openTabs.map((id) => {
            const name =
              allDefs.find((c) => c.id === id)?.name ??
              canvases.find((c) => c.id === id)?.name ??
              "?";
            return (
              <div
                class={`ls-tab-wrap${overTab === id && dragTab && dragTab !== id ? " ls-tab-over" : ""}`}
                key={id}
                draggable
                onDragStart={(e) => {
                  setDragTab(id);
                  e.dataTransfer?.setData("text/plain", id);
                  if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  if (!dragTab) return;
                  e.preventDefault();
                  setOverTab(id);
                }}
                onDragLeave={() => setOverTab((o) => (o === id ? null : o))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragTab) moveTab(dragTab, id);
                  setDragTab(null);
                  setOverTab(null);
                }}
                onDragEnd={() => {
                  setDragTab(null);
                  setOverTab(null);
                }}
              >
                <button
                  type="button"
                  role="tab"
                  class="ls-tab"
                  aria-selected={active === id}
                  title={name}
                  onClick={() => switchTab(id)}
                >
                  {name}
                  {isDirty(id) ? " •" : ""}
                </button>
                <button
                  type="button"
                  class="ls-tab-close"
                  aria-label={`${t.closeTab} ${name}`}
                  title={t.closeTab}
                  onClick={() => closeTab(id)}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      </header>

      <div
        class="ls-palette"
        role="group"
        aria-label={t.palette}
        data-lenis-prevent
      >
        <span class="ls-palette-title">{t.palette}</span>
        {PARTS_LIST.map((kind) => (
          <button
            type="button"
            class="ls-chip"
            key={kind}
            onPointerDown={onPalettePointerDown(kind, kindLabel(kind as Named))}
          >
            {kindLabel(kind as Named)}
          </button>
        ))}
        {listed.length > 0 && (
          <span class="ls-palette-title">{t.componentsTitle}</span>
        )}
        {listed.map((component) => (
          <div
            class={`ls-component${component.id === active ? " ls-component-open" : ""}`}
            key={component.id}
          >
            <button
              type="button"
              class={`ls-chip ls-chip-custom${component.basic ? " ls-chip-basic" : ""}`}
              disabled={component.id === active}
              title={
                component.basic
                  ? `${component.name} · ${t.basicField}`
                  : component.name
              }
              onPointerDown={
                component.id === active
                  ? undefined
                  : onPalettePointerDown("custom", component.name, component.id)
              }
              // Drag to place it; a click opens it for editing.
              aria-label={`${component.name}. ${t.edit}`}
            >
              {component.name}
            </button>
          </div>
        ))}
        {canvases.length > 0 && (
          <span class="ls-palette-title">{t.canvasesTitle}</span>
        )}
        {canvases.map((saved) => (
          <div class="ls-component ls-canvas-row" key={saved.id}>
            <button
              type="button"
              class="ls-chip ls-chip-canvas"
              title={saved.name}
              onClick={() => openCanvas(saved)}
            >
              {saved.name}
            </button>
          </div>
        ))}
      </div>

      <div class="ls-stage-wrap">
        <div class="ls-tools" role="group" aria-label={t.toolsLabel}>
          <button
            type="button"
            class="ls-tool"
            aria-pressed={!panTool}
            title={t.toolSelect}
            onClick={(e) => {
              setPanTool(false);
              // Let go of the button, so Space moves the view instead of pressing it again.
              (e.currentTarget as HTMLElement).blur();
            }}
          >
            ↖ {t.toolSelect}
          </button>
          <button
            type="button"
            class="ls-tool"
            aria-pressed={panTool}
            title={t.toolPanHint}
            onClick={(e) => {
              setPanTool(true);
              (e.currentTarget as HTMLElement).blur();
            }}
          >
            ✋ {t.toolPan}
          </button>
        </div>
        <div
          class={`ls-stage${panning ? " ls-pan" : ""}${drag?.type === "pan" ? " ls-panning" : ""}`}
          ref={stageRef}
          data-lenis-prevent
          onWheel={(e) => {
            // Ctrl (or Cmd) with the wheel zooms, keeping the point under the pointer where it is.
            if (!(e.ctrlKey || e.metaKey)) return;
            const el = stageRef.current;
            if (!el) return;
            e.preventDefault();
            const rect = el.getBoundingClientRect();
            zoomTo(
              // Scaled by how far the wheel or pinch moved: a trackpad pinch sends many small steps.
              zoomRef.current *
                Math.exp(-Math.max(-50, Math.min(50, e.deltaY)) * 0.0015),
              e.clientX - rect.left,
              e.clientY - rect.top,
            );
          }}
        >
          <svg
            ref={svgRef}
            class="ls-canvas"
            width={(svgW + MARGIN) * zoom}
            height={(svgH + MARGIN) * zoom}
            viewBox={`${-MARGIN} ${-MARGIN} ${svgW + MARGIN} ${svgH + MARGIN}`}
            onPointerDown={onCanvasPointerDown}
          >
            {circuit.wires.map((w) =>
              w.id === selected.wire || litWire(w) ? null : drawWire(w),
            )}

            {drag?.type === "wire" &&
              (() => {
                const from = partById(drag.from);
                const a = from && outputPorts(from, lib)[drag.fromPort];
                return a ? (
                  <path
                    d={orthoPath(a.x, a.y, drag.x, drag.y, 0, channelTop)}
                    class="ls-wire ls-draft"
                  />
                ) : null;
              })()}

            {frames.map((frame) => (
              <g
                key={frame.id}
                class={`ls-frame ls-frame-${Math.min(frame.depth, 3)}`}
              >
                <rect
                  x={frame.x}
                  y={frame.y}
                  width={frame.width}
                  height={frame.height}
                  rx={12}
                />
                <text x={frame.x + 10} y={frame.y + 16} class="ls-frame-name">
                  {frame.name.slice(0, 24)}
                </text>
              </g>
            ))}
            {circuit.parts.map((part) => {
              const h = partHeight(part, lib);
              const w = partWidth(part, lib);
              const def =
                part.kind === "custom"
                  ? lib.get(part.component ?? "")
                  : undefined;
              const value = live?.values.get(part.id) === true;
              // A turned part is drawn as usual and then flipped over its diagonal: the left edge becomes
              // the top edge. `frame` is the size it is drawn at before that.
              const turned = isTurned(part);
              const frame = frameSize(part, lib);
              const flip = turned
                ? `matrix(0 1 1 0 ${part.x - part.y} ${part.y - part.x})`
                : undefined;
              // With a gate icon, or turned, the name is over the part and the edit button sits next to it.
              const named = !!def && (!!def.icon || turned);
              const editX = named
                ? part.x + w / 2 + Math.min(def.name.length, 22) * 3.4 + 14
                : part.x + w - 16;
              const editY = named ? part.y - (turned ? 18 : 6) : part.y + 11;
              const isSelected = selected.parts.includes(part.id);
              const showsValue =
                part.kind === "input" ||
                part.kind === "pinIn" ||
                part.kind === "clock"
                  ? part.on === true
                  : part.kind === "output" || part.kind === "pinOut"
                    ? value
                    : false;
              return (
                <g key={part.id}>
                  <g onPointerDown={onPartPointerDown(part)} class="ls-part">
                    <rect
                      x={part.x}
                      y={part.y}
                      width={w}
                      height={h}
                      rx={10}
                      class={`ls-node ls-${part.kind}${isSelected ? " ls-selected" : ""}${showsValue ? " ls-on" : ""}${duplicateIds.has(part.id) ? " ls-error" : ""}${GATE_KINDS.includes(part.kind) || PIECE_KINDS.includes(part.kind) || part.kind === "bjt" || def?.icon ? " ls-gate-hit" : ""}`}
                    />
                    {part.kind === "display" || part.kind === "display8" ? (
                      <>
                        {part.name?.trim() && (
                          <text x={part.x} y={part.y - 6} class="ls-part-name">
                            {part.name.trim().slice(0, 20)}
                          </text>
                        )}
                        {inputPorts(part, lib).map((p, bit) => (
                          <text
                            key={`bit${bit}`}
                            x={p.x + 14}
                            y={p.y}
                            class="ls-pin ls-pin-in"
                          >
                            {bitNames(part)[bit]}
                          </text>
                        ))}
                        <text
                          x={part.x + w / 2 + 12}
                          y={part.y + h / 2}
                          class="ls-display-value"
                        >
                          {sim.numbers.get(part.id) ?? 0}
                        </text>
                      </>
                    ) : part.kind === "number" || part.kind === "number8" ? (
                      <>
                        {part.name?.trim() && (
                          <text x={part.x} y={part.y - 6} class="ls-part-name">
                            {part.name.trim().slice(0, 20)}
                          </text>
                        )}
                        <foreignObject
                          x={part.x + 8}
                          y={part.y + 6}
                          width={w - 16}
                          height={30}
                          onPointerDown={(e) => e.stopPropagation()}
                        >
                          {optionLabels(part) ? (
                            <select
                              class="ls-num-select"
                              aria-label={t.numberValue}
                              value={String(partNumber(part))}
                              onChange={(e) =>
                                setNumber(
                                  part,
                                  Number((e.target as HTMLSelectElement).value),
                                )
                              }
                            >
                              {Array.from(
                                {
                                  length: Math.min(numberLimit(part) + 1, 256),
                                },
                                (_, i) => (
                                  <option key={i} value={String(i)}>
                                    {optionLabels(part)?.[i] || String(i)}
                                  </option>
                                ),
                              )}
                            </select>
                          ) : (
                            <div class="ls-num">
                              <button
                                type="button"
                                class="ls-num-btn"
                                aria-label={t.up}
                                onClick={() =>
                                  setNumber(part, partNumber(part) + 1)
                                }
                              >
                                ▲
                              </button>
                              <input
                                class="ls-num-input"
                                type="number"
                                min={0}
                                max={numberLimit(part)}
                                aria-label={`${t.numberValue} (0–${numberLimit(part)})`}
                                value={partNumber(part)}
                                onInput={(e) => {
                                  const field = e.target as HTMLInputElement;
                                  if (field.value.trim() === "") return;
                                  const n = Number(field.value);
                                  if (
                                    Number.isInteger(n) &&
                                    n >= 0 &&
                                    n <= numberLimit(part)
                                  ) {
                                    setNumber(part, n);
                                  } else {
                                    // Out of range: show the last valid number again.
                                    field.value = String(partNumber(part));
                                  }
                                }}
                                onChange={(e) =>
                                  setNumber(
                                    part,
                                    Number(
                                      (e.target as HTMLInputElement).value,
                                    ),
                                  )
                                }
                              />
                              <button
                                type="button"
                                class="ls-num-btn"
                                aria-label={t.down}
                                onClick={() =>
                                  setNumber(part, partNumber(part) - 1)
                                }
                              >
                                ▼
                              </button>
                            </div>
                          )}
                        </foreignObject>
                        {outputPorts(part, lib).map((p, bit) => (
                          <text
                            key={`bit${bit}`}
                            x={p.x - 14}
                            y={p.y}
                            class="ls-pin ls-pin-out"
                          >
                            {bitNames(part)[bit]}
                          </text>
                        ))}
                      </>
                    ) : part.kind === "custom" && def ? (
                      <>
                        {def.icon ? (
                          <g transform={flip}>
                            <GateSymbol
                              kind={def.icon}
                              x={part.x}
                              y={part.y}
                              h={frame.height}
                              width={frame.width}
                              selected={isSelected}
                              on={
                                live?.values.get(
                                  outputKey(part, 0, lib) ?? "",
                                ) === true
                              }
                              inputYs={flatInputPorts(part, lib).map(
                                (p) => p.y,
                              )}
                              outputYs={flatOutputPorts(part, lib).map(
                                (p) => p.y,
                              )}
                            />
                          </g>
                        ) : turned ? null : (
                          <text
                            x={part.x + 12}
                            y={part.y + PART_HEADER / 2 + 1}
                            class="ls-label ls-title-text"
                          >
                            {def.name.slice(0, 22)}
                          </text>
                        )}
                        {(def.icon || turned) && (
                          <text
                            x={part.x + w / 2}
                            y={part.y - (turned ? 18 : 6)}
                            class="ls-label ls-icon-name"
                          >
                            {def.name.slice(0, 22)}
                          </text>
                        )}
                        {inputPorts(part, lib).map((p, i) => {
                          // Turned, the names read downwards from the top edge, beside the lead.
                          const x = turned
                            ? p.x + (def.icon ? 9 : 0)
                            : p.x + 14;
                          const y = turned
                            ? p.y + 14
                            : p.y - (def.icon ? 9 : 0);
                          return (
                            <text
                              key={`in${i}`}
                              x={x}
                              y={y}
                              transform={
                                turned ? `rotate(90 ${x} ${y})` : undefined
                              }
                              class="ls-pin ls-pin-in"
                            >
                              {pinText(pinsIn(def.circuit)[i], i)}
                            </text>
                          );
                        })}
                        {outputPorts(part, lib).map((p, i) => {
                          const x = turned
                            ? p.x + (def.icon ? 9 : 0)
                            : p.x - 14;
                          const y = turned
                            ? p.y - 14
                            : p.y - (def.icon ? 9 : 0);
                          return (
                            <text
                              key={`out${i}`}
                              x={x}
                              y={y}
                              transform={
                                turned ? `rotate(90 ${x} ${y})` : undefined
                              }
                              class="ls-pin ls-pin-out"
                            >
                              {pinText(pinsOut(def.circuit)[i], i)}
                            </text>
                          );
                        })}
                      </>
                    ) : part.kind === "bjt" ? (
                      <BjtSymbol
                        x={part.x}
                        y={part.y}
                        selected={isSelected}
                        supplied={wiredInputs.has(`${part.id}:1`)}
                      />
                    ) : PIECE_KINDS.includes(part.kind) ? (
                      <PieceSymbol
                        kind={part.kind as PieceKind}
                        x={part.x}
                        y={part.y}
                        h={h}
                        selected={isSelected}
                        on={value}
                      />
                    ) : GATE_KINDS.includes(part.kind) ? (
                      <g transform={flip}>
                        <GateSymbol
                          kind={part.kind as SymbolKind}
                          x={part.x}
                          y={part.y}
                          h={frame.height}
                          selected={isSelected}
                          on={value}
                        />
                      </g>
                    ) : (
                      <text
                        x={part.x + w / 2}
                        y={part.y + h / 2}
                        class="ls-label"
                      >
                        {labelOf(part).slice(0, 14)}
                      </text>
                    )}
                  </g>
                  {inputPorts(part, lib).map((p, i) => (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r={7}
                      class="ls-port"
                      data-in={`${part.id}:${i}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        pickPort(part.id, i, false);
                      }}
                    />
                  ))}
                  {outputPorts(part, lib).map((p, i) => {
                    const key = outputKey(part, i, lib);
                    const on = key !== null && live?.values.get(key) === true;
                    return (
                      <circle
                        key={i}
                        cx={p.x}
                        cy={p.y}
                        r={7}
                        class={`ls-port ls-out${on ? " ls-on" : ""}`}
                        onPointerDown={onOutputPointerDown(part, i)}
                        onClick={(e) => {
                          e.stopPropagation();
                          pickPort(part.id, i, true);
                        }}
                      />
                    );
                  })}
                  {portGroups(part, lib).map((g) => {
                    // A bracket along the ports of a group, with a handle on it: dragging from the handle
                    // of outputs onto the handle of inputs joins them one by one.
                    const ports = (
                      g.dir === "in"
                        ? inputPorts(part, lib)
                        : outputPorts(part, lib)
                    ).slice(g.start, g.start + g.count);
                    if (ports.length === 0) return null;
                    const nx = turned ? 0 : g.dir === "in" ? -1 : 1;
                    const ny = turned ? (g.dir === "in" ? -1 : 1) : 0;
                    const reach = 16;
                    const first = ports[0];
                    const last = ports[ports.length - 1];
                    const mx = (first.x + last.x) / 2 + nx * reach;
                    const my = (first.y + last.y) / 2 + ny * reach;
                    const key = `${g.dir}${g.start}`;
                    return (
                      <g key={`group${key}`} class="ls-group">
                        <path
                          class="ls-group-bracket"
                          d={`M ${first.x} ${first.y} L ${first.x + nx * reach} ${first.y + ny * reach} L ${last.x + nx * reach} ${last.y + ny * reach} L ${last.x} ${last.y}`}
                        />
                        <path
                          class="ls-bus-hit"
                          d={`M ${first.x} ${first.y} L ${first.x + nx * reach} ${first.y + ny * reach} L ${last.x + nx * reach} ${last.y + ny * reach} L ${last.x} ${last.y}`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setSelected(NOTHING);
                            setBusSel({
                              ends: Array.from({ length: g.count }, (_, i) => ({
                                id: part.id,
                                port: g.start + i,
                                out: g.dir === "out",
                              })),
                            });
                          }}
                        />
                        {g.name && (
                          <text
                            x={mx + nx * 12}
                            y={my + ny * 12}
                            class="ls-group-name"
                            transform={
                              turned
                                ? undefined
                                : `rotate(-90 ${mx + nx * 12} ${my + ny * 12})`
                            }
                          >
                            {g.name.slice(0, 16)}
                          </text>
                        )}
                        <rect
                          x={mx - 7}
                          y={my - 7}
                          width={14}
                          height={14}
                          rx={3}
                          class="ls-group-handle"
                          data-in-group={
                            g.dir === "in"
                              ? `${part.id}:${g.start}:${g.count}`
                              : undefined
                          }
                          onPointerDown={
                            g.dir === "out"
                              ? onGroupPointerDown(part, g.start, g.count)
                              : undefined
                          }
                        >
                          <title>
                            {g.name || t.groupDefault} · {g.count}
                          </title>
                        </rect>
                      </g>
                    );
                  })}
                  {part.locked && (
                    <text
                      x={part.x + 4}
                      y={part.y - 4}
                      class="ls-lock"
                      aria-label={t.lockedField}
                    >
                      🔒
                    </text>
                  )}
                  {part.kind === "custom" && (
                    <g
                      class="ls-edit"
                      role="button"
                      aria-label={`${t.edit} ${componentName(part)}`}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (def) startEdit(def);
                      }}
                    >
                      <title>{t.edit}</title>
                      <circle cx={editX} cy={editY} r={8} />
                      <text x={editX} y={editY}>
                        ✎
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {!readOnly &&
              canvasBuses(circuit).map((bus) => {
                const spots = bus.members
                  .map((p) =>
                    bus.kind === "input"
                      ? outputPorts(p, lib)[0]
                      : inputPorts(p, lib)[0],
                  )
                  .filter((q): q is { x: number; y: number } => !!q);
                if (spots.length === 0) return null;
                const dir = bus.kind === "input" ? 1 : -1;
                const edge =
                  bus.kind === "input"
                    ? Math.max(...spots.map((q) => q.x))
                    : Math.min(...spots.map((q) => q.x));
                const top = Math.min(...spots.map((q) => q.y));
                const bottom = Math.max(...spots.map((q) => q.y));
                const reach = 16;
                const bx = edge + dir * reach;
                const mid = (top + bottom) / 2;
                return (
                  <g
                    key={`bus-${bus.kind}-${bus.name}`}
                    class="ls-group ls-bus"
                  >
                    <path
                      class="ls-group-bracket"
                      d={`M ${edge} ${top} L ${bx} ${top} L ${bx} ${bottom} L ${edge} ${bottom}`}
                    />
                    <path
                      class="ls-bus-hit"
                      d={`M ${edge} ${top} L ${bx} ${top} L ${bx} ${bottom} L ${edge} ${bottom}`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelected(NOTHING);
                        setBusSel({
                          ends: bus.members.map((p) => ({
                            id: p.id,
                            port: 0,
                            out: bus.kind === "input",
                          })),
                        });
                      }}
                    />
                    <text x={bx} y={top - 10} class="ls-group-name">
                      {bus.name.slice(0, 16)}
                    </text>
                    <rect
                      x={bx - 7}
                      y={mid - 7}
                      width={14}
                      height={14}
                      rx={3}
                      class="ls-group-handle"
                      data-in-bus={
                        bus.kind === "output"
                          ? bus.members.map((p) => p.id).join(",")
                          : undefined
                      }
                      onPointerDown={
                        bus.kind === "input"
                          ? onBusPointerDown(bus.members)
                          : undefined
                      }
                    >
                      <title>
                        {bus.name} · {bus.members.length}
                      </title>
                    </rect>
                  </g>
                );
              })}
            {/* The selected wire is drawn last, over the parts, so both of its ends can be seen. */}
            {circuit.wires.map((w) =>
              w.id === selected.wire || litWire(w) ? drawWire(w) : null,
            )}
            {drag?.type === "box" && drag.moved && (
              <rect
                x={Math.min(drag.x1, drag.x2)}
                y={Math.min(drag.y1, drag.y2)}
                width={Math.abs(drag.x2 - drag.x1)}
                height={Math.abs(drag.y2 - drag.y1)}
                class="ls-box"
              />
            )}
            {/* Pins are clickable above the cables that end on them: a click selects the pin, not the cable. */}
            {circuit.parts.map((part) => (
              <g key={`pins${part.id}`}>
                {inputPorts(part, lib).map((p, i) => (
                  <circle
                    key={`in${i}`}
                    cx={p.x}
                    cy={p.y}
                    r={8}
                    class="ls-pin-hit"
                    data-in={`${part.id}:${i}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      pickPort(part.id, i, false);
                    }}
                  />
                ))}
                {outputPorts(part, lib).map((p, i) => (
                  <circle
                    key={`out${i}`}
                    cx={p.x}
                    cy={p.y}
                    r={8}
                    class="ls-pin-hit"
                    onPointerDown={onOutputPointerDown(part, i)}
                    onClick={(e) => {
                      e.stopPropagation();
                      pickPort(part.id, i, true);
                    }}
                  />
                ))}
              </g>
            ))}
          </svg>
        </div>
        {metricsOpen && (
          <Metrics
            simTime={simTime}
            parts={circuit.parts.length}
            wires={circuit.wires.length}
            onClose={() => setMetricsOpen(false)}
          />
        )}
        <div class="ls-zoom" role="group" aria-label={t.zoomLabel}>
          <button
            type="button"
            class={`ls-zoom-btn${metricsOpen ? " ls-zoom-on" : ""}`}
            aria-pressed={metricsOpen}
            title={t.metricsButton}
            onClick={() => setMetricsOpen((open) => !open)}
          >
            ⏱
          </button>
          <button
            type="button"
            class="ls-zoom-btn"
            aria-label={t.zoomOut}
            title={t.zoomOut}
            disabled={zoom <= 0.25}
            onClick={() => zoomBy(1 / 1.25)}
          >
            −
          </button>
          <button
            type="button"
            class="ls-zoom-level"
            title={t.zoomReset}
            onClick={() => zoomBy(1 / zoomRef.current)}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            class="ls-zoom-btn"
            aria-label={t.zoomIn}
            title={t.zoomIn}
            disabled={zoom >= 3}
            onClick={() => zoomBy(1.25)}
          >
            +
          </button>
        </div>
        {/* The code map: the whole circuit small, with a dotted frame on what the canvas shows now. */}
        <CodeMap
          parts={circuit.parts}
          lib={lib}
          width={svgW + MARGIN}
          height={svgH + MARGIN}
          margin={MARGIN}
          zoom={zoom}
          stage={stageRef}
          room={{ w: stage.w, h: stage.h }}
          onGo={(x, y) => {
            const el = stageRef.current;
            if (!el) return;
            el.scrollLeft = x * zoom - el.clientWidth / 2;
            el.scrollTop = y * zoom - el.clientHeight / 2;
          }}
        />
      </div>

      <aside class="ls-inspector" aria-label={t.properties} data-lenis-prevent>
        <span class="ls-palette-title">{t.properties}</span>
        {!hasSelection && (
          <>
            <strong>
              {activeComponent ? t.componentSettings : t.canvasSettings}
            </strong>

            {activeCanvas && (
              <label class="ls-field">
                <span>{t.nameField}</span>
                <input
                  class="ls-input"
                  type="text"
                  maxLength={40}
                  value={renameDraft ?? activeCanvas.name}
                  aria-invalid={renameDraft !== null && !renameDraft.trim()}
                  onInput={(e) => {
                    const value = (e.target as HTMLInputElement).value;
                    setRenameDraft(value);
                    if (value.trim()) renameCanvas(activeCanvas.id, value);
                  }}
                  onBlur={() => setRenameDraft(null)}
                />
                {renameDraft !== null && !renameDraft.trim() && (
                  <span class="ls-error" role="alert">
                    {t.nameRequired}
                  </span>
                )}
              </label>
            )}
            {activeComponent && (
              <label class="ls-field">
                <span>{t.nameField}</span>
                <input
                  class="ls-input"
                  type="text"
                  maxLength={40}
                  disabled={readOnly}
                  value={renameDraft ?? activeComponent.name}
                  aria-invalid={renameDraft !== null && !renameDraft.trim()}
                  onInput={(e) => {
                    const value = (e.target as HTMLInputElement).value;
                    setRenameDraft(value);
                    // A component always keeps a name: an empty field is not applied.
                    if (value.trim())
                      renameComponent(activeComponent.id, value);
                  }}
                  onBlur={() => setRenameDraft(null)}
                />
                {renameDraft !== null && !renameDraft.trim() && (
                  <span class="ls-error" role="alert">
                    {t.nameRequired}
                  </span>
                )}
              </label>
            )}
            {activeComponent && (
              <label class="ls-field">
                <span>{t.iconField}</span>
                <select
                  disabled={readOnly}
                  value={activeComponent.icon ?? ""}
                  onChange={(e) => {
                    const value = (e.target as HTMLSelectElement).value;
                    setComponents((list) =>
                      list.map((c) => {
                        if (c.id !== activeComponent.id) return c;
                        const { icon: _old, ...rest } = c;
                        return value
                          ? { ...rest, icon: value as ComponentIcon }
                          : rest;
                      }),
                    );
                  }}
                >
                  <option value="">{t.iconNone}</option>
                  {COMPONENT_ICONS.map((kind) => (
                    <option key={kind} value={kind}>
                      {t[kind]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {activeComponent && (
              <label class="ls-check">
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={activeComponent.basic === true}
                  onChange={(e) => {
                    const basic = (e.target as HTMLInputElement).checked;
                    setComponents((list) =>
                      list.map((c) => {
                        if (c.id !== activeComponent.id) return c;
                        const { basic: _old, ...rest } = c;
                        return basic ? { ...rest, basic: true } : rest;
                      }),
                    );
                  }}
                />
                <span>{t.basicField}</span>
              </label>
            )}
            <label class="ls-check">
              <input
                type="checkbox"
                checked={showInternals}
                onChange={(e) => {
                  setShowInternals((e.target as HTMLInputElement).checked);
                  setShowBasic(false);
                  setSelected(NOTHING);
                }}
              />
              <span>{t.showInternals}</span>
            </label>
            <label class="ls-check">
              <input
                type="checkbox"
                checked={showBasic}
                onChange={(e) => {
                  setShowBasic((e.target as HTMLInputElement).checked);
                  setShowInternals(false);
                  setSelected(NOTHING);
                }}
              />
              <span>{t.showBasic}</span>
            </label>
            <dl class="ls-ports">
              <dt>{t.partsCount}</dt>
              <dd>{partCount(realCircuit)}</dd>
              <dt>{t.transistorsCount}</dt>
              <dd>{transistorCount(realCircuit, lib)}</dd>
              <dt>{t.wiresCount}</dt>
              <dd>{realCircuit.wires.length}</dd>
              {activeComponent && (
                <>
                  <dt>{t.inputsLabel}</dt>
                  <dd>
                    {pinsIn(realCircuit)
                      .map((pin, i) => pinText(pin, i))
                      .join(", ") || "—"}
                  </dd>
                  <dt>{t.outputsLabel}</dt>
                  <dd>
                    {pinsOut(realCircuit)
                      .map((pin, i) => pinText(pin, i))
                      .join(", ") || "—"}
                  </dd>
                </>
              )}
            </dl>
            <p class="ls-muted">
              {isBuiltin
                ? t.builtinNote
                : showBasic
                  ? t.basicNote
                  : showInternals
                    ? t.internalsNote
                    : t.nothingSelected}
            </p>
            {activeComponent && (
              <button
                type="button"
                class="ls-btn ls-btn-danger"
                disabled={readOnly}
                onClick={() => deleteComponent(activeComponent)}
              >
                {t.deleteComponent}
              </button>
            )}
            {activeCanvas && (
              <button
                type="button"
                class="ls-btn ls-btn-danger"
                onClick={() => deleteCanvas(activeCanvas)}
              >
                {t.deleteComponent}
              </button>
            )}
          </>
        )}
        {selected.wire && (
          <>
            <strong>{t.wireSelected}</strong>
            <button
              type="button"
              class="ls-btn"
              disabled={readOnly}
              onClick={deleteSelected}
            >
              {t.delete}
            </button>
          </>
        )}
        {selected.parts.length > 1 && (
          <>
            <strong>
              {selected.parts.length} {t.partsSelected}
            </strong>
            {lockCheck()}
            {rotateCheck()}
            {multiNameField()}
            {groupField()}
            <button
              type="button"
              class="ls-btn"
              disabled={readOnly}
              onClick={deleteSelected}
            >
              {t.delete}
            </button>
          </>
        )}
        {only &&
          (() => {
            const def =
              only.kind === "custom"
                ? lib.get(only.component ?? "")
                : undefined;
            return (
              <>
                <strong>
                  {def ? def.name : kindLabel(only.kind as Named)}
                </strong>
                {lockCheck()}
                {rotateCheck()}
                {groupField()}
                {only &&
                  (only.kind === "number8" || only.kind === "display8") && (
                    <label class="ls-field">
                      <span>{t.bitsField}</span>
                      <input
                        class="ls-input"
                        type="number"
                        min={1}
                        max={16}
                        disabled={readOnly}
                        value={bitsOf(only)}
                        onChange={(e) => {
                          const typed = Math.round(
                            Number((e.target as HTMLInputElement).value),
                          );
                          const bits = Math.min(16, Math.max(1, typed || 8));
                          // Wires to bits that no longer exist are dropped with the change.
                          setCircuit((c) =>
                            pruneWires(
                              {
                                ...c,
                                parts: c.parts.map((p) =>
                                  p.id === only.id ? { ...p, bits } : p,
                                ),
                              },
                              libRef.current,
                            ),
                          );
                        }}
                      />
                      <span class="ls-muted">{t.bitsHint}</span>
                    </label>
                  )}
                {only && only.kind === "number8" && (
                  <label class="ls-field">
                    <span>{t.labelsField}</span>
                    <textarea
                      class="ls-input ls-textarea"
                      rows={Math.min(8, Math.max(3, 2 ** bitsOf(only)))}
                      disabled={readOnly}
                      placeholder={t.labelsPlaceholder}
                      value={labelsDraft ?? (only.labels ?? []).join("\n")}
                      onInput={(e) => {
                        const raw = (e.target as HTMLTextAreaElement).value;
                        setLabelsDraft(raw);
                        // One name per line, the first line is the value 0.
                        const lines = raw
                          .split("\n")
                          .slice(0, Math.min(2 ** bitsOf(only), 256))
                          .map((l) => l.slice(0, LABEL_MAX));
                        const labels = lines.some((l) => l.trim() !== "")
                          ? lines
                          : undefined;
                        setCircuit((c) => ({
                          ...c,
                          parts: c.parts.map((p) => {
                            if (p.id !== only.id) return p;
                            const { labels: _old, ...rest } = p;
                            return labels ? { ...rest, labels } : rest;
                          }),
                        }));
                      }}
                      onBlur={() => setLabelsDraft(null)}
                    />
                    <span class="ls-muted">
                      {t.labelsHint.replace("{n}", String(2 ** bitsOf(only)))}
                    </span>
                  </label>
                )}
                {nameable && (
                  <label class="ls-field">
                    <span>{t.nameField}</span>
                    <input
                      class="ls-input"
                      type="text"
                      maxLength={24}
                      placeholder={t.boxName}
                      disabled={readOnly}
                      value={
                        nameDraft?.id === nameable.id
                          ? nameDraft.value
                          : (nameable.name ?? "")
                      }
                      aria-invalid={clash}
                      onInput={(e) => {
                        const value = (e.target as HTMLInputElement).value;
                        setNameDraft({ id: nameable.id, value });
                        // A name another box already has is not applied, and the error says why.
                        if (
                          pinKind &&
                          nameTaken(circuit, pinKind, value, nameable.id)
                        )
                          return;
                        updatePart(nameable.id, { name: value || undefined });
                      }}
                      onBlur={() => setNameDraft(null)}
                    />
                    {clash && (
                      <span class="ls-error" role="alert">
                        {pinKind === "pinIn"
                          ? t.duplicateInput
                          : t.duplicateOutput}
                      </span>
                    )}
                  </label>
                )}
                {GATE_KINDS.includes(only.kind) && (
                  <GateInfo
                    gate={only.kind as GateName}
                    onOpen={() => openInside(only)}
                  />
                )}
                {(only.kind === "input" || only.kind === "pinIn") && (
                  <label class="ls-check">
                    <input
                      type="checkbox"
                      checked={only.on === true}
                      onChange={(e) =>
                        updatePart(only.id, {
                          on: (e.target as HTMLInputElement).checked,
                        })
                      }
                    />
                    <span>{t.valueOn}</span>
                  </label>
                )}
                {only.kind === "clock" && (
                  <>
                    <label class="ls-field">
                      <span>{t.clockSpeed}</span>
                      <select
                        value={String(only.hz ?? 1)}
                        onChange={(e) =>
                          updatePart(only.id, {
                            hz: Number((e.target as HTMLSelectElement).value),
                          })
                        }
                      >
                        <option value="0">{t.clockStopped}</option>
                        {CLOCK_SPEEDS.map((hz) => (
                          <option key={hz} value={String(hz)}>
                            {hz} Hz
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      class="ls-btn"
                      onClick={() => updatePart(only.id, { on: !only.on })}
                    >
                      {t.clockFlip}
                    </button>
                  </>
                )}
                {def && (
                  <>
                    <button
                      type="button"
                      class="ls-btn"
                      onClick={() => startEdit(def)}
                    >
                      {t.openInside}
                    </button>
                    <dl class="ls-ports">
                      <dt>{t.inputsLabel}</dt>
                      <dd>
                        {pinsIn(def.circuit)
                          .map((pin, i) => pinText(pin, i))
                          .join(", ") || "—"}
                      </dd>
                      <dt>{t.outputsLabel}</dt>
                      <dd>
                        {pinsOut(def.circuit)
                          .map((pin, i) => pinText(pin, i))
                          .join(", ") || "—"}
                      </dd>
                    </dl>
                  </>
                )}
                <button
                  type="button"
                  class="ls-btn"
                  disabled={readOnly}
                  onClick={deleteSelected}
                >
                  {t.delete}
                </button>
              </>
            );
          })()}
      </aside>

      {drag?.type === "palette" && drag.moved && (
        <div
          class="ls-ghost"
          style={{ left: `${drag.clientX}px`, top: `${drag.clientY}px` }}
        >
          {drag.label}
        </div>
      )}
    </div>
  );
}
