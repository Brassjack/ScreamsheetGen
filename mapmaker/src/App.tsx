import { useEffect, useRef, useState } from "react";
import { api, downloadImage, type Health, type ModelList, type Models } from "./api";
import { emptySession, loadSession, saveSession, slugify, specFrom, uid, type Session, type Tile } from "./state";
import { Describe } from "./steps/Describe";
import { Edit } from "./steps/Edit";
import { Questions } from "./steps/Questions";
import { Results } from "./steps/Results";
import { NUM_VARIATIONS, type MapSpec, type Version } from "./types";

const pref = (k: string) => localStorage.getItem(`mapmaker.${k}`) ?? "";
const setPref = (k: string, v: string) => localStorage.setItem(`mapmaker.${k}`, v);

function ModelSelect(p: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <label className="select">
      <span className="label">{p.label}</span>
      <select value={p.value} onChange={(e) => p.onChange(e.target.value)}>
        {!p.options.includes(p.value) && <option value={p.value}>{p.value}</option>}
        {p.options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

export function App() {
  const [s, setS] = useState<Session>(loadSession);
  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [textModels, setTextModels] = useState<ModelList | null>(null);
  const [imageModels, setImageModels] = useState<ModelList | null>(null);
  const [qualities, setQualities] = useState<string[]>([]);
  const [textModel, setTextModel] = useState(pref("textModel"));
  const [imageModel, setImageModel] = useState(pref("imageModel"));
  const [quality, setQuality] = useState(pref("quality"));
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const batchId = useRef(0);

  useEffect(() => saveSession(s), [s]);

  useEffect(() => {
    api
      .health()
      .then((h) => {
        setHealth(h);
        if (!pref("textModel")) setTextModel(h.textModel);
        if (!pref("imageModel")) setImageModel(h.imageModel);
        if (!pref("quality")) setQuality(h.imageQuality);
      })
      .catch((e: Error) => setHealthError(`Can't reach the map maker server (${e.message}). Is \`npm run dev\` running?`));
    api.textModels().then(setTextModels).catch(() => {});
    api.imageModels().then(setImageModels).catch(() => {});
  }, []);

  useEffect(() => {
    if (!imageModel) return;
    api.qualities(imageModel).then((q) => setQualities(q.qualities)).catch(() => setQualities([]));
  }, [imageModel]);

  const models = (): Models => ({
    textModel: textModel || undefined,
    imageModel: imageModel || undefined,
    // Only send a quality the chosen model accepts.
    quality: quality && qualities.includes(quality) ? quality : undefined,
  });
  const canCall = Boolean(health?.openrouter);
  const patch = (p: Partial<Session>) => setS((prev) => ({ ...prev, ...p }));
  const setTile = (i: number, t: Partial<Tile>, id: number) =>
    setS((prev) => {
      if (id !== batchId.current || !prev.tiles) return prev; // a newer batch replaced this one
      const tiles = prev.tiles.slice();
      tiles[i] = { ...tiles[i], ...t };
      return { ...prev, tiles };
    });

  async function ask() {
    setAsking(true);
    setAskError(null);
    try {
      const { questions } = await api.questions(
        { description: s.description, squaresW: s.squaresW, squaresH: s.squaresH, openness: s.openness },
        models(),
      );
      patch({ questions, answers: {} });
    } catch (e) {
      setAskError((e as Error).message);
    } finally {
      setAsking(false);
    }
  }

  async function paint(spec: MapSpec, i: number, twist: string, id: number) {
    setTile(i, { loading: true, error: undefined }, id);
    try {
      const { image } = await api.image(spec, twist, models());
      setTile(i, { image, loading: false }, id);
    } catch (e) {
      setTile(i, { loading: false, error: (e as Error).message }, id);
    }
  }

  async function generate() {
    const spec = specFrom(s);
    const id = ++batchId.current;
    setBatchBusy(true);
    setBatchError(null);
    const placeholders: Tile[] = Array.from({ length: NUM_VARIATIONS }, () => ({ caption: "Writing variations…", twist: "", loading: true }));
    patch({ batchSpec: spec, tiles: placeholders });
    try {
      const { variations } = await api.variations(spec, models());
      if (id !== batchId.current) return;
      patch({ tiles: variations.map((v) => ({ caption: v.caption, twist: v.twist, loading: true })) });
      await Promise.all(variations.map((v, i) => paint(spec, i, v.twist, id)));
    } catch (e) {
      if (id === batchId.current) {
        setBatchError((e as Error).message);
        patch({ tiles: null });
      }
    } finally {
      if (id === batchId.current) setBatchBusy(false);
    }
  }

  function pick(i: number) {
    const image = s.tiles?.[i]?.image;
    if (!image) return;
    const v: Version = { id: uid(), parentId: null, image, instruction: null };
    patch({ versions: [v], currentVersionId: v.id });
    setEditError(null);
    setTimeout(() => document.getElementById("edit")?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  async function edit(instruction: string) {
    const base = s.versions.find((v) => v.id === s.currentVersionId);
    if (!base || !s.batchSpec) return;
    setEditing(true);
    setEditError(null);
    try {
      const { image } = await api.edit(s.batchSpec, base.image.imageId, instruction, models());
      const v: Version = { id: uid(), parentId: base.id, image, instruction };
      setS((prev) => ({ ...prev, versions: [...prev.versions, v], currentVersionId: v.id }));
    } catch (e) {
      setEditError((e as Error).message);
    } finally {
      setEditing(false);
    }
  }

  const current = s.versions.find((v) => v.id === s.currentVersionId) ?? null;
  const download = () => {
    if (!current || !s.batchSpec) return;
    const { squaresW, squaresH, description } = s.batchSpec;
    downloadImage(current.image.src, `${slugify(description)}-${squaresW}x${squaresH}.png`).catch((e: Error) =>
      setEditError(`Download failed: ${e.message}`),
    );
  };

  return (
    <div className="app">
      <header>
        <h1>Map Maker <span>// Cyberpunk RED battle maps</span></h1>
        <div className="settings">
          <ModelSelect label="Text model" value={textModel} options={textModels?.models.map((m) => m.id) ?? []} onChange={(v) => { setTextModel(v); setPref("textModel", v); }} />
          <ModelSelect label="Image model" value={imageModel} options={imageModels?.models.map((m) => m.id) ?? []} onChange={(v) => { setImageModel(v); setPref("imageModel", v); }} />
          {qualities.length > 0 && (
            <ModelSelect label="Quality" value={quality} options={qualities} onChange={(v) => { setQuality(v); setPref("quality", v); }} />
          )}
          <button
            className="chip"
            onClick={() => {
              if (confirmReset()) {
                batchId.current++;
                setS((prev) => ({ ...emptySession(), squaresW: prev.squaresW, squaresH: prev.squaresH, openness: prev.openness }));
              }
            }}
          >
            New map
          </button>
        </div>
      </header>

      {healthError && <p className="banner error">{healthError}</p>}
      {health && !health.openrouter && (
        <p className="banner error">Set OPENROUTER_API_KEY in mapmaker/.env and restart the server to generate maps.</p>
      )}

      <Describe
        description={s.description}
        squaresW={s.squaresW}
        squaresH={s.squaresH}
        openness={s.openness}
        busy={asking}
        canCall={canCall}
        onChange={patch}
        onNext={ask}
      />
      {askError && <p className="banner error">{askError}</p>}

      {s.questions && (
        <Questions
          questions={s.questions}
          answers={s.answers}
          busy={batchBusy}
          canCall={canCall}
          onAnswer={(id, answer) => setS((prev) => ({ ...prev, answers: { ...prev.answers, [id]: answer } }))}
          onGenerate={generate}
        />
      )}
      {batchError && <p className="banner error">{batchError}</p>}

      {s.tiles && (
        <Results
          tiles={s.tiles}
          pickedImageId={s.versions[0]?.image.imageId ?? null}
          busy={batchBusy}
          onPick={pick}
          onRetry={(i) => s.batchSpec && s.tiles && paint(s.batchSpec, i, s.tiles[i].twist, batchId.current)}
          onNewBatch={generate}
        />
      )}

      {current && (
        <div id="edit">
          <Edit
            versions={s.versions}
            current={current}
            editing={editing}
            editError={editError}
            canCall={canCall}
            onSelect={(id) => patch({ currentVersionId: id })}
            onEdit={edit}
            onDownload={download}
          />
        </div>
      )}
    </div>
  );
}

// Uses the browser's own confirm box: a plain yes/no before wiping the session.
const confirmReset = () => window.confirm("Start a new map? The current one stays in data/images but leaves this page.");
