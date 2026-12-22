import { estimatePxPerSquare } from "../sizing";
import { METRES_PER_SQUARE, OPENNESS, OPENNESS_HINT, OPENNESS_LABEL, SIZE_PRESETS, sizeError, type Openness } from "../types";

interface Props {
  description: string;
  squaresW: number;
  squaresH: number;
  openness: Openness;
  busy: boolean;
  canCall: boolean;
  onChange: (patch: { description?: string; squaresW?: number; squaresH?: number; openness?: Openness }) => void;
  onNext: () => void;
}

export function Describe(p: Props) {
  const err = sizeError(p.squaresW, p.squaresH);
  const ready = p.description.trim().length > 0 && !err;
  return (
    <section className="step">
      <h2><span className="num">1</span> Describe the map</h2>
      <textarea
        className="describe"
        rows={4}
        placeholder="A neon-lit noodle bar wedged under a highway overpass. Kitchen at the back, alley exit, a booth where a fixer holds court."
        value={p.description}
        onChange={(e) => p.onChange({ description: e.target.value })}
      />

      <div className="row">
        <span className="label">Size</span>
        {SIZE_PRESETS.map((s) => (
          <button
            key={s.label}
            className={`chip ${p.squaresW === s.w && p.squaresH === s.h ? "on" : ""}`}
            onClick={() => p.onChange({ squaresW: s.w, squaresH: s.h })}
          >
            {s.label} {s.w}×{s.h}
          </button>
        ))}
        <span className="custom">
          <input type="number" min={4} max={60} value={p.squaresW} onChange={(e) => p.onChange({ squaresW: Math.round(Number(e.target.value)) })} />
          ×
          <input type="number" min={4} max={60} value={p.squaresH} onChange={(e) => p.onChange({ squaresH: Math.round(Number(e.target.value)) })} />
          squares
        </span>
        <span className="hint">
          {err ?? `${p.squaresW * METRES_PER_SQUARE} m × ${p.squaresH * METRES_PER_SQUARE} m · about ${estimatePxPerSquare(p.squaresW, p.squaresH)} px per square`}
        </span>
      </div>

      <div className="row">
        <span className="label">Openness</span>
        {OPENNESS.map((o) => (
          <button key={o} className={`chip ${p.openness === o ? "on" : ""}`} onClick={() => p.onChange({ openness: o })}>
            {OPENNESS_LABEL[o]}
          </button>
        ))}
      </div>
      <p className="hint">{OPENNESS_HINT[p.openness]}</p>

      <button className="primary" disabled={!ready || p.busy || !p.canCall} onClick={p.onNext}>
        {p.busy ? "Writing questions…" : "Next: questions →"}
      </button>
    </section>
  );
}
