/** Shared front and rear artwork so both room views use identically sized stands. */
const TIER_BARS = [244, 164, 84] as const;

export function SynthStandFrame() {
  return (
    <svg
      viewBox="0 0 280 300"
      aria-hidden="true"
      className="studio-synth-stand-frame"
      data-studio-synth-stand-frame
    >
      <path d="M30 12 62 262" className="studio-stand" strokeWidth="5" />
      <path d="M40 100 252 236M252 100 62 236" className="studio-stand" strokeWidth="2.5" />
      <path d="M22 8v286M258 8v286" className="studio-stand" />
      <path d="M14 294h16M250 294h16" className="studio-stand" strokeWidth="9" />
      {TIER_BARS.map((y) => (
        <g key={y}>
          <path d={`M22 ${y}h236`} className="studio-stand" />
          <path
            d={`M96 ${y - 6}l-12 16M192 ${y - 6}l-12 16`}
            className="studio-stand"
            strokeWidth="5"
          />
          <circle cx="22" cy={y} r="6" className="studio-hardware-edge" />
          <circle cx="258" cy={y} r="6" className="studio-hardware-edge" />
        </g>
      ))}
    </svg>
  );
}

export function StandSynthDrawing({ color, rear = false }: { color: string; rear?: boolean }) {
  if (rear)
    return (
      <svg
        viewBox="0 0 220 52"
        aria-hidden="true"
        className="studio-synth-tier-art studio-synth-tier-rear-art"
      >
        <path d="M7 2h206l6 44H1z" className="studio-hardware-face" />
        <path d="M1 46h218v5H1z" className="studio-hardware-edge" />
        {[12, 204].map((x) => (
          <g key={x}>
            <circle cx={x} cy="9" r="2.2" className="studio-knob" />
            <path d={`M${x - 1} 9h2`} className="studio-knob-mark" />
          </g>
        ))}
        <path
          d="M25 9h66m-66 5h66m-66 5h66"
          className="studio-synth-rear-vent"
          style={{ stroke: color }}
        />
        <text x="25" y="31" className="studio-synth-rear-print">
          SYNCLAB · REAR PANEL
        </text>
        <rect x="105" y="9" width="18" height="12" rx="1" className="studio-screen" />
        <text x="114" y="28" textAnchor="middle" className="studio-synth-rear-print">
          MIDI
        </text>
        <rect x="134" y="9" width="17" height="12" rx="1" className="studio-screen" />
        <text x="142" y="28" textAnchor="middle" className="studio-synth-rear-print">
          USB
        </text>
        <rect x="163" y="9" width="15" height="12" rx="1" className="studio-screen" />
        <text x="170" y="28" textAnchor="middle" className="studio-synth-rear-print">
          DC
        </text>
        <text x="194" y="42" textAnchor="middle" className="studio-synth-rear-print">
          AUDIO OUT
        </text>
      </svg>
    );

  return (
    <svg viewBox="0 0 220 52" aria-hidden="true" className="studio-synth-tier-art">
      <path d="M7 2h206l6 44H1z" className="studio-hardware-face" />
      <path d="M1 46h218v5H1z" className="studio-hardware-edge" />
      <rect x="13" y="6" width="38" height="11" rx="1.5" className="studio-screen" />
      <rect x="16" y="10" width="32" height="3" rx="1.5" style={{ fill: color }} />
      {Array.from({ length: 8 }, (_, i) => (
        <circle key={i} cx={64 + i * 19} cy="11.5" r="4" className="studio-knob" />
      ))}
      {Array.from({ length: 26 }, (_, i) => (
        <rect
          key={i}
          x={8 + i * 7.85}
          y="21"
          width="7.85"
          height="23"
          className="studio-white-key"
        />
      ))}
      {Array.from({ length: 25 }, (_, i) =>
        [0, 1, 3, 4, 5].includes(i % 7) ? (
          <rect
            key={i}
            x={13.6 + i * 7.85}
            y="21"
            width="4.6"
            height="14"
            className="studio-black-key"
          />
        ) : null,
      )}
    </svg>
  );
}
