import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { translations } from "../i18n/translations";
import {
  NODE_WIDTH,
  PART_KINDS,
  connect,
  hasOutput,
  inputPorts,
  outputPort,
  parseCircuit,
  partHeight,
  removePart,
  removeWire,
  simulate,
  type Circuit,
  type Part,
  type PartKind,
} from "../libraries/logic-circuit";
import { useLang } from "./use-lang";

const STORAGE_KEY = "logic-sim-circuit";
const CANVAS_W = 960;
const CANVAS_H = 560;

type Selection = { type: "part" | "wire"; id: string } | null;

type Drag =
  | {
      type: "palette";
      kind: PartKind;
      clientX: number;
      clientY: number;
      moved: boolean;
    }
  | {
      type: "move";
      id: string;
      offsetX: number;
      offsetY: number;
      moved: boolean;
      startX: number;
      startY: number;
    }
  | { type: "wire"; from: string; x: number; y: number };

let counter = 0;
const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;

export default function LogicSim() {
  const lang = useLang();
  const t = translations[lang].logicSim;
  const [circuit, setCircuit] = useState<Circuit>({ parts: [], wires: [] });
  const [running, setRunning] = useState(false);
  const [selected, setSelected] = useState<Selection>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const circuitRef = useRef(circuit);
  const dragRef = useRef<Drag | null>(null);
  const loaded = useRef(false);
  circuitRef.current = circuit;

  // Load once on the client, then keep the circuit saved.
  useEffect(() => {
    setCircuit(parseCircuit(localStorage.getItem(STORAGE_KEY)));
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (loaded.current)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(circuit));
  }, [circuit]);

  const sim = useMemo(() => simulate(circuit), [circuit]);
  const live = running ? sim : null;

  const label = (kind: PartKind): string => t[kind];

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

  const setDragState = (d: Drag | null) => {
    dragRef.current = d;
    setDrag(d);
  };

  const addPart = (kind: PartKind, x: number, y: number) => {
    const part: Part = {
      id: newId(),
      kind,
      x: Math.max(0, Math.min(CANVAS_W - NODE_WIDTH, Math.round(x))),
      y: Math.max(0, Math.min(CANVAS_H - partHeight(kind), Math.round(y))),
      ...(kind === "input" ? { on: false } : {}),
    };
    setCircuit((c) => ({ ...c, parts: [...c.parts, part] }));
    setSelected({ type: "part", id: part.id });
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
          setCircuit((c) => ({
            ...c,
            parts: c.parts.map((part) =>
              part.id === d.id
                ? {
                    ...part,
                    x: Math.max(
                      0,
                      Math.min(
                        CANVAS_W - NODE_WIDTH,
                        Math.round(p.x - d.offsetX),
                      ),
                    ),
                    y: Math.max(
                      0,
                      Math.min(
                        CANVAS_H - partHeight(part.kind),
                        Math.round(p.y - d.offsetY),
                      ),
                    ),
                  }
                : part,
            ),
          }));
        }
        setDragState({ ...d, moved });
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
        if (d.moved && inside) {
          const p = toCircuit(e.clientX, e.clientY);
          addPart(d.kind, p.x - NODE_WIDTH / 2, p.y - partHeight(d.kind) / 2);
        } else if (!d.moved) {
          // A tap adds the part in a free spot, for touch screens and keyboards.
          const n = circuitRef.current.parts.length;
          addPart(d.kind, 40 + (n % 6) * 24, 40 + (n % 6) * 24);
        }
      } else if (d.type === "move") {
        if (!d.moved) {
          const part = circuitRef.current.parts.find((p) => p.id === d.id);
          if (part?.kind === "input") {
            setCircuit((c) => ({
              ...c,
              parts: c.parts.map((p) =>
                p.id === d.id ? { ...p, on: !p.on } : p,
              ),
            }));
          }
        }
      } else {
        const target = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest("[data-in]");
        const spec = target?.getAttribute("data-in");
        if (spec) {
          const [to, port] = spec.split(":");
          setCircuit((c) => connect(c, d.from, to, Number(port), newId()));
        }
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const onPalettePointerDown = (kind: PartKind) => (e: PointerEvent) => {
    e.preventDefault();
    track({
      type: "palette",
      kind,
      clientX: e.clientX,
      clientY: e.clientY,
      moved: false,
    });
  };

  const onPartPointerDown = (part: Part) => (e: PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const p = toCircuit(e.clientX, e.clientY);
    setSelected({ type: "part", id: part.id });
    track({
      type: "move",
      id: part.id,
      offsetX: p.x - part.x,
      offsetY: p.y - part.y,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
    });
  };

  const onOutputPointerDown = (part: Part) => (e: PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const port = outputPort(part);
    if (port) track({ type: "wire", from: part.id, x: port.x, y: port.y });
  };

  const deleteSelected = () => {
    if (!selected) return;
    setCircuit((c) =>
      selected.type === "part"
        ? removePart(c, selected.id)
        : removeWire(c, selected.id),
    );
    setSelected(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      if (
        e.target instanceof HTMLElement &&
        /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
      )
        return;
      e.preventDefault();
      deleteSelected();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const clear = () => {
    if (circuit.parts.length === 0 || confirm(t.confirmClear)) {
      setCircuit({ parts: [], wires: [] });
      setSelected(null);
    }
  };

  const wirePath = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = Math.max(40, Math.abs(x2 - x1) / 2);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  };

  const partById = (id: string) => circuit.parts.find((p) => p.id === id);

  return (
    <div class="ls">
      <div class="ls-bar">
        <button
          type="button"
          class={`ls-run${running ? " ls-running" : ""}`}
          aria-pressed={running}
          onClick={() => setRunning(!running)}
        >
          {running ? t.stop : t.start}
        </button>
        <button
          type="button"
          class="ls-btn"
          disabled={!selected}
          onClick={deleteSelected}
        >
          {t.deleteSelected}
        </button>
        <button type="button" class="ls-btn" onClick={clear}>
          {t.clear}
        </button>
        {running && !sim.stable && <span class="ls-warn">{t.unstable}</span>}
      </div>

      <div class="ls-body">
        <div class="ls-palette" role="group" aria-label={t.palette}>
          <span class="ls-palette-title">{t.palette}</span>
          {PART_KINDS.map((kind) => (
            <button
              type="button"
              class="ls-chip"
              key={kind}
              onPointerDown={onPalettePointerDown(kind)}
            >
              {label(kind)}
            </button>
          ))}
        </div>

        <svg
          ref={svgRef}
          class="ls-canvas"
          viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
          onPointerDown={() => setSelected(null)}
        >
          {circuit.wires.map((w) => {
            const from = partById(w.from);
            const to = partById(w.to);
            const a = from && outputPort(from);
            const b = to && inputPorts(to)[w.toPort];
            if (!a || !b) return null;
            const on = live?.values.get(w.from) === true;
            const isSelected =
              selected?.type === "wire" && selected.id === w.id;
            const d = wirePath(a.x, a.y, b.x, b.y);
            return (
              <g key={w.id}>
                <path
                  d={d}
                  class={`ls-wire${on ? " ls-on" : ""}${isSelected ? " ls-selected" : ""}`}
                />
                <path
                  d={d}
                  class="ls-wire-hit"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelected({ type: "wire", id: w.id });
                  }}
                />
              </g>
            );
          })}

          {drag?.type === "wire" &&
            (() => {
              const from = partById(drag.from);
              const a = from && outputPort(from);
              return a ? (
                <path
                  d={wirePath(a.x, a.y, drag.x, drag.y)}
                  class="ls-wire ls-draft"
                />
              ) : null;
            })()}

          {circuit.parts.map((part) => {
            const h = partHeight(part.kind);
            const value = live?.values.get(part.id) === true;
            const isSelected =
              selected?.type === "part" && selected.id === part.id;
            const out = outputPort(part);
            const showsValue =
              part.kind === "input"
                ? part.on === true
                : part.kind === "output"
                  ? value
                  : false;
            return (
              <g key={part.id}>
                <g onPointerDown={onPartPointerDown(part)} class="ls-part">
                  <rect
                    x={part.x}
                    y={part.y}
                    width={NODE_WIDTH}
                    height={h}
                    rx={10}
                    class={`ls-node ls-${part.kind}${isSelected ? " ls-selected" : ""}${showsValue ? " ls-on" : ""}`}
                  />
                  <text
                    x={part.x + NODE_WIDTH / 2}
                    y={part.y + h / 2}
                    class="ls-label"
                  >
                    {part.kind === "input"
                      ? `${label("input")} ${part.on ? 1 : 0}`
                      : label(part.kind)}
                  </text>
                </g>
                {inputPorts(part).map((p, i) => (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={7}
                    class="ls-port"
                    data-in={`${part.id}:${i}`}
                  />
                ))}
                {out && hasOutput(part.kind) && (
                  <circle
                    cx={out.x}
                    cy={out.y}
                    r={7}
                    class={`ls-port ls-out${live?.values.get(part.id) === true ? " ls-on" : ""}`}
                    onPointerDown={onOutputPointerDown(part)}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <p class="ls-hint">{t.hint}</p>

      {drag?.type === "palette" && drag.moved && (
        <div
          class="ls-ghost"
          style={{ left: `${drag.clientX}px`, top: `${drag.clientY}px` }}
        >
          {label(drag.kind)}
        </div>
      )}
    </div>
  );
}
