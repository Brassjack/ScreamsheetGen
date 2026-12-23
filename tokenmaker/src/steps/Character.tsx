import { STYLE } from "../style";
import { COUNTS, DETAILS, FRAMINGS, FRAMING_LABEL, ROLES, SEXES, type CharacterSpec, type DetailKey } from "../types";

interface Props {
  spec: CharacterSpec;
  count: number;
  inventing: boolean;
  busy: boolean;
  canCall: boolean;
  onChange: (patch: Partial<CharacterSpec>) => void;
  onCount: (n: number) => void;
  onSurprise: () => void;
  onGenerate: () => void;
}

export function Character(p: Props) {
  const { spec } = p;
  const setDetail = (key: DetailKey, value: string) => p.onChange({ details: { ...spec.details, [key]: value } });
  return (
    <section className="step">
      <h2><span className="num">1</span> Character</h2>
      <fieldset disabled={p.inventing}>
        <div className="fields">
          <label>
            <span className="label">Name</span>
            <input value={spec.name} placeholder="Vex" maxLength={80} onChange={(e) => p.onChange({ name: e.target.value })} />
          </label>
          <label>
            <span className="label">Role</span>
            <select value={spec.role} onChange={(e) => p.onChange({ role: e.target.value })}>
              <option value="">Any</option>
              {ROLES.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <div>
            <span className="label">Sex</span>
            <div className="chips">
              {["", ...SEXES].map((x) => (
                <button key={x} type="button" className={`chip ${spec.sex === x ? "on" : ""}`} aria-pressed={spec.sex === x} onClick={() => p.onChange({ sex: x })}>
                  {x || "Any"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Framing</span>
            <div className="chips">
              {FRAMINGS.map((f) => (
                <button key={f} type="button" className={`chip ${spec.framing === f ? "on" : ""}`} aria-pressed={spec.framing === f} onClick={() => p.onChange({ framing: f })}>
                  {FRAMING_LABEL[f]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="block">
          <span className="label">Description</span>
          <textarea
            rows={3}
            maxLength={2000}
            placeholder="Wiry ex-corporate tech with a burn scar, who never smiles and never sleeps."
            value={spec.description}
            onChange={(e) => p.onChange({ description: e.target.value })}
          />
        </label>

        <p className="hint">Everything below is optional. Blanks are left to chance, or press Surprise me to fill them in.</p>
        <div className="fields details">
          {DETAILS.map((d) => (
            <label key={d.key}>
              <span className="label">{d.label}</span>
              <input value={spec.details[d.key]} placeholder={d.placeholder} maxLength={300} onChange={(e) => setDetail(d.key, e.target.value)} />
            </label>
          ))}
        </div>
      </fieldset>

      <div className="row actions">
        <button className="chip" disabled={p.inventing || p.busy || !p.canCall} onClick={p.onSurprise}>
          {p.inventing ? "Inventing…" : "Surprise me"}
        </button>
        <span className="label">Pictures</span>
        {COUNTS.map((n) => (
          <button key={n} className={`chip ${p.count === n ? "on" : ""}`} aria-pressed={p.count === n} onClick={() => p.onCount(n)}>{n}</button>
        ))}
        <button className="primary" disabled={!spec.description.trim() || p.busy || p.inventing || !p.canCall} onClick={p.onGenerate}>
          {p.busy ? "Drawing…" : `Make ${p.count} →`}
        </button>
        <span className="hint">about ${(p.count * STYLE.approxCostPerImage).toFixed(2)}</span>
      </div>
    </section>
  );
}
