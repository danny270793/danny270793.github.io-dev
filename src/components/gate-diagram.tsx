import type { JSX } from "preact";

/** Gates that have a transistor drawing. */
export type GateName = "not" | "and" | "or" | "xor" | "nand" | "nor";

const VDD_Y = 18;
const GND_Y = 268;

/** One MOS transistor. `p` draws a PMOS (with the bubble on its gate). The drain is the terminal on
 * top and the source the one at the bottom, both at column `x`; the channel (a broken line) and the
 * gate plate sit to their left. `gate` writes the input name at the end of the gate lead. */
function Mos({
  x,
  y,
  p,
  gate,
}: {
  x: number;
  y: number;
  p?: boolean;
  gate?: string;
}) {
  const channel = x - 10;
  const plate = x - 15;
  const lead = x - 26; // where the gate lead ends
  return (
    <g class="gd-mos">
      {/* drain and source leads, from the terminals to the ends of the channel */}
      <path
        class="gd-wire"
        d={`M${x} ${y - 22} V${y - 9} H${channel} M${x} ${y + 22} V${y + 9} H${channel}`}
      />
      {/* the channel, broken in three like an enhancement MOS, and the gate plate */}
      <path
        class="gd-wire"
        d={`M${channel} ${y - 12} V${y - 6} M${channel} ${y - 3} V${y + 3} M${channel} ${y + 6} V${y + 12} M${plate} ${y - 11} V${y + 11}`}
      />
      {/* gate lead, with the bubble on a PMOS */}
      <path
        class="gd-wire"
        d={
          p
            ? `M${lead} ${y} H${lead + 2.5} M${lead + 7.5} ${y} H${plate}`
            : `M${lead} ${y} H${plate}`
        }
      />
      {p && <circle class="gd-bubble" cx={lead + 5} cy={y} r={2.5} />}
      {gate && (
        <>
          <path class="gd-wire" d={`M${lead - 14} ${y} H${lead}`} />
          <text class="gd-input" x={lead - 17} y={y + 4} text-anchor="end">
            {gate}
          </text>
        </>
      )}
    </g>
  );
}

const Wire = ({ d }: { d: string }) => <path class="gd-wire" d={d} />;
const Dot = ({ x, y }: { x: number; y: number }) => (
  <circle class="gd-dot" cx={x} cy={y} r={3} />
);
const Label = ({
  x,
  y,
  anchor = "start",
  text,
}: {
  x: number;
  y: number;
  anchor?: string;
  text: string;
}) => (
  <text class="gd-label" x={x} y={y} text-anchor={anchor}>
    {text}
  </text>
);

/** Inverter at horizontal offset dx. Its input comes in on the bus at dx+100 and its output leaves at dx+130. */
function NotBlock({
  dx,
  gate,
  inputWire = true,
}: {
  dx: number;
  gate?: string;
  inputWire?: boolean;
}) {
  const x = dx + 130;
  return (
    <g>
      <Mos x={x} y={80} p />
      <Mos x={x} y={170} />
      <Wire d={`M${x} 58 V${VDD_Y} M${x} 192 V${GND_Y}`} />
      {/* the input bus feeds both gates */}
      <Wire
        d={`M${dx + 100} 80 V170 M${dx + 100} 80 H${x - 26} M${dx + 100} 170 H${x - 26}`}
      />
      {inputWire && <Wire d={`M${dx + 60} 125 H${dx + 100}`} />}
      <Dot x={dx + 100} y={125} />
      {/* output */}
      <Wire d={`M${x} 125 H${x + 80}`} />
      <Dot x={x} y={125} />
      {gate && <Label x={dx + 56} y={129} anchor="end" text={gate} />}
      <Label x={x + 86} y={129} text="Y" />
    </g>
  );
}

/** NAND block: two PMOS in parallel, two NMOS in series. Output leaves on the right at (200,125). */
function NandBlock({ dx = 0, output }: { dx?: number; output?: string }) {
  const x = (n: number) => dx + n;
  return (
    <g>
      <Mos x={x(100)} y={80} p gate="A" />
      <Mos x={x(200)} y={80} p gate="B" />
      <Mos x={x(150)} y={165} gate="A" />
      <Mos x={x(150)} y={220} gate="B" />
      <Wire d={`M${x(100)} 58 V${VDD_Y} M${x(200)} 58 V${VDD_Y}`} />
      <Wire d={`M${x(100)} 102 V125 H${x(200)} V102`} />
      <Wire
        d={`M${x(150)} 125 V143 M${x(150)} 187 V198 M${x(150)} 242 V${GND_Y}`}
      />
      <Dot x={x(150)} y={125} />
      <Wire d={`M${x(200)} 125 H${x(200) + 40}`} />
      {output && <Label x={x(200) + 46} y={129} text={output} />}
    </g>
  );
}

