import type { ReactNode, Ref } from "react";

/**
 * Sound Check pictures: each place is drawn with its speakers where they really sit.
 * The waves are not decoration — ListenRooms sets --lvl from the live output level,
 * so they only show (and only move) while that place is actually playing.
 */

const DEV = "fill-surface-2 stroke-foreground/70";
const SOFT = "fill-muted-foreground/20 stroke-muted-foreground/50";
const LINE = "fill-none stroke-muted-foreground/50";
const CONE = "fill-background stroke-primary";
const DIM = "fill-muted-foreground/40";

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Arcs leaving a speaker at (x, y) towards `dir` degrees (0 = right, 90 = down). */
function Waves({
  x,
  y,
  dir,
  r = 42,
  spread = 38,
}: {
  x: number;
  y: number;
  dir: number;
  r?: number;
  spread?: number;
}) {
  const full = spread >= 180;
  const x1 = (r * Math.cos(rad(-spread))).toFixed(1);
  const y1 = (r * Math.sin(rad(-spread))).toFixed(1);
  const y2 = (r * Math.sin(rad(spread))).toFixed(1);
  const d = full
    ? `M${r},0 A${r},${r} 0 1 1 ${-r},0 A${r},${r} 0 1 1 ${r},0`
    : `M${x1},${y1} A${r},${r} 0 0 1 ${x1},${y2}`;
  return (
    <g className="ss-waves" transform={`translate(${x} ${y}) rotate(${dir})`}>
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          className="ss-wave stroke-primary"
          d={d}
          style={{ animationDelay: `${-i * 0.4}s`, ["--s" as string]: String((i + 1) / 3) }}
        />
      ))}
    </g>
  );
}

function Box({
  x,
  y,
  w,
  h,
  cones = 2,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  cones?: number;
}) {
  const step = h / cones;
  const r = Math.max(1.5, Math.min(w, step) / 2 - 2);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={2} className={DEV} />
      {Array.from({ length: cones }, (_, i) => (
        <circle key={i} cx={x + w / 2} cy={y + step * (i + 0.5)} r={r} className={CONE} />
      ))}
    </g>
  );
}

const Floor = ({ y = 128 }: { y?: number }) => (
  <line x1={0} x2={300} y1={y} y2={y} className="stroke-border" />
);

const Sofa = ({ y = 112 }: { y?: number }) => (
  <g className={SOFT}>
    <rect x={95} y={y} width={110} height={30} rx={8} />
    <rect x={85} y={y + 8} width={18} height={26} rx={6} />
    <rect x={197} y={y + 8} width={18} height={26} rx={6} />
  </g>
);

const Window = ({ x, y, w = 44, h = 36 }: { x: number; y: number; w?: number; h?: number }) => (
  <g className={LINE}>
    <rect x={x} y={y} width={w} height={h} rx={1} />
    <line x1={x + w / 2} x2={x + w / 2} y1={y} y2={y + h} />
    <line x1={x} x2={x + w} y1={y + h / 2} y2={y + h / 2} />
  </g>
);

const Head = ({ x, y, r = 26 }: { x: number; y: number; r?: number }) => (
  <g className={SOFT}>
    <path
      d={`M${x - r * 1.5},150 Q${x - r * 1.5},${y + r + 8} ${x},${y + r + 6} Q${x + r * 1.5},${y + r + 8} ${x + r * 1.5},150 Z`}
    />
    <circle cx={x} cy={y} r={r} />
  </g>
);

