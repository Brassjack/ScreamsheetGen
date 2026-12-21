import { useRef } from "react";
import { TEMPLATES, type Paper, type TemplateId } from "../types";

const TEMPLATE_LABEL: Record<TemplateId, string> = {
  hud: "Neon HUD",
  redline: "Redline",
};

interface Props {
  template: TemplateId;
  paper: Paper;
  textModel: string;
  textModels: { id: string; name: string }[];
  onTextModel: (m: string) => void;
  imageModel: string;
  imageModels: { id: string; name: string }[];
  overflowing: boolean;
  onTemplate: (t: TemplateId) => void;
  onPaper: (p: Paper) => void;
  onImageModel: (m: string) => void;
  onPrint: () => void;
  onPng: () => void;
  onSave: () => void;
  onLoad: (f: File) => void;
  onAddStory: () => void;
  onReset: () => void;
}

function ModelSelect(p: { label: string; value: string; models: { id: string }[]; onChange: (m: string) => void }) {
  return (
    <label>
      {p.label}
      <select value={p.value} onChange={(e) => p.onChange(e.target.value)}>
        {!p.models.some((m) => m.id === p.value) && <option value={p.value}>{p.value}</option>}
        {p.models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.id}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Toolbar(p: Props) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <section className="panel">
      <h2>Sheet</h2>
      <label>
        Template
        <select value={p.template} onChange={(e) => p.onTemplate(e.target.value as TemplateId)}>
          {TEMPLATES.map((t) => (
            <option key={t} value={t}>
              {TEMPLATE_LABEL[t]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Paper
        <select value={p.paper} onChange={(e) => p.onPaper(e.target.value as Paper)}>
          <option value="letter">US Letter</option>
          <option value="a4">A4</option>
        </select>
      </label>
      <ModelSelect label="Text model" value={p.textModel} models={p.textModels} onChange={p.onTextModel} />
      <ModelSelect label="Image model" value={p.imageModel} models={p.imageModels} onChange={p.onImageModel} />
      {p.overflowing && <p className="warn">Content runs past the bottom of the page and will be cut off. Trim copy or move stories down a tier.</p>}
      <div className="buttons">
        <button onClick={p.onAddStory}>+ Story</button>
        <button onClick={p.onPrint}>Print / PDF</button>
        <button onClick={p.onPng}>Export PNG</button>
        <button onClick={p.onSave}>Save JSON</button>
        <button onClick={() => file.current?.click()}>Load JSON</button>
        <button onClick={p.onReset} className="danger">Reset</button>
        <input
          ref={file}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onLoad(f);
            e.target.value = "";
          }}
        />
      </div>
    </section>
  );
}
