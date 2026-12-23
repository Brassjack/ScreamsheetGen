import { useEffect, useRef, useState } from "react";
import { api, downloadImage, type Health } from "./api";
import { emptySession, loadSession, saveSession, slugify, uid, type Session, type Tile } from "./state";
import { Character } from "./steps/Character";
import { Results } from "./steps/Results";
import { Token } from "./steps/Token";
import { Tweak } from "./steps/Tweak";
import { STYLE } from "./style";
import { DEFAULT_CROP, clampCrop, type Crop } from "./token";
import type { CharacterSpec, Version } from "./types";

export function App() {
  const [s, setS] = useState<Session>(loadSession);
  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [inventing, setInventing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  // Replies for an older batch or a cleared character are dropped.
  const batchId = useRef(0);
  const characterId = useRef(0);

  useEffect(() => saveSession(s), [s]);
  useEffect(() => {
    api
      .health()
      .then(setHealth)
      .catch((e: Error) => setHealthError(`Can't reach the token maker server (${e.message}). Is \`npm run dev\` running?`));
  }, []);

  const canCall = Boolean(health?.openrouter);
  const patch = (p: Partial<Session>) => setS((prev) => ({ ...prev, ...p }));
  const setTile = (i: number, t: Partial<Tile>, id: number, cost = 0) =>
    setS((prev) => {
      if (id !== batchId.current || !prev.tiles) return prev;
      return { ...prev, spent: prev.spent + cost, tiles: prev.tiles.map((old, j) => (j === i ? { ...old, ...t } : old)) };
    });

  async function invent() {
    const id = characterId.current;
    setInventing(true);
    setError(null);
    try {
      const { spec } = await api.surprise(s.spec);
      if (id === characterId.current) patch({ spec });
    } catch (e) {
      if (id === characterId.current) setError((e as Error).message);
    } finally {
      setInventing(false);
    }
  }

  async function paint(spec: CharacterSpec, i: number, twist: string, id: number) {
    setTile(i, { loading: true, error: undefined }, id);
    try {
      const { image, cost } = await api.image(spec, twist);
      setTile(i, { image, loading: false }, id, cost);
    } catch (e) {
      setTile(i, { loading: false, error: (e as Error).message }, id);
    }
  }

  async function generate() {
    const { spec, count } = s;
    const id = ++batchId.current;
    setBusy(true);
    setError(null);
    patch({ batchSpec: spec, tiles: Array.from({ length: count }, () => ({ caption: "Planning…", twist: "", loading: true })) });
    try {
      const { takes } = await api.takes(spec, count);
      if (id !== batchId.current) return;
      patch({ tiles: takes.map((t) => ({ ...t, loading: true })) });
      await Promise.all(takes.map((t, i) => paint(spec, i, t.twist, id)));
    } catch (e) {
      if (id === batchId.current) {
        setError((e as Error).message);
        patch({ tiles: null });
      }
    } finally {
      if (id === batchId.current) setBusy(false);
    }
  }

  function pick(i: number) {
    const image = s.tiles?.[i]?.image;
    if (!image) return;
    if (image.imageId !== s.versions[0]?.image.imageId) {
      const v: Version = { id: uid(), parentId: null, image, instruction: null };
      patch({ versions: [v], currentVersionId: v.id, pickedSpec: s.batchSpec, crops: {} });
      setEditError(null);
    }
    setTimeout(() => document.getElementById("picked")?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  const current = s.versions.find((v) => v.id === s.currentVersionId) ?? null;
  const picked = s.pickedSpec;
  const cropOf = (v: Version, spec: CharacterSpec): Crop =>
    s.crops[v.id] ?? clampCrop(DEFAULT_CROP[spec.framing], v.image.width, v.image.height);

  async function edit(instruction: string) {
    if (!current || !picked) return;
    const base = current;
    setEditing(true);
    setEditError(null);
    try {
      const { image, cost } = await api.edit(picked, base.image.imageId, instruction);
      setS((prev) => {
        // A different picture was picked while this was running.
        if (!prev.versions.some((v) => v.id === base.id)) return prev;
        const v: Version = { id: uid(), parentId: base.id, image, instruction };
        // Edits keep the composition, so carry the token crop over.
        const crops = prev.crops[base.id] ? { ...prev.crops, [v.id]: prev.crops[base.id] } : prev.crops;
        return { ...prev, versions: [...prev.versions, v], currentVersionId: v.id, crops, spent: prev.spent + cost };
      });
    } catch (e) {
      setEditError((e as Error).message);
    } finally {
      setEditing(false);
    }
  }

  function reset() {
    // Uses the browser's own confirm box: a plain yes/no before clearing the page.
    if (!window.confirm("Start a new character? The current pictures stay in data/images but leave this page.")) return;
    batchId.current++;
    characterId.current++;
    setBusy(false);
    setError(null);
    setEditError(null);
    setS((prev) => ({ ...emptySession(), count: prev.count, look: prev.look }));
  }

  return (
    <div className="app">
      <header>
        <h1>Token Maker <span>// Cyberpunk RED characters</span></h1>
        <div className="settings">
          {s.spent > 0 && <span className="hint">Pictures so far: ${s.spent.toFixed(2)}</span>}
          <button className="chip" onClick={reset}>New character</button>
        </div>
      </header>

      <div className="stylebar">
        {STYLE.references.map((r) => <img key={r} src={`/api/style/${r}`} alt="" />)}
        <p>
          <span className="label">House style v{STYLE.version}, locked</span>
          <br />
          {STYLE.name}
        </p>
      </div>

      {healthError && <p className="banner error">{healthError}</p>}
      {health && !health.openrouter && (
        <p className="banner error">Set OPENROUTER_API_KEY in tokenmaker/.env and restart the server to make pictures.</p>
      )}

      <Character
        spec={s.spec}
        count={s.count}
        inventing={inventing}
        busy={busy}
        canCall={canCall}
        onChange={(p) => setS((prev) => ({ ...prev, spec: { ...prev.spec, ...p } }))}
        onCount={(count) => patch({ count })}
        onSurprise={invent}
        onGenerate={generate}
      />
      {error && <p className="banner error">{error}</p>}

      {s.tiles && (
        <Results
          tiles={s.tiles}
          pickedImageId={s.versions[0]?.image.imageId ?? null}
          busy={busy}
          canCall={canCall}
          onPick={pick}
          onRetry={(i) => s.batchSpec && s.tiles && paint(s.batchSpec, i, s.tiles[i].twist, batchId.current)}
          onNewBatch={generate}
        />
      )}

      {current && picked && (
        <div id="picked">
          <Tweak
            versions={s.versions}
            current={current}
            editing={editing}
            error={editError}
            canCall={canCall}
            onSelect={(id) => patch({ currentVersionId: id })}
            onEdit={edit}
            onDownload={() =>
              downloadImage(current.image.src, `${slugify(picked)}-portrait.png`).catch((e: Error) => setEditError(`Download failed: ${e.message}`))
            }
          />
          <Token
            image={current.image}
            crop={cropOf(current, picked)}
            look={s.look}
            filename={`${slugify(picked)}-token.png`}
            onCrop={(crop) => setS((prev) => ({ ...prev, crops: { ...prev.crops, [current.id]: crop } }))}
            onLook={(look) => patch({ look })}
            onReset={() =>
              setS((prev) => {
                const { [current.id]: _, ...crops } = prev.crops;
                return { ...prev, crops };
              })
            }
          />
        </div>
      )}
    </div>
  );
}
