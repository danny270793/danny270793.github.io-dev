import { NODE_WIDTH } from "../libraries/logic-circuit";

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
export type PieceKind = "power" | "transistor" | "transistorInv" | "join";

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

  // A transistor: current comes in on top, the control from below, and the output leaves on the right.
  const inverse = kind === "transistorInv";
  return (
    <g class={cls}>
      <path
        class="gs-lead"
        d={
          `M${x} ${y + 22} H${cx - 30} V${cy} H${cx - 16}` +
          ` M${cx + 16} ${cy} H${x + NODE_WIDTH}` +
          ` M${x} ${y + 50} H${cx} V${cy + (inverse ? 22 : 16)}`
        }
      />
      <circle class="gs-body" cx={cx} cy={cy} r={16} />
      {/* the switch inside: shut when there is current at the output, lifted when there is not */}
      <path
        class="gs-line"
        d={
          on
            ? `M${cx - 10} ${cy} H${cx + 10}`
            : `M${cx - 10} ${cy} L${cx + 8} ${cy - 9}`
        }
      />
      {inverse && <circle class="gs-bubble" cx={cx} cy={cy + 19} r={3} />}
      <text class="gs-tag" x={x + 6} y={y + 16}>
        in
      </text>
      <text class="gs-tag" x={x + 6} y={y + 44}>
        ctrl
      </text>
    </g>
  );
}
