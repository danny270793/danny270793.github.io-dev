/* Logic circuit model for the logic simulator tool. Pure functions: no DOM, no state.
   A circuit is a list of parts and the wires between them. Besides the gates, a circuit can
   hold instances of saved components: a component is a circuit whose input boxes (`pinIn`)
   and output boxes (`pinOut`) become the ports of one box. */

export type PartKind =
  | "input"
  | "output"
  | "not"
  | "and"
  | "or"
  | "xor"
  | "nand"
  | "nor"
  | "pinIn"
  | "pinOut"
  | "custom"
  /** A number from 0 to 15, set on the part, with its four bits as outputs. */
  | "number"
  /** Four inputs, highest bit first, shown as the number they make. */
  | "display"
  /** A number from 0 to 255, set on the part, with its eight bits as outputs, lowest first. */
  | "number8"
  /** Eight inputs, lowest bit first, shown as the number they make. */
  | "display8"
  /** A transistor with its resistors, power and ground as one fixed diagram: one input and two outputs,
   * the inverted one (from the collector) and the one that is not (from the emitter). */
  | "bjt"
  /** Always gives current. */
  | "power"
  /** A switch that flips by itself, `hz` times a second (0 = stopped); it can also be flipped by hand. */
  | "clock"
  /** A switch: current goes through when its control is on. Inputs: current, control. */
  | "transistor"
  /** The same switch turned around: current goes through when its control is off. */
  | "transistorInv"
  /** Two wires joined into one: there is current if either has it. */
  | "join"
  /** Only appears after flattening: what a pin becomes inside a placed component. */
  | "buffer";

/** What the palette offers. A placed component is `custom`, and `buffer` never shows. */
export const PART_KINDS: PartKind[] = [
  "input",
  "output",
  "pinIn",
  "pinOut",
  "not",
  "and",
  "or",
  "xor",
  "nand",
  "nor",
  "number",
  "display",
  "number8",
  "display8",
  "bjt",
  "power",
  "clock",
  "transistor",
  "transistorInv",
];

const SAVED_KINDS: PartKind[] = [...PART_KINDS, "custom"];

export interface Part {
  id: string;
  kind: PartKind;
  x: number;
  y: number;
  /** Switch position. Used by `input` and `pinIn` parts. */
  on?: boolean;
  /** Which saved component a `custom` part is an instance of. */
  component?: string;
  /** On an input or output box: the group of ports it belongs to. A group sits in the alphabetical order
   * under its own name, and its boxes stay together inside it. */
  group?: string;
  /** Drawn vertically: inputs on top, outputs at the bottom. Only gates and placed components turn. */
  rotated?: boolean;
  /** Auto-align leaves a locked part where it is and arranges the others around it. */
  locked?: boolean;
  /** How many times a second a `clock` flips; 0 leaves it stopped. */
  hz?: number;
  /** The number a `number` part shows, 0 to 15. */
  value?: number;
  /** How many bits an input or output block has, 1 to 16; 8 when not set. */
  bits?: number;
  /** On an input bits block: a name for each value, in order. When there are any, the block offers them as a
   * list to choose from instead of a number to type. */
  labels?: string[];
  /** Name given to a switch, light or input/output box. A placed component shows it on its port. */
  name?: string;
}

export interface Wire {
  id: string;
  /** Id of the part whose output feeds the wire. */
  from: string;
  /** Which output of `from`. Missing means the first, which keeps old saves working. */
  fromPort?: number;
  /** Id of the part that receives the wire. */
  to: string;
  /** Which input of `to`. */
  toPort: number;
}

export interface Circuit {
  parts: Part[];
  wires: Wire[];
}

/** A circuit saved under a name, to be placed as one box. */
/** The drawings a component can wear instead of the plain box. */
export type ComponentIcon = "not" | "and" | "or" | "xor" | "nand" | "nor";
export const COMPONENT_ICONS: ComponentIcon[] = [
  "not",
  "and",
  "or",
  "xor",
  "nand",
  "nor",
];

export interface Component {
  id: string;
  name: string;
  circuit: Circuit;
  /** A gate drawing for the placed component; missing leaves the box with its name. */
  icon?: ComponentIcon;
  /** Marked by the user as a basic building block (an AND, an OR...). */
  basic?: boolean;
}

export type Library = ReadonlyMap<string, Component>;

export function libraryOf(components: Component[]): Library {
  return new Map(components.map((c) => [c.id, c]));
}

export const NODE_WIDTH = 120;
/** Space above the ports of a placed component, where its name goes. */
export const PART_HEADER = 20;
/** A number part: a row for the up button, the number and the down button, above its bits. */
export const NUMBER_HEADER = 40;
export const NUMBER_WIDTH = 150;
export const NUMBER_BITS = 4;
export const NUMBER_MAX = 15;
/** The input and output blocks of a canvas: a byte by default, from 1 to 16 bits. */
export const BYTE_BITS = 8;
export const MAX_BITS = 16;

/** How many bits a block has: its own setting, or a byte. */
export function bitsOf(part: { kind: PartKind; bits?: number }): number {
  if (part.kind !== "number8" && part.kind !== "display8") return BYTE_BITS;
  const v = Number(part.bits ?? BYTE_BITS);
  return Number.isFinite(v)
    ? Math.min(MAX_BITS, Math.max(1, Math.round(v)))
    : BYTE_BITS;
}

/** The longest a name for a value can be. */
export const LABEL_MAX = 24;

/** The names given to the values of an input bits block, cleaned: one per value, no more than the bits hold.
 * Nothing when none of them has a name. */
export function optionLabels(part: {
  kind: PartKind;
  bits?: number;
  labels?: unknown;
}): string[] | null {
  if (part.kind !== "number8" || !Array.isArray(part.labels)) return null;
  const count = Math.min(2 ** bitsOf(part), 256);
  const cleaned = part.labels
    .slice(0, count)
    .map((l) => (typeof l === "string" ? l.trim().slice(0, LABEL_MAX) : ""));
  return cleaned.some((l) => l !== "") ? cleaned : null;
}

/** The biggest number a number part can show: 15 for the 4 bits one, all ones for an 8 bits one or more. */
export function numberLimit(part: { kind: PartKind; bits?: number }): number {
  if (part.kind === "number8") return 2 ** bitsOf(part) - 1;
  return NUMBER_MAX;
}

/** The number a number part shows, kept whole and between 0 and its limit even when the save was edited by hand. */
export function partNumber(part: {
  kind: PartKind;
  value?: number;
  bits?: number;
}): number {
  const v = Number(part.value);
  return Number.isFinite(v)
    ? Math.min(numberLimit(part), Math.max(0, Math.round(v)))
    : 0;
}

/** The number a part shows, kept to 0 to 15 whole even when the save was edited by hand. */
export function numberValue(part: { value?: number }): number {
  const v = Number(part.value);
  return Number.isFinite(v)
    ? Math.min(NUMBER_MAX, Math.max(0, Math.round(v)))
    : 0;
}
const ROW = 28;
/** Rough width of one character of the port names, at the font size the simulator uses. */
const CHAR = 7;
const MAX_DEPTH = 24;

type Located = { x: number; y: number };
type Typed = { kind: PartKind; component?: string; rotated?: boolean };

const byPosition = (a: Located, b: Located) => a.y - b.y || a.x - b.x;

const text = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

/** Names in alphabetical order, numbers as numbers: A0, A1, A2, A10. A box in a group is placed by the name
 * of its group, and the boxes of one group stay together, ordered by their own names. Boxes with a name come
 * first, in that order; the ones without a name follow, top to bottom. */
// One collator for every comparison: building it per call made sorting the pins the slowest part of a run.
const COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const alphabetical = (a: Part, b: Part): number => {
  const named = (p: Part) => text(p.group) || text(p.name);
  const own = (p: Part) => text(p.name);
  const by = (x: string, y: string) => COLLATOR.compare(x, y);
  const ak = named(a);
  const bk = named(b);
  if (ak && bk) {
    const first = by(ak, bk);
    if (first) return first;
    // The same place: a group comes before a lone box with its name, and its boxes by their own names.
    const ag = text(a.group) !== "";
    const bg = text(b.group) !== "";
    if (ag !== bg) return ag ? -1 : 1;
    if (own(a) && own(b)) return by(own(a), own(b)) || byPosition(a, b);
    if (own(a)) return -1;
    if (own(b)) return 1;
    return byPosition(a, b);
  }
  if (ak) return -1;
  if (bk) return 1;
  return byPosition(a, b);
};

/** The input boxes of a circuit in alphabetical order: they become the component's inputs, in that order. */
// The sorted pins are kept per parts list: the simulator asks for them on every round, and the parts list
// is replaced (never edited in place) whenever the circuit changes.
const pinsInCache = new WeakMap<Part[], Part[]>();
const pinsOutCache = new WeakMap<Part[], Part[]>();

export function pinsIn(circuit: Circuit): Part[] {
  let pins = pinsInCache.get(circuit.parts);
  if (!pins) {
    pins = circuit.parts.filter((p) => p.kind === "pinIn").sort(alphabetical);
    pinsInCache.set(circuit.parts, pins);
  }
  return pins;
}

/** The output boxes of a circuit in alphabetical order: they become the component's outputs, in that order. */
export function pinsOut(circuit: Circuit): Part[] {
  let pins = pinsOutCache.get(circuit.parts);
  if (!pins) {
    pins = circuit.parts.filter((p) => p.kind === "pinOut").sort(alphabetical);
    pinsOutCache.set(circuit.parts, pins);
  }
  return pins;
}

/** The boxes as they used to be ordered, top to bottom. Only for bringing old saves to the new order. */
function pinsByPosition(circuit: Circuit, kind: "pinIn" | "pinOut"): Part[] {
  return circuit.parts.filter((p) => p.kind === kind).sort(byPosition);
}

/** For each place a pin held in `before`, the place it holds in `after` (found by id), or -1 when it is gone. */
function placesOf(before: Part[], after: Part[]): number[] {
  return before.map((p) => after.findIndex((q) => q.id === p.id));
}

/** Where each port of a placed component moves, so wires keep joining the same box. */
export interface PortRemap {
  ins: number[];
  outs: number[];
}

/** The port moves of a component between its old and new circuit, by the boxes' ids. */
export function portRemap(before: Circuit, after: Circuit): PortRemap {
  return {
    ins: placesOf(pinsIn(before), pinsIn(after)),
    outs: placesOf(pinsOut(before), pinsOut(after)),
  };
}