/** NOR block: two PMOS in series, two NMOS in parallel. Output leaves on the right at (200,185). */
function NorBlock({ dx = 0, output }: { dx?: number; output?: string }) {
  const x = (n: number) => dx + n;
  return (
    <g>
      <Mos x={x(150)} y={80} p gate="A" />
      <Mos x={x(150)} y={140} p gate="B" />
      <Mos x={x(100)} y={230} gate="A" />
      <Mos x={x(200)} y={230} gate="B" />
      <Wire d={`M${x(150)} 58 V${VDD_Y}`} />
      <Wire d={`M${x(150)} 162 V185 M${x(100)} 208 V185 H${x(200)} V208`} />
      <Wire d={`M${x(100)} 252 V${GND_Y} H${x(200)} V252`} />
      <Dot x={x(150)} y={185} />
      <Wire d={`M${x(200)} 185 H${x(200) + 40}`} />
      {output && <Label x={x(200) + 46} y={189} text={output} />}
    </g>
  );
}

/** XOR: NOT(A·B + Ā·B̄). The inverters for Ā and B̄ are two NOT gates (4 transistors); the network
 * is 4 NMOS (pull-down) and 4 PMOS (pull-up), 12 in all. */
function XorBlock() {
  return (
    <g>
      {/* pull-up: (A ∥ B) in series with (Ā ∥ B̄) */}
      <Mos x={200} y={70} p gate="A" />
      <Mos x={280} y={70} p gate="B" />
      <Mos x={200} y={160} p gate="Ā" />
      <Mos x={280} y={160} p gate="B̄" />
      <Wire d={`M200 48 V${VDD_Y} M280 48 V${VDD_Y}`} />
      <Wire d={"M200 92 V110 H280 V92 M200 110 V138 M280 110 V138"} />
      <Wire d={"M200 182 V200 H280 V182"} />
      <Dot x={240} y={110} />
      {/* pull-down: (A·B) ∥ (Ā·B̄) */}
      <Mos x={200} y={250} gate="A" />
      <Mos x={200} y={300} gate="B" />
      <Mos x={280} y={250} gate="Ā" />
      <Mos x={280} y={300} gate="B̄" />
      <Wire d={"M200 228 V200 M280 228 V200 M200 272 V278 M280 272 V278"} />
      <Wire d="M200 322 V340 M280 322 V340" />
      <Dot x={240} y={200} />
      <Wire d="M240 200 H330" />
      <Label x={336} y={204} text="Y" />
    </g>
  );
}

const GATE_HEIGHT = 300;

/** Rails are drawn across the diagram: VDD at the top, GND at the bottom. */
function Rails({ width, gndY = GND_Y }: { width: number; gndY?: number }) {
  return (
    <g>
      <Wire d={`M40 ${VDD_Y} H${width - 40}`} />
      <Wire d={`M40 ${gndY} H${width - 40}`} />
      <Label x={8} y={VDD_Y + 4} text="VDD" />
      <Label x={8} y={gndY + 4} text="GND" />
    </g>
  );
}

/** The drawing for one gate, as an SVG. Every gate is drawn with transistors only. */
export function GateDiagram({ gate }: { gate: GateName }): JSX.Element {
  switch (gate) {
    case "not":
      return (
        <svg
          class="gd"
          viewBox={`0 0 300 ${GATE_HEIGHT}`}
          role="img"
          aria-label="NOT"
        >
          <Rails width={300} />
          <NotBlock dx={0} gate="A" />
        </svg>
      );
    case "nand":
      return (
        <svg
          class="gd"
          viewBox={`0 0 300 ${GATE_HEIGHT}`}
          role="img"
          aria-label="NAND"
        >
          <Rails width={300} />
          <NandBlock output="Y" />
        </svg>
      );
    case "nor":
      return (
        <svg
          class="gd"
          viewBox={`0 0 300 ${GATE_HEIGHT}`}
          role="img"
          aria-label="NOR"
        >
          <Rails width={300} />
          <NorBlock output="Y" />
        </svg>
      );
    case "and":
      return (
        <svg
          class="gd"
          viewBox={`0 0 520 ${GATE_HEIGHT}`}
          role="img"
          aria-label="AND"
        >
          <Rails width={520} />
          <NandBlock />
          <Wire d="M240 125 H360" />
          <NotBlock dx={260} inputWire={false} />
        </svg>
      );
    case "or":
      return (
        <svg
          class="gd"
          viewBox={`0 0 520 ${GATE_HEIGHT}`}
          role="img"
          aria-label="OR"
        >
          <Rails width={520} />
          <NorBlock />
          <Wire d="M240 185 H330 V125 H360" />
          <NotBlock dx={260} inputWire={false} />
        </svg>
      );
    case "xor":
      return (
        <svg class="gd" viewBox="0 0 420 360" role="img" aria-label="XOR">
          <Rails width={420} gndY={340} />
          <XorBlock />
        </svg>
      );
  }
}
