import { useEffect, useRef, useState } from "react";
import { renderTreated, type ImageMode } from "../image/halftone";
import type { StoryImage } from "../types";

interface Props {
  image: StoryImage;
  mode: ImageMode;
  onRegenerate: (prompt: string) => void;
  onUpload: (file: File) => void;
  onRemove: () => void;
  caption?: string;
}

export function ImagePanel({ image, mode, onRegenerate, onUpload, onRemove }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(image.prompt);

  useEffect(() => setDraft(image.prompt), [image.prompt]);

  useEffect(() => {
    if (!image.src || !canvas.current) return;
    const img = new Image();
    img.onload = () => canvas.current && renderTreated(img, canvas.current, mode);
    img.src = image.src;
  }, [image.src, mode]);

  return (
    <figure className={`story-image mode-${mode}`}>
      {image.src ? (
        <canvas ref={canvas} />
      ) : (
        <div className="image-placeholder">
          {image.status === "loading" ? (
            <span className="blink">GENERATING IMAGE…</span>
          ) : image.status === "error" ? (
            <span className="err">{image.error ?? "Image failed"}</span>
          ) : (
            <span>NO IMAGE</span>
          )}
        </div>
      )}

      <div className="image-tools no-export">
        <button disabled={image.status === "loading"} onClick={() => onRegenerate(image.prompt)} title="Generate again from the prompt">
          {image.src ? "↻ Regenerate" : "Generate"}
        </button>
        <button onClick={() => setEditing((e) => !e)}>✎ Prompt</button>
        <button onClick={() => file.current?.click()}>⇪ Upload</button>
        <button onClick={onRemove} title="Remove image slot">✕</button>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUpload(f);
            e.target.value = "";
          }}
        />
      </div>

      {editing && (
        <div className="prompt-editor no-export">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} />
          <button
            onClick={() => {
              setEditing(false);
              onRegenerate(draft);
            }}
          >
            Generate with this prompt
          </button>
        </div>
      )}
    </figure>
  );
}