/** The moves that bring a component saved with its boxes ordered by position to the alphabetical order. */
function legacyRemap(circuit: Circuit): PortRemap {
  return {
    ins: placesOf(pinsByPosition(circuit, "pinIn"), pinsIn(circuit)),
    outs: placesOf(pinsByPosition(circuit, "pinOut"), pinsOut(circuit)),
  };
}

/** Moves the ends of the wires that go to or from placed components, following `remaps` by component id.
 * A wire whose box is gone is dropped. */
export function remapPorts(
  circuit: Circuit,
  remaps: Map<string, PortRemap>,
): Circuit {
  if (remaps.size === 0) return circuit;
  const byId = new Map(circuit.parts.map((p) => [p.id, p]));
  const wires: Wire[] = [];
  for (const w of circuit.wires) {
    let { fromPort, toPort } = w;
    const source = byId.get(w.from);
    const target = byId.get(w.to);
    const outMap =
      source?.kind === "custom" && source.component
        ? remaps.get(source.component)
        : undefined;
    const inMap =
      target?.kind === "custom" && target.component
        ? remaps.get(target.component)
        : undefined;
    if (outMap) {
      const moved = outMap.outs[fromPort ?? 0];
      if (moved === undefined || moved < 0) continue;
      fromPort = moved;
    }
    if (inMap) {
      const moved = inMap.ins[toPort];
      if (moved === undefined || moved < 0) continue;
      toPort = moved;
    }
    wires.push({ ...w, fromPort, toPort });
  }
  return { ...circuit, wires };
}

/** The port moves of every component in the list, from the old top-to-bottom order to the alphabetical one. */
export function legacyRemaps(components: Component[]): Map<string, PortRemap> {
  return new Map(components.map((c) => [c.id, legacyRemap(c.circuit)]));
}

/** Puts the input boxes in alphabetical order from top to bottom, and the output boxes too. It works column
 * by column: the boxes of one column take that column's places, so a group the aligning put elsewhere
 * (a bus in its own column) does not move to another part of the canvas. Nothing else moves. */
export function sortPins(circuit: Circuit): Circuit {
  const placed = new Map<string, { x: number; y: number }>();
  for (const kind of ["pinIn", "pinOut"] as const) {
    const columns = new Map<number, Part[]>();
    for (const p of circuit.parts)
      if (p.kind === kind) columns.set(p.x, [...(columns.get(p.x) ?? []), p]);
    for (const pins of columns.values()) {
      const slots = pins.map((p) => ({ x: p.x, y: p.y })).sort(byPosition);
      [...pins]
        .sort(alphabetical)
        .forEach((p, i) => placed.set(p.id, slots[i]));
    }
  }
  return {
    ...circuit,
    parts: circuit.parts.map((p) => {
      const slot = placed.get(p.id);
      return slot ? { ...p, x: slot.x, y: slot.y } : p;
    }),
  };
}

/** How many inputs a part has. A placed component has one per input box of its circuit. */
export function inputCount(part: Typed, lib: Library): number {
  switch (part.kind) {
    case "input":
    case "pinIn":
    case "number":
    case "number8":
    case "power":
    case "clock":
      return 0;
    case "output":
    case "pinOut":
    case "not":
    case "buffer":
      return 1;
    case "display":
      return NUMBER_BITS;
    case "display8":
      return bitsOf(part);
    case "bjt":
      return 2;
    case "custom": {
      const def = part.component ? lib.get(part.component) : undefined;
      return def ? pinsIn(def.circuit).length : 0;
    }
    default:
      return 2;
  }
}

/** How many outputs a part has. The light and the output box have none. */
export function outputCount(part: Typed, lib: Library): number {
  switch (part.kind) {
    case "output":
    case "pinOut":
    case "display":
    case "display8":
      return 0;
    case "number":
      return NUMBER_BITS;
    case "number8":
      return bitsOf(part);
    case "bjt":
      return 2;
    case "custom": {
      const def = part.component ? lib.get(part.component) : undefined;
      return def ? pinsOut(def.circuit).length : 0;
    }
    default:
      return 1;
  }
}

export function hasOutput(part: Typed, lib: Library): boolean {
  return outputCount(part, lib) > 0;
}

/** A run of ports that belong together on a placed part: the ports `start` to `start + count - 1`. */
export interface PortGroup {
  dir: "in" | "out";
  /** The name of the group; empty for the one a number or a display has by itself. */
  name: string;
  start: number;
  count: number;
}

/** The groups of ports of a part. A placed component has the groups its input and output boxes were put
 * in; a number gives all its bits as one group, and a display takes them as one. */
export function portGroups(part: Typed, lib: Library): PortGroup[] {
  if (part.kind === "number")
    return [{ dir: "out", name: "", start: 0, count: NUMBER_BITS }];
  if (part.kind === "number8")
    return [{ dir: "out", name: "", start: 0, count: bitsOf(part) }];
  if (part.kind === "display")
    return [{ dir: "in", name: "", start: 0, count: NUMBER_BITS }];
  if (part.kind === "display8")
    return [{ dir: "in", name: "", start: 0, count: bitsOf(part) }];
  if (part.kind !== "custom" || !part.component) return [];
  const def = lib.get(part.component);
  if (!def) return [];
  const runs = (pins: Part[], dir: "in" | "out"): PortGroup[] => {
    const found: PortGroup[] = [];
    pins.forEach((pin, i) => {
      const name = text(pin.group);
      if (!name) return;
      const last = found[found.length - 1];
      if (last && last.name === name && last.start + last.count === i)
        last.count++;
      else found.push({ dir, name, start: i, count: 1 });
    });
    return found;
  };
  return [
    ...runs(pinsIn(def.circuit), "in"),
    ...runs(pinsOut(def.circuit), "out"),
  ];
}

/** Joins a group of outputs to a group of inputs of the same size, one wire per port, in order: the
 * first with the first, the second with the second... Whatever the ports are called. */
export function connectGroups(
  circuit: Circuit,
  lib: Library,
  from: string,
  fromStart: number,
  to: string,
  toStart: number,
  count: number,
  nextId: () => string,
): Circuit {
  let result = circuit;
  for (let i = 0; i < count; i++)
    result = connect(
      result,
      lib,
      from,
      fromStart + i,
      to,
      toStart + i,
      nextId(),
    );
  return result;
}

/** A bus on a canvas: the input (or output) boxes that share a group name, in the order they go in. */
export interface Bus {
  kind: "input" | "output";
  name: string;
  members: Part[];
}

const busOrder = (a: Part, b: Part): number =>
  text(a.name).localeCompare(text(b.name), undefined, {
    numeric: true,
    sensitivity: "base",
  }) || byPosition(a, b);

/** Whether a box sends (an input) or receives (an output); the input and output boxes of the palette count
 * as the same as the switch and the light. */
const busSide = (kind: PartKind): "input" | "output" | null =>
  kind === "input" || kind === "pinIn"
    ? "input"
    : kind === "output" || kind === "pinOut"
      ? "output"
      : null;

/** The buses of a circuit: the input and output boxes on it that have a group, one bus per group. Both the
 * switches of a canvas and the boxes of a component's tab are sources and sinks of the circuit being edited,
 * so both kinds count. */
export function canvasBuses(circuit: Circuit): Bus[] {
  const found = new Map<string, Bus>();
  for (const p of circuit.parts) {
    const side = busSide(p.kind);
    if (!side) continue;
    const name = text(p.group);
    if (!name) continue;
    const key = `${side}:${name}`;
    const bus = found.get(key) ?? { kind: side, name, members: [] };
    bus.members.push(p);
    found.set(key, bus);
  }
  for (const bus of found.values()) bus.members.sort(busOrder);
  return [...found.values()];
}

/** Joins a list of outputs to a list of inputs of the same length, one wire each, in order. Does nothing
 * when the lengths differ. */
export function connectBus(
  circuit: Circuit,
  lib: Library,
  from: { id: string; port: number }[],
  to: { id: string; port: number }[],
  nextId: () => string,
): Circuit {
  if (from.length !== to.length || from.length === 0) return circuit;
  let result = circuit;
  from.forEach((a, i) => {
    result = connect(result, lib, a.id, a.port, to[i].id, to[i].port, nextId());
  });
  return result;
}

/** The gate drawing a placed component wears, or nothing for the plain box. */
export function iconOf(part: Typed, lib: Library): ComponentIcon | undefined {
  if (part.kind !== "custom" || !part.component) return undefined;
  return lib.get(part.component)?.icon;
}

/** The kinds that can run top to bottom as well as left to right. */
export function canRotate(kind: PartKind): boolean {
  return (
    kind === "custom" ||
    kind === "not" ||
    kind === "and" ||
    kind === "or" ||
    kind === "xor" ||
    kind === "nand" ||
    kind === "nor"
  );
}

/** Whether the part is drawn vertically. */
export function isTurned(part: Typed): boolean {
  return part.rotated === true && canRotate(part.kind);
}

function headerOf(part: Typed, lib: Library): number {
  // Turned on its side there is no room for a title bar: the name goes inside.
  if (part.kind === "custom")
    return iconOf(part, lib) || isTurned(part) ? 0 : PART_HEADER;
  if (part.kind === "number" || part.kind === "number8") return NUMBER_HEADER;
  return 0;
}

/** The row a port is drawn on. The bits of a 4 bits number and display are drawn with the lowest
 * (A0) on top and the highest (A3) at the bottom, like the inputs of an adder, although their
 * numbers still count from the highest bit: that way saved circuits keep their meaning. */
function rowOf(part: Typed, index: number, count: number): number {
  return part.kind === "number" || part.kind === "display"
    ? count - 1 - index
    : index;
}

/** Name of pin `index` as the simulator shows it: its own name, or its number. */
export function pinText(pin: Part | undefined, index: number): string {
  return pin?.name?.trim() || `#${index + 1}`;
}

/** The drawing of a transistor is fixed, and bigger than a gate. */
const BJT_WIDTH = 180;
const BJT_HEIGHT = 120;
/** Rows (from the top of the part) where a transistor's base and supply pins, and its two outputs, sit. */
const BJT_INPUT_Y = [60, 8];
const BJT_OUTPUT_Y = [34, 86];

/** Height of the part before it is turned: the rows of its ports. */
function frameHeight(part: Typed, lib: Library): number {
  if (part.kind === "bjt") return BJT_HEIGHT;
  return (
    Math.max(inputCount(part, lib), outputCount(part, lib), 1) * ROW +
    16 +
    headerOf(part, lib)
  );
}

/** Width of a part before it is turned. A placed component is as wide as its longest input and output
 * names need. */
