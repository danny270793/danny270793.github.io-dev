import { translations } from "../i18n/translations";
import { NODE_WIDTH } from "../libraries/logic-circuit";
import { useLang } from "./use-lang";

/** Gates drawn with their standard symbol on the canvas. */
export type SymbolKind = "not" | "and" | "or" | "xor" | "nand" | "nor";

const BODY = 60;
const BUBBLE = 4;

/** The standard symbol of a gate, inside a node of width `NODE_WIDTH` and height `h` whose top
 * left corner is (x, y). The leads join the symbol to the ports on the node's edges. `on` colours
 * the output side when the gate is giving a 1. */
export function GateSymbol({
  kind,
  x,
  y,
  h,
  selected,
  on,
}: {
  kind: SymbolKind;
  x: number;
  y: number;
  h: number;
  selected: boolean;
  on: boolean;
}) {
  const cy = y + h / 2;
  const x0 = x + (NODE_WIDTH - BODY) / 2; // left edge of the body
  const H = h - 16; // height of the body
  const top = cy - H / 2;
  const bottom = cy + H / 2;
  const negated = kind === "nand" || kind === "nor" || kind === "not";
  const tip = kind === "not" ? x0 + 40 : x0 + BODY; // right end of the body
  const outStart = negated ? tip + BUBBLE * 2 : tip;

  // The body of each gate.
  let body: string;
  if (kind === "not") {
    body = `M${x0} ${cy - 14} L${tip} ${cy} L${x0} ${cy + 14} Z`;
  } else if (kind === "and" || kind === "nand") {
    const flat = x0 + BODY - H / 2;
    body = `M${x0} ${top} H${flat} A${H / 2} ${H / 2} 0 0 1 ${flat} ${bottom} H${x0} Z`;
  } else {
    body = `M${x0} ${top} Q${x0 + 20} ${top} ${tip} ${cy} Q${x0 + 20} ${bottom} ${x0} ${bottom} Q${x0 + 10} ${cy} ${x0} ${top} Z`;
  }

  // Input leads: from each port on the left edge to the body.
  const inputs = kind === "not" ? [cy] : [y + 22, y + 22 + 28];
  const reach = kind === "or" || kind === "nor" || kind === "xor" ? x0 + 4 : x0;

  return (
    <g class={`gs${selected ? " gs-selected" : ""}${on ? " gs-on" : ""}`}>
      {/* leads */}
      <path
        class="gs-lead"
        d={
          inputs.map((py) => `M${x} ${py} H${reach}`).join(" ") +
          ` M${outStart} ${cy} H${x + NODE_WIDTH}`
        }
      />
      {/* the extra curve of an XOR */}
      {kind === "xor" && (
        <path
          class="gs-line"
          d={`M${x0 - 8} ${top} Q${x0 + 2} ${cy} ${x0 - 8} ${bottom}`}
        />
      )}
      <path class="gs-body" d={body} />
      {negated && (
        <circle class="gs-bubble" cx={tip + BUBBLE} cy={cy} r={BUBBLE} />
      )}
    </g>
  );
}

/** The simple pieces gates are made of, drawn like the switches of a school diagram. */
export type PieceKind =
  | "power"
  | "transistor"
  | "transistorInv"
  | "join"
  | "bjt";

/** A power source, a transistor (a switch worked by its control), the same switch turned around, and a
 * join of two wires. `on` says there is current at the output. The node is `NODE_WIDTH` wide and `h` high. */
