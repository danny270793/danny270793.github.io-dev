/* Logic circuit model for the logic simulator tool. Pure functions: no DOM, no state.
   A circuit is a list of parts and the wires between them. Each part has one output
   (the input switch and the gates) or none (the light), and each input port takes at most
   one wire. */

export type PartKind =
  | "input"
  | "output"
  | "not"
  | "and"
  | "or"
  | "xor"
  | "nand"
  | "nor";

export const PART_KINDS: PartKind[] = [
  "input",
  "output",
  "not",
  "and",
  "or",
  "xor",
  "nand",
  "nor",
];

export interface Part {
  id: string;
  kind: PartKind;
  x: number;
  y: number;
  /** Switch position. Only used by `input` parts. */
  on?: boolean;
}

export interface Wire {
  id: string;
  /** Id of the part whose output feeds the wire. */
  from: string;
  /** Id of the part that receives the wire. */
  to: string;
  /** Which input of `to` (0 or 1). */
  toPort: number;
}

export interface Circuit {
  parts: Part[];
  wires: Wire[];
}

export const NODE_WIDTH = 120;
const ROW = 28;

/** How many inputs a part has. */
export function inputCount(kind: PartKind): number {
  if (kind === "input") return 0;
  if (kind === "output" || kind === "not") return 1;
  return 2;
}

/** Whether a part has an output port. The light has none. */
export function hasOutput(kind: PartKind): boolean {
  return kind !== "output";
}

export function partHeight(kind: PartKind): number {
  return Math.max(inputCount(kind), 1) * ROW + 16;
}

/** Port centres, in circuit coordinates. Inputs stack from the top, the output sits in the middle. */
export function inputPorts(part: Part): { x: number; y: number }[] {
  const n = inputCount(part.kind);
  return Array.from({ length: n }, (_, i) => ({
    x: part.x,
    y: part.y + 22 + i * ROW,
  }));
}

export function outputPort(part: Part): { x: number; y: number } | null {
  if (!hasOutput(part.kind)) return null;
  return { x: part.x + NODE_WIDTH, y: part.y + partHeight(part.kind) / 2 };
}

export function applyGate(kind: PartKind, ins: boolean[]): boolean {
  const [a = false, b = false] = ins;
  switch (kind) {
    case "not":
      return !a;
    case "and":
      return a && b;
    case "or":
      return a || b;
    case "xor":
      return a !== b;
    case "nand":
      return !(a && b);
    case "nor":
      return !(a || b);
    default:
      return a;
  }
}

export interface SimResult {
  /** Output value of every part. Unconnected inputs read as 0. */
  values: Map<string, boolean>;
  /** False when the values never settle, for example a ring of NOT gates. */
  stable: boolean;
}

/** Runs the circuit until no output changes. Gates are evaluated in rounds, so loops
 * (latches) settle the same way the real parts would, and a loop that never settles is reported. */
export function simulate(circuit: Circuit): SimResult {
  const values = new Map<string, boolean>();
  for (const p of circuit.parts)
    values.set(p.id, p.kind === "input" ? !!p.on : false);

  const sourceOf = new Map<string, string>();
  for (const w of circuit.wires) sourceOf.set(`${w.to}:${w.toPort}`, w.from);

  const rounds = circuit.parts.length + 2;
  for (let round = 0; round < rounds; round++) {
    let changed = false;
    for (const p of circuit.parts) {
      if (p.kind === "input") continue;
      const ins = Array.from({ length: inputCount(p.kind) }, (_, i) => {
        const src = sourceOf.get(`${p.id}:${i}`);
        return src !== undefined && values.get(src) === true;
      });
      const v = p.kind === "output" ? ins[0] : applyGate(p.kind, ins);
      if (values.get(p.id) !== v) {
        values.set(p.id, v);
        changed = true;
      }
    }
    if (!changed) return { values, stable: true };
  }
  return { values, stable: false };
}

/** Connects the output of `from` to input `toPort` of `to`. An input takes one wire,
 * so an existing wire into that port is replaced. Refuses self-loops and missing ports. */
export function connect(
  circuit: Circuit,
  from: string,
  to: string,
  toPort: number,
  wireId: string,
): Circuit {
  const source = circuit.parts.find((p) => p.id === from);
  const target = circuit.parts.find((p) => p.id === to);
  if (!source || !target || from === to) return circuit;
  if (
    !hasOutput(source.kind) ||
    toPort < 0 ||
    toPort >= inputCount(target.kind)
  )
    return circuit;
  const wires = circuit.wires.filter(
    (w) => !(w.to === to && w.toPort === toPort),
  );
  return { ...circuit, wires: [...wires, { id: wireId, from, to, toPort }] };
}

/** Removes a part and every wire that touches it. */
export function removePart(circuit: Circuit, id: string): Circuit {
  return {
    parts: circuit.parts.filter((p) => p.id !== id),
    wires: circuit.wires.filter((w) => w.from !== id && w.to !== id),
  };
}