function frameWidth(part: Typed, lib: Library): number {
  if (part.kind === "number" || part.kind === "number8") return NUMBER_WIDTH;
  if (part.kind === "bjt") return BJT_WIDTH;
  if (part.kind !== "custom") return NODE_WIDTH;
  const def = part.component ? lib.get(part.component) : undefined;
  if (!def) return NODE_WIDTH;
  const longest = (pins: Part[]) =>
    Math.max(0, ...pins.map((p, i) => pinText(p, i).length));
  const left = longest(pinsIn(def.circuit));
  const right = longest(pinsOut(def.circuit));
  // A drawing needs room between the names of the two sides.
  const room = def.icon ? 64 : 0;
  return Math.max(
    NODE_WIDTH,
    Math.ceil(left * CHAR + right * CHAR + 48 + room),
  );
}

/** The size a part is drawn at before it is turned: what a symbol or a box is laid out in. */
export function frameSize(
  part: Typed,
  lib: Library,
): { width: number; height: number } {
  return { width: frameWidth(part, lib), height: frameHeight(part, lib) };
}

export function partHeight(part: Typed, lib: Library): number {
  return isTurned(part) ? frameWidth(part, lib) : frameHeight(part, lib);
}

export function partWidth(part: Typed, lib: Library): number {
  return isTurned(part) ? frameHeight(part, lib) : frameWidth(part, lib);
}

type Point = { x: number; y: number };

/** Turning swaps the two axes around the corner of the part: the left edge becomes the top edge. */
function turn(part: Part, points: Point[]): Point[] {
  if (!isTurned(part)) return points;
  return points.map((q) => ({
    x: part.x + (q.y - part.y),
    y: part.y + (q.x - part.x),
  }));
}

/** Port centres before the part is turned, in circuit coordinates: what its symbol is drawn against. */
export function flatInputPorts(part: Part, lib: Library): Point[] {
  if (part.kind === "bjt")
    return BJT_INPUT_Y.map((dy) => ({ x: part.x, y: part.y + dy }));
  const top = part.y + headerOf(part, lib) + 22;
  const n = inputCount(part, lib);
  return Array.from({ length: n }, (_, i) => ({
    x: part.x,
    y: top + rowOf(part, i, n) * ROW,
  }));
}

export function flatOutputPorts(part: Part, lib: Library): Point[] {
  const n = outputCount(part, lib);
  const x = part.x + frameWidth(part, lib);
  if (part.kind === "bjt")
    return BJT_OUTPUT_Y.map((dy) => ({ x, y: part.y + dy }));
  if (n === 1) return [{ x, y: part.y + frameHeight(part, lib) / 2 }];
  const top = part.y + headerOf(part, lib) + 22;
  return Array.from({ length: n }, (_, i) => ({
    x,
    y: top + rowOf(part, i, n) * ROW,
  }));
}

/** Port centres, in circuit coordinates. Inputs stack from the top (or the left, when turned); a lone
 * output sits in the middle. */
export function inputPorts(part: Part, lib: Library): Point[] {
  return turn(part, flatInputPorts(part, lib));
}

export function outputPorts(part: Part, lib: Library): Point[] {
  return turn(part, flatOutputPorts(part, lib));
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
    // A transistor passes its power when its control is on, and gives ground when it is off.
    case "transistor":
      return b ? a : false;
    // The inverting one passes its power when its control is off.
    case "transistorInv":
      return b ? false : a;
    case "join":
      return a || b;
    default:
      return a;
  }
}

/** The key under which `simulate` reports the value on output `port` of `part`. */
export function outputKey(
  part: Part,
  port: number,
  lib: Library,
): string | null {
  if (part.kind === "number")
    return port >= 0 && port < NUMBER_BITS ? `${part.id}:${port}` : null;
  if (part.kind === "number8")
    return port >= 0 && port < bitsOf(part) ? `${part.id}:${port}` : null;
  if (part.kind === "bjt")
    return port === 0 || port === 1 ? `${part.id}:${port}` : null;
  if (part.kind !== "custom")
    return port === 0 && hasOutput(part, lib) ? part.id : null;
  const def = part.component ? lib.get(part.component) : undefined;
  const pin = def ? pinsOut(def.circuit)[port] : undefined;
  return pin ? `${part.id}/${pin.id}` : null;
}

/** Replaces every placed component by its parts and wires, so the plain gate loop can run it.
 * Inside a component its boxes become buffers; at the top level they stay switches and lights. */
export function flatten(
  circuit: Circuit,
  lib: Library,
  prefix = "",
  inside = false,
  depth = 0,
): Circuit {
  const parts: Part[] = [];
  const wires: Wire[] = [];
  const own = new Map(circuit.parts.map((p) => [p.id, p]));

  for (const p of circuit.parts) {
    if (p.kind === "custom") {
      const def = p.component ? lib.get(p.component) : undefined;
      if (!def || depth >= MAX_DEPTH) continue;
      const inner = flatten(
        def.circuit,
        lib,
        `${prefix}${p.id}/`,
        true,
        depth + 1,
      );
      parts.push(...inner.parts);
      wires.push(...inner.wires);
    } else {
      const kind: PartKind = inside
        ? p.kind === "pinIn" || p.kind === "pinOut"
          ? "buffer"
          : p.kind
        : p.kind === "pinIn"
          ? "input"
          : p.kind === "pinOut"
            ? "output"
            : p.kind;
      parts.push({ ...p, id: `${prefix}${p.id}`, kind });
    }
  }

  for (const w of circuit.wires) {
    const source = own.get(w.from);
    const target = own.get(w.to);
    if (!source || !target) continue;
    let from: string | null;
    if (source.kind === "custom") {
      from = outputKeyIn(source, w.fromPort ?? 0, lib, prefix);
    } else if (source.kind === "number") {
      const bit = w.fromPort ?? 0;
      from = bit < NUMBER_BITS ? `${prefix}${source.id}:${bit}` : null;
    } else if (source.kind === "number8") {
      const bit = w.fromPort ?? 0;
      from = bit < bitsOf(source) ? `${prefix}${source.id}:${bit}` : null;
    } else if (source.kind === "bjt") {
      const out = w.fromPort ?? 0;
      from = out < 2 ? `${prefix}${source.id}:${out}` : null;
    } else {
      from =
        (w.fromPort ?? 0) === 0 && hasOutput(source, lib)
          ? `${prefix}${source.id}`
          : null;
    }
    let to: string | null;
    let toPort = w.toPort;
    if (target.kind === "custom") {
      const def = target.component ? lib.get(target.component) : undefined;
      const pin = def ? pinsIn(def.circuit)[w.toPort] : undefined;
      to = pin ? `${prefix}${target.id}/${pin.id}` : null;
      toPort = 0;
    } else {
      to = w.toPort < inputCount(target, lib) ? `${prefix}${target.id}` : null;
    }
    if (from && to) wires.push({ id: `${prefix}${w.id}`, from, to, toPort });
  }
  return { parts, wires };
}

/** Flattened id of output `port` of a placed component, with `prefix` for where it sits. */
function outputKeyIn(
  part: Part,
  port: number,
  lib: Library,
  prefix: string,
): string | null {
  const def = part.component ? lib.get(part.component) : undefined;
  const pin = def ? pinsOut(def.circuit)[port] : undefined;
  return pin ? `${prefix}${part.id}/${pin.id}` : null;
}

export interface SimResult {
  /** Value of every flattened part's output, by id. Unconnected inputs read as 0. */
  values: Map<string, boolean>;
  /** The number each display part reads from its four inputs, by id. */
  numbers: Map<string, number>;
  /** False when the values never settle, for example a ring of NOT gates. */
  stable: boolean;
}

/** Runs the circuit until no output changes. Gates are evaluated in rounds, so loops
 * (latches) settle the same way the real parts would, and a loop that never settles is reported. */
export function simulate(
  circuit: Circuit,
  lib: Library = new Map(),
  previous?: Map<string, boolean>,
): SimResult {
  const flat = flatten(circuit, lib);
  const values = new Map<string, boolean>();
  for (const p of flat.parts)
    values.set(
      p.id,
      p.kind === "input" || p.kind === "clock" ? !!p.on : p.kind === "power",
    );
  // Memory: what the gates held in the last run is where this run starts, so a loop (a latch) keeps its state.
  if (previous) {
    const fixed = new Set(["input", "clock", "power", "number", "number8"]);
    const kinds = new Map(flat.parts.map((p) => [p.id, p.kind]));
    for (const [key, v] of previous) {
      const at = key.indexOf(":");
      const kind = kinds.get(at < 0 ? key : key.slice(0, at));
      if (kind && !fixed.has(kind)) values.set(key, v);
    }
  }
  // A number part gives its four bits, the highest first, as four fixed outputs.
  for (const p of flat.parts) {
    if (p.kind !== "number") continue;
    const n = numberValue(p);
    for (let bit = 0; bit < NUMBER_BITS; bit++)
      values.set(`${p.id}:${bit}`, ((n >> (NUMBER_BITS - 1 - bit)) & 1) === 1);
  }

  // An 8 bits number gives its eight bits, the lowest first, as eight fixed outputs.
  for (const p of flat.parts) {
    if (p.kind !== "number8") continue;
    const n = partNumber(p);
    for (let bit = 0; bit < bitsOf(p); bit++)
      values.set(`${p.id}:${bit}`, ((n >> bit) & 1) === 1);
  }

  // Every wire that reaches an input: the input is 1 when any of them carries 1.
  const sourcesOf = new Map<string, string[]>();
  for (const w of flat.wires) {
    const key = `${w.to}:${w.toPort}`;
    sourcesOf.set(key, [...(sourcesOf.get(key) ?? []), w.from]);
  }
  const anyHigh = (key: string) =>
    (sourcesOf.get(key) ?? []).some((src) => values.get(src) === true);

  // What each display shows: its four inputs read as a binary number, highest bit first.
  const readDisplays = () => {
    const numbers = new Map<string, number>();
    for (const p of flat.parts) {
      if (p.kind === "display8") {
        // Eight inputs, the lowest bit first.
        let byte = 0;
        for (let bit = 0; bit < bitsOf(p); bit++)
          if (anyHigh(`${p.id}:${bit}`)) byte += 2 ** bit;
        numbers.set(p.id, byte);
        continue;
      }
      if (p.kind !== "display") continue;
      let n = 0;
      for (let bit = 0; bit < NUMBER_BITS; bit++) {
        n = n * 2 + (anyHigh(`${p.id}:${bit}`) ? 1 : 0);
      }
      numbers.set(p.id, n);
    }
    return numbers;
  };

  const rounds = flat.parts.length + 2;
  for (let round = 0; round < rounds; round++) {
    let changed = false;
    for (const p of flat.parts) {
      if (p.kind === "bjt") {
        // Input 0 is the base, input 1 is the supply (VDD). With nothing wired to the supply, the transistor
        // uses its own. Output 0 is the inverted one (the collector); output 1 is the plain one (the emitter).
        const high = anyHigh(`${p.id}:0`);
        const supply = sourcesOf.has(`${p.id}:1`) ? anyHigh(`${p.id}:1`) : true;
        for (const [out, v] of [
          [0, supply && !high],
          [1, supply && high],
        ] as const) {
          if (values.get(`${p.id}:${out}`) !== v) {
            values.set(`${p.id}:${out}`, v);
            changed = true;
          }
        }
        continue;
      }
      if (
        p.kind === "input" ||
        p.kind === "clock" ||
        p.kind === "number" ||
        p.kind === "display" ||
        p.kind === "number8" ||
        p.kind === "display8" ||
        p.kind === "power"
      )
        continue;
      const ins = Array.from({ length: inputCount(p, lib) }, (_, i) => {
        const key = `${p.id}:${i}`;
        // A transistor with nothing on its power pin has its own VDD: it is 1.
        if (!sourcesOf.has(key) && i === 0 && TRANSISTORS.has(p.kind))
          return true;
        return anyHigh(key);
      });
      const v =
        p.kind === "output" || p.kind === "buffer"
          ? ins[0] === true
          : applyGate(p.kind, ins);
      if (values.get(p.id) !== v) {
        values.set(p.id, v);
        changed = true;
      }
    }
    if (!changed) return { values, numbers: readDisplays(), stable: true };
  }
  return { values, numbers: readDisplays(), stable: false };
}

