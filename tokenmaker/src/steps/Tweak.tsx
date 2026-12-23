import { useState } from "react";
import { Elapsed } from "../Elapsed";
import type { Version } from "../types";

interface Props {
  versions: Version[];
  current: Version;
  editing: boolean;
  error: string | null;
  canCall: boolean;
  onSelect: (id: string) => void;
  onEdit: (instruction: string) => void;
  onDownload: () => void;
}

export function Tweak(p: Props) {
  const [instruction, setInstruction] = useState("");
  const submit = () => {
    if (!instruction.trim() || p.editing || !p.canCall) return;
    p.onEdit(instruction.trim());
    setInstruction("");
  };
  const number = (v: Version) => p.versions.indexOf(v) + 1;
  const parent = p.versions.find((v) => v.id === p.current.parentId);

  return (
    <section className="step">
      <h2><span className="num">3</span> Tweak</h2>
      <div className="split">
        <img className="preview" src={p.current.image.src} alt={`Version ${number(p.current)}`} />
        <aside>
          <p className="label">Versions</p>
          <div className="versions">
            {p.versions.map((v) => (
              <button key={v.id} className={`vthumb ${v.id === p.current.id ? "on" : ""}`} onClick={() => p.onSelect(v.id)} title={v.instruction ?? "Picked picture"}>
                <img src={v.image.src} alt="" />
                <span>v{number(v)}</span>
              </button>
            ))}
          </div>
          <p className="hint">
            v{number(p.current)}: {p.current.instruction ? `“${p.current.instruction}”` : "the picked picture"}
            {parent && ` (from v${number(parent)})`}
          </p>
          <textarea
            rows={3}
            aria-label="Change to make"
            placeholder="Describe a change, e.g. give them a chrome left arm"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            }}
          />
          <button className="chip" disabled={!instruction.trim() || p.editing || !p.canCall} onClick={submit}>
            {p.editing ? <>Changing… <Elapsed /></> : `Apply to v${number(p.current)}`}
          </button>
          {p.error && <p className="error">{p.error}</p>}
          <hr />
          <p className="hint">{p.current.image.width} × {p.current.image.height} px · house style v{p.current.image.styleVersion}</p>
          <button className="primary" onClick={p.onDownload}>Download picture</button>
        </aside>
      </div>
    </section>
  );
}