export function PieceSymbol({
  kind,
  x,
  y,
  h,
  selected,
  on,
}: {
  kind: PieceKind;
  x: number;
  y: number;
  h: number;
  selected: boolean;
  on: boolean;
}) {
  const cy = y + h / 2;
  const cx = x + NODE_WIDTH / 2;
  const cls = `gs${selected ? " gs-selected" : ""}${on ? " gs-on" : ""}`;

  if (kind === "power") {
    return (
      <g class={cls}>
        <path class="gs-lead" d={`M${cx + 14} ${cy} H${x + NODE_WIDTH}`} />
        <circle class="gs-body gs-power" cx={cx} cy={cy} r={14} />
        <path
          class="gs-line"
          d={`M${cx - 6} ${cy} H${cx + 6} M${cx} ${cy - 6} V${cy + 6}`}
        />
      </g>
    );
  }

  if (kind === "join") {
    const jx = x + 50;
    return (
      <g class={cls}>
        <path
          class="gs-lead"
          d={`M${x} ${y + 22} H${jx} V${cy} M${x} ${y + 50} H${jx} V${cy} M${jx} ${cy} H${x + NODE_WIDTH}`}
        />
        <circle class="gs-dot" cx={jx} cy={cy} r={4} />
      </g>
    );
  }

  // A transistor with its own power (VDD, on top) and ground (GND, below). The control comes in from the
  // left and the output leaves on the right. The inverting one has a bubble on its output.
  const inverse = kind === "transistorInv";
  const top = y + 22; // VDD port
  const bottom = y + h - 14; // where the ground sign sits
  return (
    <g class={cls}>
      <path
        class="gs-lead"
        d={
          `M${x} ${top} H${cx} V${cy - 16}` + // VDD down into the switch
          ` M${cx} ${cy + 16} V${bottom - 4}` + // switch down to ground
          ` M${x} ${y + 50} H${cx - 26} V${cy} H${cx - 16}` + // control
          ` M${cx + 16} ${cy} H${x + NODE_WIDTH - (inverse ? 4 : 0)}`
        }
      />
      <circle class="gs-body" cx={cx} cy={cy} r={16} />
      {/* the blade: straight when the switch is shut (current goes through), bent when it is open */}
      <path
        class="gs-line"
        d={
          on
            ? `M${cx} ${cy - 10} V${cy + 10}`
            : `M${cx - 6} ${cy - 10} L${cx + 6} ${cy + 10}`
        }
      />
      {inverse && <circle class="gs-bubble" cx={cx + 20} cy={cy} r={3} />}
      {/* ground sign */}
      <path
        class="gs-line"
        d={`M${cx - 8} ${bottom} H${cx + 8} M${cx - 5} ${bottom + 4} H${cx + 5} M${cx - 2} ${bottom + 8} H${cx + 2}`}
      />
      <text class="gs-tag" x={x + 4} y={top - 4}>
        VDD
      </text>
      <text class="gs-tag" x={x + 4} y={y + 46}>
        ctrl
      </text>
      <text class="gs-tag" x={cx + 12} y={bottom + 4}>
        GND
      </text>
    </g>
  );
}

/** The drawing of a transistor part: the fixed diagram of a transistor with its three resistors,
 * power and ground. It is only drawn; the part itself just inverts, and passes, its input.
 * The input comes in through R3 to the base. The collector, pulled up to VDD by R2, is the inverted
 * output; the emitter, held to ground by R1, is the plain one. The node is 180 wide and 120 high. */
export function BjtSymbol({
  x,
  y,
  selected,
}: {
  x: number;
  y: number;
  selected: boolean;
}) {
  const t = translations[useLang()].logicSim;
  const W = 180;
  const cx = x + 90; // the column of the collector and the emitter
  return (
    <g class={`gs${selected ? " gs-selected" : ""}`}>
      <path
        class="gs-lead"
        d={
          // input -> R3 -> base plate
          `M${x} ${y + 60} H${x + 28} M${x + 58} ${y + 60} H${x + 74}` +
          ` M${x + 74} ${y + 46} V${y + 74}` +
          // collector up to its node, and R2 up to VDD
          ` M${x + 74} ${y + 56} L${cx} ${y + 46} V${y + 34}` +
          ` M${cx} ${y + 34} V${y + 26} M${cx} ${y + 10} V${y + 4}` +
          // emitter down to its node, and R1 down to ground
          ` M${x + 74} ${y + 64} L${cx} ${y + 74} V${y + 86}` +
          ` M${cx} ${y + 86} V${y + 92} M${cx} ${y + 108} V${y + 112}` +
          // the two outputs
          ` M${cx} ${y + 34} H${x + W} M${cx} ${y + 86} H${x + W}`
        }
      />
      {/* the three resistors */}
      <rect
        class="gs-body"
        x={x + 28}
        y={y + 56}
        width={30}
        height={8}
        rx={1}
      />
      <rect
        class="gs-body"
        x={cx - 4}
        y={y + 10}
        width={8}
        height={16}
        rx={1}
      />
      <rect
        class="gs-body"
        x={cx - 4}
        y={y + 92}
        width={8}
        height={16}
        rx={1}
      />
      {/* ground sign */}
      <path
        class="gs-line"
        d={`M${cx - 8} ${y + 112} H${cx + 8} M${cx - 5} ${y + 115} H${cx + 5} M${cx - 2} ${y + 118} H${cx + 2}`}
      />
      {/* arrow on the emitter */}
      <path
        class="gs-line"
        d={`M${cx - 8} ${y + 69} L${cx - 2} ${y + 73} L${cx - 7} ${y + 77}`}
      />
      <circle class="gs-dot" cx={cx} cy={y + 34} r={3} />
      <circle class="gs-dot" cx={cx} cy={y + 86} r={3} />
      <text class="gs-tag" x={cx + 8} y={y + 10}>
        VDD
      </text>
      <text class="gs-tag" x={cx + 10} y={y + 22}>
        R2
      </text>
      <text class="gs-tag" x={x + 36} y={y + 53}>
        R3
      </text>
      <text class="gs-tag" x={cx + 10} y={y + 104}>
        R1
      </text>
      <text class="gs-tag" x={cx + 12} y={y + 116}>
        GND
      </text>
      <text class="gs-tag" x={x + W - 12} y={y + 30} text-anchor="end">
        {t.invertedOut}
      </text>
      <text class="gs-tag" x={x + W - 12} y={y + 82} text-anchor="end">
        {t.plainOut}
      </text>
    </g>
  );
}
