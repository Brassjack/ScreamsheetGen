import { useState } from "react";
import { TONES, type Tone } from "../types";

interface Props {
  initial: string[];
  tone: Tone;
  busy: boolean;
  error: string | null;
  disabledReason?: string;
  onGenerate: (headlines: string[], tone: Tone, masthead: string) => void;
}

const TONE_LABEL: Record<Tone, string> = {
  neutral: "Neutral city news",
  corp: "Corp-friendly spin",
  street: "Street / anti-corp",
  tabloid: "Sleazy tabloid",
};

export function HeadlineInput({ initial, tone: initialTone, busy, error, disabledReason, onGenerate }: Props) {
  const [text, setText] = useState(initial.join("\n"));
  const [tone, setTone] = useState<Tone>(initialTone);
  const [masthead, setMasthead] = useState("");
  const headlines = text.split("\n").map((h) => h.trim()).filter(Boolean);

  return (
    <section className="panel">
      <h2>Headlines</h2>
      <textarea
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"One headline per line\nMilitech convoy ambushed in the Badlands"}
      />
      <label>
        Tone
        <select value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
          {TONES.map((t) => (
            <option key={t} value={t}>
              {TONE_LABEL[t]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Masthead <small>(blank = model picks)</small>
        <input value={masthead} onChange={(e) => setMasthead(e.target.value)} placeholder="e.g. The Watson Wire" />
      </label>
      <button
        className="primary"
        disabled={busy || headlines.length === 0 || Boolean(disabledReason)}
        onClick={() => onGenerate(headlines, tone, masthead)}
        title={disabledReason}
      >
        {busy ? "Laying out…" : `Generate sheet (${headlines.length})`}
      </button>
      <p className="hint">
        The text model picks sections, kickers, subheads, bylines, briefs, ads and the ticker. Article bodies stay blank for you to
        write. Bodies you've already written are kept when you regenerate the same headline.
      </p>
      {disabledReason && <p className="warn">{disabledReason}</p>}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