const SCENES: Record<string, () => ReactNode> = {
  studio: () => (
    <>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={24 + i * 44} y={10} width={32} height={22} rx={1} className={SOFT} />
      ))}
      <rect x={118} y={52} width={64} height={38} rx={2} className={DEV} />
      <rect x={30} y={100} width={240} height={7} className={DEV} />
      <path d="M95,100 L105,90 L195,90 L205,100 Z" className={SOFT} />
      <rect x={66} y={88} width={4} height={12} className={DIM} />
      <rect x={230} y={88} width={4} height={12} className={DIM} />
      <Box x={52} y={46} w={32} h={44} />
      <Box x={216} y={46} w={32} h={44} />
      <rect x={40} y={107} width={5} height={36} className={DIM} />
      <rect x={255} y={107} width={5} height={36} className={DIM} />
      <Waves x={86} y={68} dir={25} r={46} />
      <Waves x={214} y={68} dir={155} r={46} />
    </>
  ),
  car: () => (
    <>
      <line x1={0} x2={300} y1={124} y2={124} className="stroke-border" />
      <line
        x1={0}
        x2={300}
        y1={138}
        y2={138}
        className="stroke-muted-foreground/50"
        strokeDasharray="18 14"
      />
      <path
        d="M30,112 L36,90 Q44,82 72,78 L104,52 Q112,44 130,44 L196,44 Q210,44 220,54 L242,78 L268,84 Q278,87 278,98 L278,112 Z"
        className={DEV}
      />
      <path d="M110,56 Q114,50 128,50 L150,50 L150,78 L84,78 Z" className={SOFT} />
      <path d="M156,50 L194,50 Q204,50 212,58 L230,78 L156,78 Z" className={SOFT} />
      <rect x={96} y={84} width={50} height={22} rx={3} className={LINE} />
      <rect x={160} y={84} width={56} height={22} rx={3} className={LINE} />
      <circle cx={112} cy={96} r={7} className={CONE} />
      <circle cx={178} cy={96} r={7} className={CONE} />
      <rect x={226} y={80} width={16} height={5} rx={1} className={CONE} />
      <circle cx={82} cy={114} r={15} className={DEV} />
      <circle cx={82} cy={114} r={6} className={DIM} />
      <circle cx={232} cy={114} r={15} className={DEV} />
      <circle cx={232} cy={114} r={6} className={DIM} />
      <Waves x={112} y={90} dir={-70} r={34} spread={45} />
      <Waves x={178} y={90} dir={-90} r={34} spread={45} />
      <Waves x={230} y={80} dir={-150} r={30} spread={35} />
    </>
  ),
  club: () => (
    <>
      <path d="M150,0 L70,118 L110,118 Z" className="fill-primary/10" />
      <path d="M150,0 L190,118 L230,118 Z" className="fill-primary/10" />
      <rect x={0} y={0} width={300} height={6} className={DIM} />
      <rect x={104} y={78} width={92} height={26} rx={2} className={DEV} />
      <circle cx={128} cy={84} r={7} className={LINE} />
      <circle cx={172} cy={84} r={7} className={LINE} />
      <circle cx={150} cy={64} r={8} className={SOFT} />
      <Box x={20} y={22} w={34} h={56} cones={3} />
      <Box x={14} y={80} w={46} h={30} cones={1} />
      <Box x={246} y={22} w={34} h={56} cones={3} />
      <Box x={240} y={80} w={46} h={30} cones={1} />
      <Floor y={112} />
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} className={SOFT}>
          <circle cx={18 + i * 24} cy={i % 2 ? 128 : 133} r={8} />
          <rect x={8 + i * 24} y={i % 2 ? 136 : 141} width={20} height={16} rx={6} />
        </g>
      ))}
      <Waves x={56} y={50} dir={30} r={56} />
      <Waves x={244} y={50} dir={150} r={56} />
      <Waves x={62} y={96} dir={10} r={44} spread={30} />
      <Waves x={238} y={96} dir={170} r={44} spread={30} />
    </>
  ),
  walkman: () => (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={i * 62}
          y={30 - (i % 3) * 10}
          width={54}
          height={100}
          className="fill-muted-foreground/10"
        />
      ))}
      <Floor y={130} />
      <rect x={34} y={58} width={78} height={56} rx={5} className={DEV} />
      <rect x={44} y={68} width={58} height={26} rx={3} className={SOFT} />
      <circle cx={60} cy={81} r={7} className={CONE} />
      <circle cx={86} cy={81} r={7} className={CONE} />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={46 + i * 14} y={100} width={10} height={6} rx={1} className={DIM} />
      ))}
      <path d="M112,70 Q150,40 176,58" className={LINE} />
      <Head x={208} y={72} />
      <path
        d="M178,70 Q178,34 208,34 Q238,34 238,70"
        className="fill-none stroke-foreground/70"
        strokeWidth={3}
      />
      <rect x={172} y={60} width={10} height={24} rx={5} className={CONE} />
      <rect x={234} y={60} width={10} height={24} rx={5} className={CONE} />
      <Waves x={184} y={72} dir={0} r={20} spread={50} />
      <Waves x={232} y={72} dir={180} r={20} spread={50} />
    </>
  ),
  home: () => (
    <>
      <Window x={128} y={12} />
      <path d="M262,60 L276,60 L282,78 L256,78 Z" className={SOFT} />
      <line x1={269} x2={269} y1={78} y2={128} className="stroke-muted-foreground/50" />
      <rect x={100} y={74} width={100} height={30} rx={2} className={DEV} />
      <rect x={110} y={80} width={80} height={8} rx={1} className={SOFT} />
      <circle cx={118} cy={96} r={3} className={CONE} />
      <circle cx={182} cy={96} r={3} className={CONE} />
      <rect x={50} y={90} width={5} height={30} className={DIM} />
      <rect x={233} y={90} width={5} height={30} className={DIM} />
      <Box x={38} y={46} w={30} h={44} />
      <Box x={220} y={46} w={30} h={44} />
      <Floor y={120} />
      <Sofa y={120} />
      <Waves x={70} y={68} dir={30} r={52} />
      <Waves x={218} y={68} dir={150} r={52} />
    </>
  ),
  theater: () => (
    <>
      <path d="M0,0 L40,10 L40,84 L0,110 Z" className="fill-muted-foreground/10" />
      <path d="M300,0 L260,10 L260,84 L300,110 Z" className="fill-muted-foreground/10" />
      <rect x={52} y={10} width={196} height={70} rx={2} className={DEV} />
      {[86, 150, 214].map((cx) => (
        <rect
          key={cx}
          x={cx - 9}
          y={30}
          width={18}
          height={30}
          rx={2}
          className={CONE}
          strokeDasharray="3 2"
        />
      ))}
      <rect x={10} y={50} width={12} height={16} rx={2} className={CONE} />
      <rect x={278} y={50} width={12} height={16} rx={2} className={CONE} />
      {[0, 1, 2].map((row) => (
        <g key={row} className={SOFT}>
          {Array.from({ length: 9 + row * 2 }, (_, i) => {
            const n = 9 + row * 2;
            const w = 240 + row * 30;
            return (
              <rect
                key={i}
                x={150 - w / 2 + (i * w) / n + 2}
                y={98 + row * 17}
                width={w / n - 4}
                height={15}
                rx={4}
              />
            );
          })}
        </g>
      ))}
      <Waves x={86} y={62} dir={90} r={38} spread={40} />
      <Waves x={150} y={62} dir={90} r={38} spread={40} />
      <Waves x={214} y={62} dir={90} r={38} spread={40} />
      <Waves x={24} y={58} dir={20} r={30} spread={30} />
      <Waves x={276} y={58} dir={160} r={30} spread={30} />
    </>
  ),
  phone: () => (
    <>
      <Window x={20} y={14} />
      <rect x={0} y={104} width={300} height={8} className={DEV} />
      <rect x={30} y={112} width={8} height={38} className={DIM} />
      <rect x={262} y={112} width={8} height={38} className={DIM} />
      <rect x={214} y={78} width={26} height={26} rx={3} className={SOFT} />
      <path d="M240,84 Q252,84 252,92 Q252,100 240,98" className={LINE} />
      <g transform="rotate(-8 150 70)">
        <rect x={128} y={22} width={44} height={82} rx={7} className={DEV} />
        <rect x={133} y={30} width={34} height={60} rx={2} className={SOFT} />
        <rect x={140} y={96} width={20} height={3} rx={1.5} className={CONE} />
      </g>
      <Waves x={144} y={100} dir={150} r={30} spread={40} />
      <Waves x={160} y={102} dir={20} r={30} spread={40} />
    </>
  ),
  earbuds: () => (
    <>
      <rect x={0} y={0} width={300} height={150} className="fill-muted-foreground/5" />
      {[14, 108, 202].map((x) => (
        <rect key={x} x={x} y={14} width={84} height={56} rx={10} className={LINE} />
      ))}
      <line x1={0} x2={300} y1={84} y2={84} className="stroke-muted-foreground/50" />
      <Head x={150} y={74} r={30} />
      <circle cx={121} cy={78} r={5} className={CONE} />
      <circle cx={179} cy={78} r={5} className={CONE} />
      <path d="M119,82 Q112,118 150,132 Q188,118 181,82" className={LINE} />
      <Waves x={125} y={78} dir={0} r={22} spread={55} />
      <Waves x={175} y={78} dir={180} r={22} spread={55} />
    </>
  ),
  laptop: () => (
    <>
      <path d="M246,40 L266,40 L272,58 L240,58 Z" className={SOFT} />
      <line x1={256} x2={256} y1={58} y2={108} className="stroke-muted-foreground/50" />
      <rect x={0} y={108} width={300} height={8} className={DEV} />
      <rect x={28} y={116} width={8} height={34} className={DIM} />
      <rect x={264} y={116} width={8} height={34} className={DIM} />
      <rect x={42} y={86} width={22} height={22} rx={3} className={SOFT} />
      <rect x={100} y={34} width={100} height={62} rx={3} className={DEV} />
      <rect x={106} y={40} width={88} height={50} rx={1} className={SOFT} />
      <path d="M88,108 L100,96 L200,96 L212,108 Z" className={DEV} />
      <rect x={118} y={99} width={64} height={6} rx={1} className={SOFT} />
      <rect x={103} y={99} width={10} height={6} rx={1} className={CONE} />
      <rect x={187} y={99} width={10} height={6} rx={1} className={CONE} />
      <Waves x={106} y={98} dir={-115} r={26} spread={40} />
      <Waves x={194} y={98} dir={-65} r={26} spread={40} />
    </>
  ),
  tv: () => (
    <>
      <Window x={14} y={16} w={36} h={44} />
      <rect x={80} y={14} width={140} height={78} rx={3} className={DEV} />
      <rect x={86} y={20} width={128} height={62} rx={1} className={SOFT} />
      <rect x={100} y={86} width={28} height={4} rx={2} className={CONE} />
      <rect x={172} y={86} width={28} height={4} rx={2} className={CONE} />
      <rect x={60} y={100} width={180} height={12} rx={2} className={DEV} />
      <rect x={140} y={92} width={20} height={8} className={DIM} />
      <Floor y={118} />
      <Sofa y={122} />
      <Waves x={114} y={92} dir={70} r={34} spread={40} />
      <Waves x={186} y={92} dir={110} r={34} spread={40} />
    </>
  ),
  radio: () => (
    <>
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={i * 30} y={0} width={30} height={30} className={LINE} />
      ))}
      <Window x={214} y={38} w={60} h={46} />
      <rect x={0} y={112} width={300} height={10} className={DEV} />
      <rect x={0} y={122} width={300} height={28} className="fill-muted-foreground/10" />
      <rect x={30} y={88} width={22} height={24} rx={3} className={SOFT} />
      <line x1={176} x2={206} y1={62} y2={20} className="stroke-foreground/70" />
      <rect x={76} y={60} width={126} height={52} rx={8} className={DEV} />
      <circle cx={110} cy={86} r={19} className={CONE} />
      <circle cx={110} cy={86} r={11} className={LINE} />
      <rect x={142} y={70} width={50} height={12} rx={2} className={SOFT} />
      <line x1={160} x2={160} y1={70} y2={82} className="stroke-primary" />
      <circle cx={152} cy={98} r={5} className={DIM} />
      <circle cx={182} cy={98} r={5} className={DIM} />
      <Waves x={110} y={86} dir={0} r={44} spread={180} />
    </>
  ),
  bluetooth: () => (
    <>
      <circle cx={250} cy={30} r={14} className="fill-primary/25" />
      <path
        d="M0,74 Q40,68 80,74 T160,74 T240,74 T300,74 L300,96 L0,96 Z"
        className="fill-muted-foreground/15"
      />
      <path d="M0,96 L300,96 L300,150 L0,150 Z" className="fill-muted-foreground/10" />
      <path d="M40,60 Q72,22 104,60 Z" className={SOFT} />
      <line x1={72} x2={72} y1={40} y2={122} className="stroke-muted-foreground/50" />
      <path d="M88,138 L212,138 L232,118 L108,118 Z" className={SOFT} />
      <rect x={118} y={92} width={64} height={32} rx={16} className={DEV} />
      <circle cx={134} cy={108} r={11} className={CONE} />
      <circle cx={166} cy={108} r={11} className={CONE} />
      <rect x={144} y={86} width={12} height={6} rx={2} className={DIM} />
      <Waves x={116} y={108} dir={195} r={44} spread={45} />
      <Waves x={184} y={108} dir={-15} r={44} spread={45} />
    </>
  ),
};

/** Places that have a picture; a test keeps this in step with LISTEN_ROOMS. */
export const ROOM_SCENE_IDS = Object.keys(SCENES);

export function RoomScene({
  roomId,
  name,
  svgRef,
}: {
  roomId: string;
  name: string;
  svgRef?: Ref<SVGSVGElement>;
}) {
  const draw = SCENES[roomId];
  if (!draw) return null;
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 300 150"
      role="img"
      aria-label={`${name} playing in its setting`}
      data-testid="sound-scene"
      data-room={roomId}
      data-playing="false"
      className="sound-scene block aspect-[2/1] w-full rounded-sm border border-border bg-background"
    >
      <g strokeWidth={1}>{draw()}</g>
    </svg>
  );
}