/** Connects output `fromPort` of `from` to input `toPort` of `to`. Refuses missing ports; a part may feed its own input (a loop is how memory works). */
export function connect(
  circuit: Circuit,
  lib: Library,
  from: string,
  fromPort: number,
  to: string,
  toPort: number,
  wireId: string,
): Circuit {
  const source = circuit.parts.find((p) => p.id === from);
  const target = circuit.parts.find((p) => p.id === to);
  if (!source || !target) return circuit;
  if (fromPort < 0 || fromPort >= outputCount(source, lib)) return circuit;
  if (toPort < 0 || toPort >= inputCount(target, lib)) return circuit;
  // An input takes any number of wires; its value is the OR of them. The same wire is not added twice.
  const same = circuit.wires.some(
    (w) =>
      w.from === from &&
      (w.fromPort ?? 0) === fromPort &&
      w.to === to &&
      w.toPort === toPort,
  );
  if (same) return circuit;
  return {
    ...circuit,
    wires: [...circuit.wires, { id: wireId, from, fromPort, to, toPort }],
  };
}

/** Drops wires that no longer fit: a part is gone, or a placed component lost a port. */
export function pruneWires(circuit: Circuit, lib: Library): Circuit {
  const byId = new Map(circuit.parts.map((p) => [p.id, p]));
  const wires = circuit.wires.filter((w) => {
    const source = byId.get(w.from);
    const target = byId.get(w.to);
    return (
      !!source &&
      !!target &&
      (w.fromPort ?? 0) < outputCount(source, lib) &&
      w.toPort < inputCount(target, lib)
    );
  });
  return wires.length === circuit.wires.length
    ? circuit
    : { ...circuit, wires };
}

/** What would lose parts if a component were deleted: the components that place it, directly or through
 * other components, and the circuits (canvases) that place it or any of those. */
export function usersOf(
  id: string,
  components: Component[],
  canvases: Component[],
): { components: Component[]; canvases: Component[] } {
  const places = (c: Component, ids: Set<string>) =>
    c.circuit.parts.some(
      (p) => p.kind === "custom" && !!p.component && ids.has(p.component),
    );
  const ids = new Set([id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const c of components)
      if (!ids.has(c.id) && places(c, ids)) {
        ids.add(c.id);
        grew = true;
      }
  }
  return {
    components: components.filter((c) => c.id !== id && ids.has(c.id)),
    canvases: canvases.filter((c) => places(c, ids)),
  };
}

/** Removes a part and every wire that touches it. */
export function removePart(circuit: Circuit, id: string): Circuit {
  return removeParts(circuit, [id]);
}

export function removeWire(circuit: Circuit, id: string): Circuit {
  return { ...circuit, wires: circuit.wires.filter((w) => w.id !== id) };
}

/** Removes several parts and every wire that touches any of them. */
export function removeParts(circuit: Circuit, ids: string[]): Circuit {
  const gone = new Set(ids);
  return {
    parts: circuit.parts.filter((p) => !gone.has(p.id)),
    wires: circuit.wires.filter((w) => !gone.has(w.from) && !gone.has(w.to)),
  };
}

/** True when `circuit` places component `id`, directly or inside another component it places.
 * A component may not contain itself, or it would never finish expanding. */
export function usesComponent(
  circuit: Circuit,
  lib: Library,
  id: string,
  depth = 0,
): boolean {
  if (depth > MAX_DEPTH) return true;
  return circuit.parts.some((p) => {
    if (p.kind !== "custom" || !p.component) return false;
    if (p.component === id) return true;
    const def = lib.get(p.component);
    return def ? usesComponent(def.circuit, lib, id, depth + 1) : false;
  });
}

/** Takes every placed copy of component `id` out of a circuit, with its wires. */
export function removeComponentInstances(
  circuit: Circuit,
  id: string,
): Circuit {
  return removeParts(
    circuit,
    circuit.parts
      .filter((p) => p.kind === "custom" && p.component === id)
      .map((p) => p.id),
  );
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
  parts: (Typed & Located)[],
  lib: Library,
  dx: number,
  dy: number,
  bounds: { width: number; height: number; left?: number; top?: number },
): { dx: number; dy: number } {
  if (parts.length === 0) return { dx, dy };
  const minX = Math.min(...parts.map((p) => p.x));
  const minY = Math.min(...parts.map((p) => p.y));
  const maxX = Math.max(...parts.map((p) => p.x + partWidth(p, lib)));
  const maxY = Math.max(...parts.map((p) => p.y + partHeight(p, lib)));
  return {
    dx: clamp(dx, (bounds.left ?? 0) - minX, bounds.width - maxX),
    dy: clamp(dy, (bounds.top ?? 0) - minY, bounds.height - maxY),
  };
}

/** Adds a copy of `clip`, moved by (dx, dy) and kept inside the canvas, with new ids and the
 * wires between the copies rebuilt. Returns the new circuit and the ids of the new parts. */
