import { useState } from "react";
import { Elapsed } from "../Elapsed";
import type { Version } from "../types";

interface Props {
  versions: Version[];
  current: Version;
  editing: boolean;
  editError: string | null;
  canCall: boolean;
  onSelect: (id: string) => void;
  onEdit: (instruction: string) => void;
  onDownload: () => void;
}

export function Edit(p: Props) {
  const [instruction, setInstruction] = useState("");
  const submit = () => {
    if (!instruction.trim() || p.editing) return;
    p.onEdit(instruction.trim());
    setInstruction("");
  };
  const number = (v: Version) => p.versions.indexOf(v) + 1;
  const parent = p.current.parentId ? p.versions.find((v) => v.id === p.current.parentId) : null;

  return (
    <section className="step">
      <h2><span className="num">4</span> Edit and download</h2>
      <div className="edit">
        <div className="preview">
          <img src={p.current.image.src} alt={`Version ${number(p.current)}`} />
        </div>
        <aside>
          <p className="label">Versions</p>
          <div className="versions">
            {p.versions.map((v) => (
              <button
                key={v.id}
                className={`vthumb ${v.id === p.current.id ? "on" : ""}`}
                onClick={() => p.onSelect(v.id)}
                title={v.instruction ?? "Picked map"}
              >
                <img src={v.image.src} alt="" />
                <span>v{number(v)}</span>
              </button>
            ))}
          </div>
          <p className="hint">
            v{number(p.current)}: {p.current.instruction ? `“${p.current.instruction}”` : "the picked map"}
            {parent && ` (from v${number(parent)})`}
          </p>

          <textarea
            rows={3}
            placeholder="Describe a change, e.g. add a dumpster in the alley"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            }}
          />
          <button className="chip" disabled={!instruction.trim() || p.editing || !p.canCall} onClick={submit}>
            {p.editing ? <>Editing… <Elapsed /></> : `Apply edit to v${number(p.current)}`}
          </button>
          {p.editError && <p className="error">{p.editError}</p>}

          <hr />
          <p className="hint">
            {p.current.image.width} × {p.current.image.height} px · {p.current.image.pxPerSquare} px per square
          </p>
          <button className="primary" onClick={p.onDownload}>⬇ Download PNG</button>
        </aside>
      </div>
    </section>
  );
}