export function removeWire(circuit: Circuit, id: string): Circuit {
  return { ...circuit, wires: circuit.wires.filter((w) => w.id !== id) };
}

/** Parses a saved circuit, dropping anything that does not look like one. */
export function parseCircuit(raw: string | null): Circuit {
  const empty: Circuit = { parts: [], wires: [] };
  if (!raw) return empty;
  try {
    const data = JSON.parse(raw) as Partial<Circuit>;
    const parts = (data.parts ?? []).filter(
      (p): p is Part =>
        typeof p.id === "string" &&
        PART_KINDS.includes(p.kind) &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y),
    );
    const ids = new Set(parts.map((p) => p.id));
    const wires = (data.wires ?? []).filter(
      (w): w is Wire =>
        typeof w.id === "string" &&
        ids.has(w.from) &&
        ids.has(w.to) &&
        (w.toPort === 0 || w.toPort === 1),
    );
    return { parts, wires };
  } catch {
    return empty;
  }
}

/** Removes several parts and every wire that touches any of them. */
export function removeParts(circuit: Circuit, ids: string[]): Circuit {
  const gone = new Set(ids);
  return {
    parts: circuit.parts.filter((p) => !gone.has(p.id)),
    wires: circuit.wires.filter((w) => !gone.has(w.from) && !gone.has(w.to)),
  };
}

/** What copy and cut keep: the parts, and the wires that run between them. */
export interface Clip {
  parts: Part[];
  wires: Wire[];
}

/** Copies `ids` with the wires that start and end inside the group. A wire to a part left
 * out is dropped, since its other end would hang in the air. */
export function copyParts(circuit: Circuit, ids: string[]): Clip {
  const chosen = new Set(ids);
  return {
    parts: circuit.parts.filter((p) => chosen.has(p.id)).map((p) => ({ ...p })),
    wires: circuit.wires
      .filter((w) => chosen.has(w.from) && chosen.has(w.to))
      .map((w) => ({ ...w })),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** The shift (dx, dy) closest to the one asked for that keeps every part inside the canvas,
 * so a group moves as one block instead of squashing against an edge. */
export function clampShift(
  parts: { kind: PartKind; x: number; y: number }[],
  dx: number,
  dy: number,
  bounds: { width: number; height: number },
): { dx: number; dy: number } {
  if (parts.length === 0) return { dx, dy };
  const minX = Math.min(...parts.map((p) => p.x));
  const minY = Math.min(...parts.map((p) => p.y));
  const maxX = Math.max(...parts.map((p) => p.x + NODE_WIDTH));
  const maxY = Math.max(...parts.map((p) => p.y + partHeight(p.kind)));
  return {
    dx: clamp(dx, -minX, bounds.width - maxX),
    dy: clamp(dy, -minY, bounds.height - maxY),
  };
}

/** Adds a copy of `clip`, moved by (dx, dy) and kept inside the canvas, with new ids and the
 * wires between the copies rebuilt. Returns the new circuit and the ids of the new parts. */
export function pasteParts(
  circuit: Circuit,
  clip: Clip,
  dx: number,
  dy: number,
  nextId: () => string,
  bounds: { width: number; height: number },
): { circuit: Circuit; ids: string[] } {
  if (clip.parts.length === 0) return { circuit, ids: [] };
  const shift = clampShift(clip.parts, dx, dy, bounds);
  const renamed = new Map<string, string>();
  const parts = clip.parts.map((p) => {
    const id = nextId();
    renamed.set(p.id, id);
    return {
      ...p,
      id,
      x: Math.round(p.x + shift.dx),
      y: Math.round(p.y + shift.dy),
    };
  });
  const wires = clip.wires
    .filter((w) => renamed.has(w.from) && renamed.has(w.to))
    .map((w) => ({
      ...w,
      id: nextId(),
      from: renamed.get(w.from)!,
      to: renamed.get(w.to)!,
    }));
  return {
    circuit: {
      parts: [...circuit.parts, ...parts],
      wires: [...circuit.wires, ...wires],
    },
    ids: parts.map((p) => p.id),
  };
}

/** Ids of the parts whose box touches the rectangle, for the selection box. */
export function partsInRect(
  circuit: Circuit,
  rect: { x1: number; y1: number; x2: number; y2: number },
): string[] {
  const left = Math.min(rect.x1, rect.x2);
  const right = Math.max(rect.x1, rect.x2);
  const top = Math.min(rect.y1, rect.y2);
  const bottom = Math.max(rect.y1, rect.y2);
  return circuit.parts
    .filter(
      (p) =>
        p.x < right &&
        p.x + NODE_WIDTH > left &&
        p.y < bottom &&
        p.y + partHeight(p.kind) > top,
    )
    .map((p) => p.id);
}