export function pasteParts(
  circuit: Circuit,
  lib: Library,
  clip: Clip,
  dx: number,
  dy: number,
  nextId: () => string,
  bounds: { width: number; height: number },
): { circuit: Circuit; ids: string[] } {
  if (clip.parts.length === 0) return { circuit, ids: [] };
  const shift = clampShift(clip.parts, lib, dx, dy, bounds);
  const renamed = new Map<string, string>();
  // A pasted input or output box must not repeat a name already on the canvas.
  const taken = {
    pinIn: new Set(
      circuit.parts
        .filter((p) => p.kind === "pinIn")
        .map((p) => nameKey(p.name)),
    ),
    pinOut: new Set(
      circuit.parts
        .filter((p) => p.kind === "pinOut")
        .map((p) => nameKey(p.name)),
    ),
  };
  const parts = clip.parts.map((original) => {
    const p = { ...original };
    if ((p.kind === "pinIn" || p.kind === "pinOut") && nameKey(p.name)) {
      p.name = uniqueName(p.name!.trim(), taken[p.kind]);
      taken[p.kind].add(nameKey(p.name));
    }
    const id = nextId();
    renamed.set(original.id, id);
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
  lib: Library,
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
        p.x + partWidth(p, lib) > left &&
        p.y < bottom &&
        p.y + partHeight(p, lib) > top,
    )
    .map((p) => p.id);
}

/** Space kept between neighbours when tidying: between columns, between parts in a column, and between
 * groups of connected parts. */
const LAYOUT_GAP_X = 110;
const LAYOUT_GAP_Y = 48;
const LAYOUT_GAP_GROUP = 110;
const LAYOUT_GAP_BUS = 24;
/** Extra room between two columns for every wire that runs through the gap, so each one gets its own
 * vertical lane and they can be told apart. */
const LAYOUT_LANE = 14;

/** One group of connected parts laid out from its own top left corner. */
interface Block {
  /** Position of each part inside the block. */
  at: Map<string, { x: number; y: number }>;
  width: number;
  height: number;
}

/** Lays out parts that are connected to each other: they go in columns by how far they are from the
 * inputs, so signals flow left to right, and each column is ordered to keep wires short. Columns are as
 * far apart as the parts need, so nothing overlaps. */
function layoutBlock(
  parts: Part[],
  wires: Wire[],
  lib: Library,
  maxWidth = Infinity,
): Block {
  // Column of a part: the longest chain of wires leading to it. The cap keeps loops finite.
  const depth = new Map(parts.map((p) => [p.id, 0]));
  for (let pass = 0; pass < parts.length; pass++) {
    let changed = false;
    for (const w of wires) {
      const next = (depth.get(w.from) ?? 0) + 1;
      if (next > (depth.get(w.to) ?? 0) && next < parts.length) {
        depth.set(w.to, next);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const columns = new Map<number, Part[]>();
  for (const p of parts) {
    const d = depth.get(p.id) ?? 0;
    columns.set(d, [...(columns.get(d) ?? []), p]);
  }
  const count = Math.max(...columns.keys()) + 1;
  const widths = Array.from({ length: count }, (_, d) =>
    Math.max(0, ...(columns.get(d) ?? []).map((p) => partWidth(p, lib))),
  );
  // A gap gets wider the more wires cross it, so connections don't pile up on top of each other.
  const gaps = Array.from({ length: count }, (_, d) => {
    const crossing = wires.filter((w) => {
      const a = depth.get(w.from) ?? 0;
      const b = depth.get(w.to) ?? 0;
      return Math.min(a, b) <= d && Math.max(a, b) > d;
    }).length;
    return Math.max(LAYOUT_GAP_X, 50 + crossing * LAYOUT_LANE);
  });
  const byId = new Map(parts.map((p) => [p.id, p]));

  // Columns run left to right. When the next column would be wider than `maxWidth`, the layout goes on in
  // a new band below, so a long chain of parts still fits on the screen.
  const at = new Map<string, { x: number; y: number }>();
  const colX: number[] = [];
  const stacks: { column: Part[]; total: number; band: number }[] = [];
  let band = 0;
  let bandStart = 0;
  let x = 0;
  let top = 0;
  let bottom = 0;
  for (let d = 0; d < count; d++) {
    if (d > bandStart && x + widths[d] > maxWidth) {
      band++;
      bandStart = d;
      top = bottom + LAYOUT_GAP_GROUP;
      x = 0;
    }
    colX[d] = x;
    x += widths[d] + gaps[d];

    const column = columns.get(d) ?? [];
    // Sit near the parts that feed this one; a part with no feeder keeps the height it had.
    const key = (p: Part) => {
      const centres = wires
        .filter((w) => w.to === p.id && at.has(w.from))
        .map((w) => at.get(w.from)!.y + partHeight(byId.get(w.from)!, lib) / 2);
      return centres.length > 0
        ? centres.reduce((a, b) => a + b, 0) / centres.length
        : p.y + partHeight(p, lib) / 2;
    };
    const ordered = column
      .map((p) => ({ p, k: key(p) }))
      .sort((a, b) =>
        (a.p.kind === "pinIn" && b.p.kind === "pinIn") ||
        (a.p.kind === "pinOut" && b.p.kind === "pinOut") ||
        (a.p.kind === "input" && b.p.kind === "input") ||
        (a.p.kind === "output" && b.p.kind === "output")
          ? alphabetical(a.p, b.p)
          : a.k - b.k || a.p.x - b.p.x,
      )
      .map(({ p }) => p);
    // Boxes of one bus stay close together so they read as one; anything else gets room for wires.
    let y = top;
    ordered.forEach((p, i) => {
      const prev = ordered[i - 1];
      if (prev)
        y +=
          partHeight(prev, lib) +
          (p.group && prev.group === p.group && prev.kind === p.kind
            ? LAYOUT_GAP_BUS
            : LAYOUT_GAP_Y);
      at.set(p.id, { x: colX[d], y });
    });
    const last = ordered[ordered.length - 1];
    const total = last ? y - top + partHeight(last, lib) : 0;
    bottom = Math.max(bottom, top + total);
    stacks.push({ column: ordered, total, band });
  }

  // Centre every column on the tallest one of its band, so each band is balanced.
  const bandHeight = new Map<number, number>();
  for (const s of stacks)
    bandHeight.set(s.band, Math.max(bandHeight.get(s.band) ?? 0, s.total));
  for (const stack of stacks) {
    const shift = Math.round(
      ((bandHeight.get(stack.band) ?? 0) - stack.total) / 2,
    );
    for (const p of stack.column) {
      const spot = at.get(p.id)!;
      at.set(p.id, { x: spot.x, y: spot.y + shift });
    }
  }
  return {
    at,
    width: Math.max(...colX.map((cx, d) => cx + widths[d])),
    height: bottom,
  };
}

/** Tidies the layout. Parts that are connected are kept together as a group, laid out left to right on
 * their own, and the groups are set out in rows with room between them, the loose parts last. Nothing
 * overlaps, however big the circuit is: the canvas grows to hold it. Only positions change. */
export function autoLayout(
  circuit: Circuit,
  lib: Library,
  bounds: { width: number; height: number },
): Circuit {
  // Locked parts stay where they are: the rest is laid out around them.
  const fixed = circuit.parts.filter((p) => p.locked === true);
  const unlocked = circuit.parts.filter((p) => p.locked !== true);
  if (unlocked.length === 0) return circuit;
  // Parts with no wire at all (often added by accident) are set apart in a column on the far right.
  const wired = new Set(circuit.wires.flatMap((w) => [w.from, w.to]));
  // A bus (boxes sharing a group name) is meant to be unwired, so its boxes stay with the other ports.
  const linked = (p: Part) => wired.has(p.id) || text(p.group) !== "";
  // Only when there is a circuit to stand apart from.
  const loose = unlocked.some(linked) ? unlocked.filter((p) => !linked(p)) : [];
  const connected = unlocked.filter((p) => !loose.includes(p));
  // Inputs go in a column on the left and outputs in a column on the right; the rest sits between them.
  const ins = connected.filter((p) =>
    ["input", "pinIn", "number8"].includes(p.kind),
  );
  const outs = connected.filter((p) =>
    ["output", "pinOut", "display8"].includes(p.kind),
  );
  const parts = connected.filter((p) => !ins.includes(p) && !outs.includes(p));
  const free = new Set(parts.map((p) => p.id));
  const wires = circuit.wires.filter((w) => free.has(w.from) && free.has(w.to));
  const margin = 24;
  // The locked parts are one block with its own structure: the rest flows around its outline.
  const obstacles =
    fixed.length === 0
      ? []
      : [
          {
            left: Math.min(...fixed.map((p) => p.x)) - LAYOUT_GAP_GROUP / 2,
            top: Math.min(...fixed.map((p) => p.y)) - LAYOUT_GAP_GROUP / 2,
            right:
              Math.max(...fixed.map((p) => p.x + partWidth(p, lib))) +
              LAYOUT_GAP_GROUP / 2,
            bottom:
              Math.max(...fixed.map((p) => p.y + partHeight(p, lib))) +
              LAYOUT_GAP_GROUP / 2,
          },
        ];

  // Groups of parts joined by wires, through any number of other parts.
  const root = new Map(parts.map((p) => [p.id, p.id]));
  const find = (id: string): string => {
    let r = id;
    while (root.get(r) !== r) r = root.get(r)!;
    root.set(id, r);
    return r;
  };
  for (const w of wires) {
    if (root.has(w.from) && root.has(w.to)) root.set(find(w.from), find(w.to));
  }
  // The boxes of one bus are one group even when they are not wired to each other: they stay together.
  // Boxes in a group (a bus on a canvas, the ports of a group in a component) stay together too.
  const firstOf = new Map<string, string>();
  for (const p of parts) {
    const side = busSide(p.kind);
    const name = text(p.group);
    if (!side || !name) continue;
    const key = `${side}:${name}`;
    const first = firstOf.get(key);
    if (first === undefined) firstOf.set(key, p.id);
    else root.set(find(p.id), find(first));
  }
  for (const w of wires) {
    if (root.has(w.from) && root.has(w.to)) root.set(find(w.from), find(w.to));
  }
  const groups = new Map<string, Part[]>();
  for (const p of parts)
    groups.set(find(p.id), [...(groups.get(find(p.id)) ?? []), p]);

  // Folding starts only when the circuit is wider than the visible area.
  const middleWidth = Math.max(bounds.width - margin * 2, 320);
  const blocks = [...groups.values()].map((members) => {
    const ids = new Set(members.map((p) => p.id));
    const inside = wires.filter((w) => ids.has(w.from) && ids.has(w.to));
    return {
      members,
      block: layoutBlock(members, inside, lib, middleWidth),
      // Groups of several parts come before loose parts, each in the order they had on the canvas.
      lone: members.length === 1,
      top: Math.min(...members.map((p) => p.y)),
      left: Math.min(...members.map((p) => p.x)),
    };
  });
  blocks.sort(
    (a, b) =>
      Number(a.lone) - Number(b.lone) || a.top - b.top || a.left - b.left,
  );

  // Inputs and outputs: one column each, in name order, buses kept together.
  const placed = new Map<string, { x: number; y: number }>();
  const column = (list: Part[], left: number) => {
    const sorted = [...list].sort(alphabetical);
    let top = margin;
    sorted.forEach((p, i) => {
      const prev = sorted[i - 1];
      if (prev)
        top +=
          partHeight(prev, lib) +
          (p.group && prev.group === p.group && prev.kind === p.kind
            ? LAYOUT_GAP_BUS
            : LAYOUT_GAP_Y);
      placed.set(p.id, { x: Math.round(left), y: Math.round(top) });
    });
  };
  const inWidth = Math.max(0, ...ins.map((p) => partWidth(p, lib)));
  const midStart =
    ins.length > 0 ? margin + inWidth + LAYOUT_GAP_GROUP : margin;
  const outWidth = Math.max(0, ...outs.map((p) => partWidth(p, lib)));
  column(ins, margin);

  // Set the groups out in rows: along while they fit, then on to the next row.
  const widest = Math.max(0, ...blocks.map((b) => b.block.width));
  const reserved = outs.length > 0 ? outWidth + LAYOUT_GAP_GROUP : 0;
  const rowWidth = Math.max(
    bounds.width - midStart - margin - reserved,
    widest,
  );
  let x = midStart;
  let y = margin;
  let rowHeight = 0;
  let midRight = midStart;
  for (const { block } of blocks) {
    for (;;) {
      if (x > midStart && x - midStart + block.width > rowWidth) {
        x = midStart;
        y += (rowHeight || block.height) + LAYOUT_GAP_GROUP;
        rowHeight = 0;
      }
      // Step over a locked part that is in the way.
      const hit = obstacles.filter(
        (o) =>
          x < o.right &&
          x + block.width > o.left &&
          y < o.bottom &&
          y + block.height > o.top,
      );
      if (hit.length === 0) break;
      x = Math.max(...hit.map((o) => o.right)) + 1;
    }
    for (const [id, spot] of block.at)
      placed.set(id, { x: Math.round(x + spot.x), y: Math.round(y + spot.y) });
    midRight = Math.max(midRight, x + block.width);
    x += block.width + LAYOUT_GAP_GROUP;
    rowHeight = Math.max(rowHeight, block.height);
  }
  // Outputs go right of everything placed, locked parts included.
  const lockedRight = Math.max(
    midRight,
    ...fixed.map((p) => p.x + partWidth(p, lib) + LAYOUT_GAP_GROUP / 2),
  );
  column(outs, lockedRight + LAYOUT_GAP_GROUP);
  const outsRight = lockedRight + LAYOUT_GAP_GROUP + outWidth;
  // Stacked down, and on to the next column when the canvas is full.
  let looseX = connected.length === 0 ? margin : outsRight + LAYOUT_GAP_GROUP;
  let looseY = margin;
  let looseW = 0;
  for (const p of [...loose].sort(alphabetical)) {
    const h = partHeight(p, lib);
    if (looseY > margin && looseY + h > bounds.height - margin) {
      looseX += looseW + LAYOUT_GAP_GROUP;
      looseY = margin;
      looseW = 0;
    }
    placed.set(p.id, { x: Math.round(looseX), y: Math.round(looseY) });
    looseY += h + LAYOUT_GAP_Y;
    looseW = Math.max(looseW, partWidth(p, lib));
  }
  return {
    ...circuit,
    parts: circuit.parts.map((p) => ({ ...p, ...(placed.get(p.id) ?? {}) })),
  };
}

/** A dotted frame around the parts of one opened component, in circuit coordinates. */
export interface GroupBox {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** 0 for a component placed on the circuit, 1 for one inside it... */
  depth: number;
}

const GROUP_PAD = 18;
const GROUP_TITLE = 26;

/** Lays out a circuit whose parts belong to opened components (see `expandView`): every group is kept
 * together inside its own frame, frames sit inside the frame of the component they came from, and what is
 * inside each frame is tidied like `autoLayout` does. Wires between groups are not considered. */
export function autoLayoutGroups(
  circuit: Circuit,
  lib: Library,
  bounds: { width: number; height: number },
  groups: ViewGroup[],
): { circuit: Circuit; boxes: GroupBox[] } {
  if (circuit.parts.length === 0) return { circuit, boxes: [] };
  const margin = 24;
  const owner = (id: string): string | null => {
    // The deepest group whose prefix starts the id.
    let best: ViewGroup | null = null;
    for (const g of groups)
      if (
        id.startsWith(g.prefix) &&
        (!best || g.prefix.length > best.prefix.length)
      )
        best = g;
    return best ? best.id : null;
  };
  const partsOf = new Map<string | null, Part[]>();
  for (const p of circuit.parts) {
    const key = owner(p.id);
    partsOf.set(key, [...(partsOf.get(key) ?? []), p]);
  }
  const childrenOf = new Map<string | null, ViewGroup[]>();
  for (const g of groups)
    childrenOf.set(g.parent, [...(childrenOf.get(g.parent) ?? []), g]);

  interface Unit {
    at: Map<string, { x: number; y: number }>;
    boxes: GroupBox[];
    width: number;
    height: number;
    order: number;
  }

  /** One scope: the parts placed directly in a group (or on the circuit) and the groups inside it. */
  const scope = (
    key: string | null,
    depth: number,
    rowTarget: number,
  ): Unit => {
    const direct = partsOf.get(key) ?? [];
    const ids = new Set(direct.map((p) => p.id));
    const wires = circuit.wires.filter((w) => ids.has(w.from) && ids.has(w.to));

    // Parts joined by wires stay together, like in autoLayout.
    const root = new Map(direct.map((p) => [p.id, p.id]));
    const find = (id: string): string => {
      let r = id;
      while (root.get(r) !== r) r = root.get(r)!;
      root.set(id, r);
      return r;
    };
    for (const w of wires) root.set(find(w.from), find(w.to));
    const clusters = new Map<string, Part[]>();
    for (const p of direct)
      clusters.set(find(p.id), [...(clusters.get(find(p.id)) ?? []), p]);

    const units: Unit[] = [];
    for (const members of clusters.values()) {
      const mids = new Set(members.map((p) => p.id));
      const block = layoutBlock(
        members,
        wires.filter((w) => mids.has(w.from) && mids.has(w.to)),
        lib,
      );
      units.push({
        at: block.at,
        boxes: [],
        width: block.width,
        height: block.height,
        order:
          (members.length === 1 ? 2e6 : 0) +
          Math.min(...members.map((p) => p.y)),
      });
    }
    for (const g of childrenOf.get(key) ?? []) {
      const inner = scope(g.id, depth + 1, 560);
      const shifted = new Map<string, { x: number; y: number }>();
      for (const [id, spot] of inner.at)
        shifted.set(id, { x: spot.x + GROUP_PAD, y: spot.y + GROUP_TITLE });
      const width = inner.width + GROUP_PAD * 2;
      const height = inner.height + GROUP_TITLE + GROUP_PAD;
      units.push({
        at: shifted,
        boxes: [
          { id: g.id, name: g.name, x: 0, y: 0, width, height, depth },
          ...inner.boxes.map((b) => ({
            ...b,
            x: b.x + GROUP_PAD,
            y: b.y + GROUP_TITLE,
          })),
        ],
        width,
        height,
        order: 1e6,
      });
    }
    units.sort((a, b) => a.order - b.order);

    // Rows: along while they fit, then on to the next.
    const widest = Math.max(0, ...units.map((u) => u.width));
    const rowWidth = Math.max(rowTarget, widest);
    const at = new Map<string, { x: number; y: number }>();
    const boxes: GroupBox[] = [];
    let x = 0;
    let y = 0;
    let rowHeight = 0;
    let right = 0;
    for (const u of units) {
      if (x > 0 && x + u.width > rowWidth) {
        x = 0;
        y += rowHeight + LAYOUT_GAP_GROUP / 2;
        rowHeight = 0;
      }
      for (const [id, spot] of u.at)
        at.set(id, { x: x + spot.x, y: y + spot.y });
      for (const b of u.boxes) boxes.push({ ...b, x: x + b.x, y: y + b.y });
      right = Math.max(right, x + u.width);
      rowHeight = Math.max(rowHeight, u.height);
      x += u.width + LAYOUT_GAP_GROUP / 2;
    }
    return { at, boxes, width: right, height: y + rowHeight, order: 0 };
  };

  const top = scope(null, 0, Math.max(bounds.width - margin * 2, 560));
  return {
    circuit: {
      ...circuit,
      parts: circuit.parts.map((p) => {
        const spot = top.at.get(p.id);
        return spot
          ? {
              ...p,
              x: Math.round(spot.x + margin),
              y: Math.round(spot.y + margin),
            }
          : p;
      }),
    },
    boxes: top.boxes.map((b) => ({
      ...b,
      x: Math.round(b.x + margin),
      y: Math.round(b.y + margin),
    })),
  };
}

const isNumber = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n);

const nameKey = (name: string | undefined) => (name ?? "").trim().toLowerCase();

/** Whether another input box (or output box, by `kind`) already has this name. Names are compared
 * ignoring case and spaces at the ends, and an empty name never clashes. */
export function nameTaken(
  circuit: Circuit,
  kind: "pinIn" | "pinOut",
  name: string,
  exceptId?: string,
): boolean {
  const key = nameKey(name);
  if (!key) return false;
  return circuit.parts.some(
    (p) => p.kind === kind && p.id !== exceptId && nameKey(p.name) === key,
  );
}

/** Input boxes that share a name with another input box, and likewise for output boxes. */
export function duplicatePins(circuit: Circuit): Part[] {
  return circuit.parts.filter(
    (p) =>
      (p.kind === "pinIn" || p.kind === "pinOut") &&
      nameTaken(circuit, p.kind, p.name ?? "", p.id),
  );
}

/** `name`, or `name 2`, `name 3`… when `taken` already holds it. */
function uniqueName(name: string, taken: Set<string>): string {
  let candidate = name;
  for (let n = 2; taken.has(nameKey(candidate)); n++)
    candidate = `${name} ${n}`;
  return candidate;
}

/** Parses a saved circuit, dropping anything that does not look like one. */
/** The parts that have a position of their own, on or off. */
const SWITCH_KINDS: PartKind[] = ["input", "pinIn", "clock"];

/** The same circuit with every switch and clock off, which is how circuits are saved and compared. */
export function withoutSwitchState(circuit: Circuit): Circuit {
  if (!circuit.parts.some((p) => SWITCH_KINDS.includes(p.kind) && p.on))
    return circuit;
  return {
    ...circuit,
    parts: circuit.parts.map((p) => {
      if (!SWITCH_KINDS.includes(p.kind) || !p.on) return p;
      const { on: _on, ...rest } = p;
      return rest;
    }),
  };
}

export function parseCircuit(raw: unknown): Circuit {
  const empty: Circuit = { parts: [], wires: [] };
  if (typeof raw !== "object" || raw === null) return empty;
  const data = raw as { parts?: unknown; wires?: unknown };
  const parts = (Array.isArray(data.parts) ? data.parts : []).filter(
    (p): p is Part =>
      typeof p === "object" &&
      p !== null &&
      typeof p.id === "string" &&
      SAVED_KINDS.includes(p.kind) &&
      isNumber(p.x) &&
      isNumber(p.y) &&
      (p.kind !== "custom" || typeof p.component === "string"),
  );
  for (const p of parts) if (typeof p.name !== "string") delete p.name;
  // Only input and output boxes have a group, and it is a name.
  for (const p of parts) {
    const group = text(p.group).slice(0, 24);
    if (
      (p.kind === "pinIn" ||
        p.kind === "pinOut" ||
        p.kind === "input" ||
        p.kind === "output") &&
      group
    )
      p.group = group;
    else delete p.group;
  }
  // Only an input bits block has names for its values, and they are plain short text.
  for (const p of parts) {
    if (p.kind === "number8" && Array.isArray(p.labels)) {
      const clean = optionLabels(p);
      if (clean) p.labels = clean;
      else delete p.labels;
    } else if (p.labels !== undefined) delete p.labels;
  }
  // Switches never come back on: a saved circuit starts with everything off.
  for (const p of parts) if (SWITCH_KINDS.includes(p.kind)) delete p.on;
  const ids = new Set(parts.map((p) => p.id));
  const wires = (Array.isArray(data.wires) ? data.wires : []).filter(
    (w): w is Wire =>
      typeof w === "object" &&
      w !== null &&
      typeof w.id === "string" &&
      ids.has(w.from) &&
      ids.has(w.to) &&
      Number.isInteger(w.toPort) &&
      w.toPort >= 0 &&
      (w.fromPort === undefined ||
        (Number.isInteger(w.fromPort) && w.fromPort >= 0)),
  );
  return { parts, wires };
}

export function parseCircuitJson(raw: string | null): Circuit {
  if (!raw) return { parts: [], wires: [] };
  try {
    return parseCircuit(JSON.parse(raw));
  } catch {
    return { parts: [], wires: [] };
  }
}

/** Parses the saved list of components. Placed components that point at a missing one are dropped. */
/** Cleans a list of components read from a save or a file: anything that is not a component is
 * dropped, ids are kept once, and placed components that point at a missing one are removed. */
function sanitizeComponents(data: unknown): Component[] {
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const list: Component[] = [];
  for (const c of data) {
    if (
      typeof c !== "object" ||
      c === null ||
      typeof c.id !== "string" ||
      !c.id ||
      typeof c.name !== "string" ||
      seen.has(c.id)
    )
      continue;
    seen.add(c.id);
    list.push({
      id: c.id,
      name: c.name,
      circuit: parseCircuit(c.circuit),
      ...(COMPONENT_ICONS.includes(c.icon) ? { icon: c.icon } : {}),
      ...(c.basic === true ? { basic: true } : {}),
    });
  }
  const lib = libraryOf(list);
  return list.map((c) => ({
    ...c,
    circuit: pruneWires(
      {
        ...c.circuit,
        parts: c.circuit.parts.filter(
          (p) =>
            p.kind !== "custom" ||
            (p.component !== undefined && lib.has(p.component)),
        ),
      },
      lib,
    ),
  }));
}

/** Parses the saved list of components. Placed components that point at a missing one are dropped. */
export function parseComponents(raw: string | null): Component[] {
  if (!raw) return [];
  try {
    return sanitizeComponents(JSON.parse(raw));
  } catch {
    return [];
  }
}

// ── Sharing components as a file ──

/** Name written in every export, so a file from somewhere else is not mistaken for one. */
export const EXPORT_FORMAT = "logic-sim-components";
/** Version of the file layout. Raise it when the layout changes, and teach `upgradeExport` to read the old one.
 * Version 2 added the saved canvases next to the components. Version 3 orders the ports of a component by
 * the names of its boxes; before, by their places. */
export const EXPORT_VERSION = 3;

/** All the components and the saved canvases as a JSON file's text. */
export function exportComponents(
  components: Component[],
  canvases: Component[] = [],
  now: Date = new Date(),
): string {
  return JSON.stringify(
    {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: now.toISOString(),
      components: components.map((c) => ({
        ...c,
        circuit: withoutSwitchState(c.circuit),
      })),
      canvases: canvases.map((c) => ({
        ...c,
        circuit: withoutSwitchState(c.circuit),
      })),
    },
    null,
    2,
  );
}

type FileData = { components?: unknown; canvases?: unknown };

/** Brings a file of an older layout to the current one, one version at a time.
 * Version 1 had no canvases. */
function upgradeExport(version: number, data: FileData): FileData {
  let current = data;
  if (version < 2) current = { ...current, canvases: [] };
  return current;
}

export type ImportResult =
  | {
      ok: true;
      /** The whole library after the import: what was there, then what came in. */
      components: Component[];
      /** The saved canvases after the import. */
      canvases: Component[];
      added: number;
      /** Components that were already there, identical. */
      skipped: number;
      /** Components left out because they contain themselves. */
      dropped: number;
      addedCanvases: number;
      skippedCanvases: number;
    }
  | { ok: false; error: "invalid" | "newer" | "empty" };

/** Largest file the importer reads, in characters. */
export const IMPORT_MAX_SIZE = 2_000_000;

interface Merged {
  components: Component[];
  /** The id each incoming component ended up with. */
  idMap: Map<string, string>;
  /** Ids (after remapping) of the components left out. */
  gone: Set<string>;
  added: number;
  skipped: number;
  dropped: number;
}

/** Adds `incoming` components to `existing`.
 * - One already there, identical, is skipped.
 * - One with the same id but different content comes in as a new component with a new id.
 * - Placed components inside the new ones follow those new ids, and a name already taken gets a number.
 * - A component that would contain itself, or a loop through others, is left out. */
function mergeComponents(
  incoming: Component[],
  existing: Component[],
  nextId: () => string,
): Merged {
  const byId = new Map(existing.map((c) => [c.id, c]));
  const idMap = new Map<string, string>();
  let skipped = 0;
  let toAdd: Component[] = [];
  for (const c of incoming) {
    const same = byId.get(c.id);
    if (
      same &&
      same.name === c.name &&
      same.icon === c.icon &&
      same.basic === c.basic &&
      JSON.stringify(same.circuit) === JSON.stringify(c.circuit)
    ) {
      idMap.set(c.id, c.id);
      skipped++;
      continue;
    }
    const id = same ? nextId() : c.id;
    idMap.set(c.id, id);
    toAdd.push({ ...c, id });
  }

  // Placed components inside the new ones follow the ids they ended up with.
  toAdd = toAdd.map((c) => ({
    ...c,
    circuit: {
      ...c.circuit,
      parts: c.circuit.parts.map((p) =>
        p.kind === "custom" && p.component && idMap.has(p.component)
          ? { ...p, component: idMap.get(p.component) }
          : p,
      ),
    },
  }));

  // A component that contains itself, directly or through others, is left out, and so is
  // whatever placed it.
  let dropped = 0;
  const gone = new Set<string>();
  for (;;) {
    const lib = libraryOf([...existing, ...toAdd]);
    const bad = toAdd.filter((c) => usesComponent(c.circuit, lib, c.id));
    if (bad.length === 0) break;
    dropped += bad.length;
    for (const c of bad) gone.add(c.id);
    const out = new Set(bad.map((c) => c.id));
    const before = libraryOf([...existing, ...toAdd]);
    toAdd = toAdd
      .filter((c) => !out.has(c.id))
      .map((c) => ({
        ...c,
        circuit: pruneWires(
          {
            parts: c.circuit.parts.filter(
              (p) =>
                !(p.kind === "custom" && p.component && out.has(p.component)),
            ),
            wires: c.circuit.wires,
          },
          before,
        ),
      }));
  }

  // A name that is already in use gets a number, so two components are never told apart by id alone.
  const taken = new Set(existing.map((c) => c.name.trim().toLowerCase()));
  toAdd = toAdd.map((c) => {
    let name = c.name.trim() || "Component";
    for (let n = 2; taken.has(name.toLowerCase()); n++)
      name = `${c.name.trim() || "Component"} (${n})`;
    taken.add(name.toLowerCase());
    return { ...c, name };
  });

  return {
    components: [...existing, ...toAdd],
    idMap,
    gone,
    added: toAdd.length,
    skipped,
    dropped,
  };
}

type Opened =
  | { ok: false; error: "invalid" | "newer" }
  | { ok: true; version: number; data: FileData };

/** Reads a file's text and checks it is one of ours, and not from a newer version. */
function openFile(text: string): Opened {
  if (text.length > IMPORT_MAX_SIZE) return { ok: false, error: "invalid" };
  let data: { format?: unknown; version?: unknown };
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "invalid" };
  }
  if (
    typeof data !== "object" ||
    data === null ||
    data.format !== EXPORT_FORMAT ||
    typeof data.version !== "number" ||
    !Number.isInteger(data.version) ||
    data.version < 1
  )
    return { ok: false, error: "invalid" };
  if (data.version > EXPORT_VERSION) return { ok: false, error: "newer" };
  return { ok: true, version: data.version, data: data as FileData };
}

/** Cleans a list of saved canvases read from a save or a file. They are circuits with a name; a placed
 * component that is not in `lib` is removed, with its wires. */
export function sanitizeCanvases(data: unknown, lib: Library): Component[] {
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const list: Component[] = [];
  for (const c of data) {
    if (
      typeof c !== "object" ||
      c === null ||
      typeof c.id !== "string" ||
      !c.id ||
      typeof c.name !== "string" ||
      seen.has(c.id)
    )
      continue;
    seen.add(c.id);
    list.push({ id: c.id, name: c.name, circuit: parseCircuit(c.circuit) });
  }
  return list.map((c) => ({
    ...c,
    circuit: pruneWires(
      {
        ...c.circuit,
        parts: c.circuit.parts.filter(
          (p) =>
            p.kind !== "custom" ||
            (p.component !== undefined && lib.has(p.component)),
        ),
      },
      lib,
    ),
  }));
}

/** Parses the saved canvases kept in the browser. */
export function parseCanvases(
  raw: string | null,
  components: Component[],
): Component[] {
  if (!raw) return [];
  try {
    return sanitizeCanvases(JSON.parse(raw), libraryOf(components));
  } catch {
    return [];
  }
}

/** Adds `incoming` to `existing` by id and name, the way components are added: an identical one is
 * skipped, one with the same id and other content comes in with a new id, and a taken name gets a number. */
function mergeNamed(
  incoming: Component[],
  existing: Component[],
  nextId: () => string,
): { list: Component[]; added: number; skipped: number } {
  const byId = new Map(existing.map((c) => [c.id, c]));
  const taken = new Set(existing.map((c) => c.name.trim().toLowerCase()));
  const added: Component[] = [];
  let skipped = 0;
  for (const c of incoming) {
    const same = byId.get(c.id);
    if (
      same &&
      same.name === c.name &&
      JSON.stringify(same.circuit) === JSON.stringify(c.circuit)
    ) {
      skipped++;
      continue;
    }
    let name = c.name.trim() || "Canvas";
    const base = name;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} (${n})`;
    taken.add(name.toLowerCase());
    added.push({ ...c, id: same ? nextId() : c.id, name });
  }
  return { list: [...existing, ...added], added: added.length, skipped };
}

/** Merges an exported file into the library and the saved canvases. Components come in as described for
 * `mergeComponents`; a canvas that placed a component follows the id the component ended up with, and
 * loses it if it was left out. */
export function importComponents(
  text: string,
  existing: Component[],
  nextId: () => string,
  existingCanvases: Component[] = [],
): ImportResult {
  const file = openFile(text);
  if (file.ok === false) return file;
  const data = upgradeExport(file.version, file.data);
  let incoming = sanitizeComponents(data.components);
  let incomingCanvases = sanitizeCanvases(
    data.canvases,
    libraryOf([...existing, ...incoming]),
  );
  if (file.version < 3) {
    // Before version 3 the ports of a component followed the places of its boxes, top to bottom; now they
    // follow their names. Move the ends of the wires so each one keeps joining the same box.
    const remaps = legacyRemaps(incoming);
    incoming = incoming.map((c) => ({
      ...c,
      circuit: sortPins(remapPorts(c.circuit, remaps)),
    }));
    incomingCanvases = incomingCanvases.map((c) => ({
      ...c,
      circuit: remapPorts(c.circuit, remaps),
    }));
  }
  if (incoming.length === 0 && incomingCanvases.length === 0)
    return { ok: false, error: "empty" };
  const m = mergeComponents(incoming, existing, nextId);
  const lib = libraryOf(m.components);
  // The canvases follow the ids their components ended up with.
  const followed = incomingCanvases.map((c) => ({
    ...c,
    circuit: pruneWires(
      {
        ...c.circuit,
        parts: c.circuit.parts
          .map((p) =>
            p.kind === "custom" && p.component && m.idMap.has(p.component)
              ? { ...p, component: m.idMap.get(p.component) }
              : p,
          )
          .filter(
            (p) =>
              p.kind !== "custom" ||
              (!!p.component &&
                lib.has(p.component) &&
                !m.gone.has(p.component)),
          ),
      },
      lib,
    ),
  }));
  const merged = mergeNamed(followed, existingCanvases, nextId);
  return {
    ok: true,
    components: m.components,
    canvases: merged.list,
    added: m.added,
    skipped: m.skipped,
    dropped: m.dropped,
    addedCanvases: merged.added,
    skippedCanvases: merged.skipped,
  };
}

/** Switch parts: their first input is their power (VDD when nothing is wired to it). */
const TRANSISTORS = new Set<PartKind>(["transistor", "transistorInv"]);

/** Transistors each gate is built from in the simplified version: a transistor is a switch.
 * They match the definitions in `BUILTIN_GATES`. */
export const GATE_TRANSISTORS: Partial<Record<PartKind, number>> = {
  not: 1,
  nand: 2,
  or: 2,
  and: 2,
  nor: 2,
  xor: 6,
  bjt: 1,
  // The first loose pieces, kept so old circuits still count.
  transistor: 1,
  transistorInv: 1,
};

/** Parts that are wiring for the user, not gates: switches, lights, the input/output boxes and the power source. */
const IO_KINDS: PartKind[] = [
  "input",
  "output",
  "pinIn",
  "pinOut",
  "power",
  "clock",
  "number",
  "display",
  "number8",
  "display8",
];

/** Transistors in a circuit: every gate counts its own, and every placed component counts what it
 * is built from, through any components inside it. */
export function transistorCount(
  circuit: Circuit,
  lib: Library,
  depth = 0,
): number {
  if (depth > MAX_DEPTH) return 0;
  return circuit.parts.reduce((sum, p) => {
    if (p.kind === "custom") {
      const def = p.component ? lib.get(p.component) : undefined;
      return sum + (def ? transistorCount(def.circuit, lib, depth + 1) : 0);
    }
    return sum + (GATE_TRANSISTORS[p.kind] ?? 0);
  }, 0);
}

/** Gates on the circuit, not counting switches, lights and the input/output boxes. A placed
 * component counts as one part. */
export function partCount(circuit: Circuit): number {
  return circuit.parts.filter((p) => !IO_KINDS.includes(p.kind)).length;
}

// ── What each gate is made of ──

/** Id prefix of the gates' own definitions, which are shown but never saved. */
export const BUILTIN_PREFIX = "builtin:";

export const isBuiltinId = (id: string): boolean =>
  id.startsWith(BUILTIN_PREFIX);

type Link = [from: string, fromPort: number, to: string, toPort: number];

function definition(
  key: string,
  name: string,
  parts: Part[],
  links: Link[],
): Component {
  return {
    id: BUILTIN_PREFIX + key,
    name,
    circuit: {
      parts,
      wires: links.map(([from, fromPort, to, toPort], i) => ({
        id: `w${i}`,
        from,
        fromPort,
        to,
        toPort,
      })),
    },
  };
}

const box = (
  id: string,
  kind: "pinIn" | "pinOut",
  x: number,
  y: number,
  name: string,
): Part => ({ id, kind, x, y, name });

const piece = (id: string, kind: PartKind, x: number, y: number): Part => ({
  id,
  kind,
  x,
  y,
});

/** Two transistors, one for each input, with the chosen output of both wired to the same point. */
function twoTransistors(key: string, name: string, output: 0 | 1): Component {
  return definition(
    key,
    name,
    [
      piece("t1", "bjt", 300, 40),
      piece("t2", "bjt", 300, 300),
      box("A", "pinIn", 60, 80, "A"),
      box("B", "pinIn", 60, 340, "B"),
      box("Y", "pinOut", 660, 200, "Y"),
    ],
    [
      ["A", 0, "t1", 0],
      ["B", 0, "t2", 0],
      ["t1", output, "Y", 0],
      ["t2", output, "Y", 0],
    ],
  );
}

/** Two transistors one after the other: what the first gives (its plain or its inverted output) is the
 * supply of the second, so the output is 1 only when both let it through. */
function inSeries(key: string, name: string, output: 0 | 1): Component {
  return definition(
    key,
    name,
    [
      piece("t1", "bjt", 240, 40),
      piece("t2", "bjt", 520, 40),
      box("A", "pinIn", 60, 100, "A"),
      box("B", "pinIn", 60, 260, "B"),
      box("Y", "pinOut", 780, 80, "Y"),
    ],
    [
      ["A", 0, "t1", 0],
      ["t1", output, "t2", 1],
      ["B", 0, "t2", 0],
      ["t2", output, "Y", 0],
    ],
  );
}

/** The gates made of simpler things. NOT, NAND, OR, AND and NOR are made of transistors, each one a fixed
 * diagram with an input and two outputs; XOR is made of other gates. Placed gates open to these. */
export const BUILTIN_GATES: Component[] = [
  // One transistor: its inverted output is the NOT.
  definition(
    "not",
    "NOT",
    [
      piece("t", "bjt", 300, 140),
      box("A", "pinIn", 60, 180, "A"),
      box("Y", "pinOut", 620, 160, "Y"),
    ],
    [
      ["A", 0, "t", 0],
      ["t", 0, "Y", 0],
    ],
  ),
  // Both inverted outputs on one point: it is 1 when either input is 0.
  twoTransistors("nand", "NAND", 0),
  // Both plain outputs on one point: it is 1 when either input is 1.
  twoTransistors("or", "OR", 1),
  // Two in a row, plain outputs: 1 only when both inputs are 1.
  inSeries("and", "AND", 1),
  // Two in a row, inverted outputs: 1 only when both inputs are 0.
  inSeries("nor", "NOR", 0),
  definition(
    "xor",
    "XOR",
    [
      box("A", "pinIn", 60, 80, "A"),
      box("B", "pinIn", 60, 300, "B"),
      piece("or", "or", 320, 60),
      piece("nand", "nand", 320, 260),
      piece("and", "and", 560, 160),
      box("Y", "pinOut", 780, 180, "Y"),
    ],
    [
      ["A", 0, "or", 0],
      ["B", 0, "or", 1],
      ["A", 0, "nand", 0],
      ["B", 0, "nand", 1],
      ["or", 0, "and", 0],
      ["nand", 0, "and", 1],
      ["and", 0, "Y", 0],
    ],
  ),
];

/** The definition a placed gate opens to, or nothing for parts that are not such a gate. */
export function builtinFor(kind: PartKind): Component | undefined {
  return BUILTIN_GATES.find((c) => c.id === BUILTIN_PREFIX + kind);
}

// ── Seeing the insides ──

/** What a part is made of, when it is made of something: a placed component, or a gate. */
function madeOf(part: Part, lib: Library): Component | undefined {
  if (part.kind === "custom")
    return part.component ? lib.get(part.component) : undefined;
  return builtinFor(part.kind);
}

interface Endpoint {
  id: string;
  port: number;
}

/** Replaces every placed component and every gate by what it is made of, all the way down to the
 * transistors, so the whole complexity of a circuit can be looked at. The result is a plain circuit with
 * no placed components. Its parts keep the positions they had inside what they came from, so lay it out
 * again before showing it. Wires into and out of the insides follow the pins of what was opened. */
/** A placed component that was opened in a view: its parts are the ones whose ids start with `prefix`. */
export interface ViewGroup {
  id: string;
  name: string;
  /** The group it sits in, or null when it is placed on the circuit itself. */
  parent: string | null;
  prefix: string;
}

export function expandView(
  circuit: Circuit,
  lib: Library,
  /** Stop at the components marked as basic, and leave the gates closed, instead of going down to transistors. */
  basicOnly = false,
  /** Receives one group for every placed component that gets opened, outermost first. */
  groupsOut?: ViewGroup[],
): Circuit {
  const parts: Part[] = [];
  const wires: Wire[] = [];
  /** A placed component marked as basic stays as it is when only the basic ones are wanted. */
  const keeps = (p: Part) =>
    basicOnly &&
    p.kind === "custom" &&
    !!p.component &&
    lib.get(p.component)?.basic === true;
  /** What a part opens into, or nothing when it stays closed. */
  const opens = (p: Part, depth: number) => {
    if (depth >= MAX_DEPTH || keeps(p)) return undefined;
    if (basicOnly && p.kind !== "custom") return undefined;
    return madeOf(p, lib);
  };

  const open = (
    c: Circuit,
    prefix: string,
    inside: boolean,
    depth: number,
    group: string | null,
  ) => {
    const own = new Map(c.parts.map((p) => [p.id, p]));
    for (const p of c.parts) {
      const def = opens(p, depth);
      if (def) {
        const inner = `${prefix}${p.id}/`;
        if (p.kind === "custom")
          groupsOut?.push({
            id: inner,
            name: def.name,
            parent: group,
            prefix: inner,
          });
        open(
          def.circuit,
          inner,
          true,
          depth + 1,
          p.kind === "custom" ? inner : group,
        );
      } else if (p.kind !== "custom" || keeps(p)) {
        // Inside something, the input and output boxes are only the places wires cross: they become
        // buffers, which are taken out below.
        const kind: PartKind =
          inside && (p.kind === "pinIn" || p.kind === "pinOut")
            ? "buffer"
            : p.kind;
        parts.push({ ...p, id: `${prefix}${p.id}`, kind });
      }
    }
    for (const w of c.wires) {
      const source = own.get(w.from);
      const target = own.get(w.to);
      if (!source || !target) continue;
      let from: Endpoint | null;
      const sourceDef = opens(source, depth);
      if (sourceDef) {
        const pin = pinsOut(sourceDef.circuit)[w.fromPort ?? 0];
        from = pin ? { id: `${prefix}${source.id}/${pin.id}`, port: 0 } : null;
      } else {
        from =
          source.kind === "custom" && !keeps(source)
            ? null
            : { id: `${prefix}${source.id}`, port: w.fromPort ?? 0 };
      }
      let to: Endpoint | null;
      const targetDef = opens(target, depth);
      if (targetDef) {
        const pin = pinsIn(targetDef.circuit)[w.toPort];
        to = pin ? { id: `${prefix}${target.id}/${pin.id}`, port: 0 } : null;
      } else {
        to =
          target.kind === "custom" && !keeps(target)
            ? null
            : { id: `${prefix}${target.id}`, port: w.toPort };
      }
      if (from && to)
        wires.push({
          id: `${prefix}${w.id}`,
          from: from.id,
          fromPort: from.port,
          to: to.id,
          toPort: to.port,
        });
    }
  };
  open(circuit, "", false, 0, null);

  // Take the buffers out: whatever fed one now feeds whatever it fed.
  let current = wires;
  let left = parts.filter((p) => p.kind === "buffer").map((p) => p.id);
  const buffers = new Set(left);
  while (left.length > 0) {
    const id = left.pop()!;
    const into = current.filter((w) => w.to === id);
    const outOf = current.filter((w) => w.from === id);
    const kept = current.filter((w) => w.to !== id && w.from !== id);
    for (const a of into)
      for (const b of outOf)
        kept.push({
          id: `${a.id}>${b.id}`,
          from: a.from,
          fromPort: a.fromPort,
          to: b.to,
          toPort: b.toPort,
        });
    current = kept;
  }
  return {
    parts: parts.filter((p) => !buffers.has(p.id)),
    wires: current.filter((w) => !buffers.has(w.from) && !buffers.has(w.to)),
  };
}
