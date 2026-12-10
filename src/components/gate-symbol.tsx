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
