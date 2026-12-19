import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { api, type Health } from "./api";
import { HeadlineInput } from "./components/HeadlineInput";
import { Sheet } from "./components/Sheet";
import { SheetContext, type SheetCtx } from "./components/SheetContext";
import { Toolbar } from "./components/Toolbar";
import { exportPng, saveJson } from "./export";
import { assign, SPECS } from "./layout/assign";
import { applyGenerated, loadSaved, migrate, reducer, sampleSheet, save } from "./state";
import type { Tone } from "./types";

const MODEL_KEY = "cpred-screamsheet:image-model";
const TEXT_MODEL_KEY = "cpred-screamsheet:text-model";

export function App() {
  const [sheet, dispatch] = useReducer(reducer, null, () => loadSaved() ?? sampleSheet());
  const latest = useRef(sheet);
  latest.current = sheet;
  const sheetEl = useRef<HTMLDivElement>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [health, setHealth] = useState<Health | null>(null);
  const [textModels, setTextModels] = useState<{ id: string; name: string }[]>([]);
  const [textModel, setTextModel] = useState(() => localStorage.getItem(TEXT_MODEL_KEY) ?? "");
  const [imageModels, setImageModels] = useState<{ id: string; name: string }[]>([]);
  const [imageModel, setImageModel] = useState(() => localStorage.getItem(MODEL_KEY) ?? "");

  useEffect(() => {
    api
      .health()
      .then((h) => {
        setHealth(h);
        setImageModel((m) => m || h.imageModel);
        setTextModel((m) => m || h.textModel);
        if (h.openrouter) {
          api.imageModels().then((r) => setImageModels(r.models)).catch(() => {});
          api.textModels().then((r) => setTextModels(r.models)).catch(() => {});
        }
      })
      .catch(() => setError("API server isn't running. Start it with `npm run dev`."));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => save(sheet), 300);
    return () => clearTimeout(t);
  }, [sheet]);

  useEffect(() => {
    if (imageModel) localStorage.setItem(MODEL_KEY, imageModel);
  }, [imageModel]);

  useEffect(() => {
    if (textModel) localStorage.setItem(TEXT_MODEL_KEY, textModel);
  }, [textModel]);

  const regenerateImage = useCallback(
    async (id: string, prompt: string) => {
      dispatch({ type: "storyImage", id, patch: { prompt, status: "loading", error: undefined } });
      try {
        const { src } = await api.image({ prompt, style: latest.current.template, model: imageModel || undefined });
        dispatch({ type: "storyImage", id, patch: { src, status: "done" } });
      } catch (e) {
        dispatch({ type: "storyImage", id, patch: { status: "error", error: (e as Error).message } });
      }
    },
    [imageModel],
  );

  const uploadImage = useCallback(async (id: string, file: File) => {
    dispatch({ type: "storyImage", id, patch: { status: "loading", error: undefined } });
    try {
      const { src } = await api.upload(file);
      dispatch({ type: "storyImage", id, patch: { src, status: "done" } });
    } catch (e) {
      dispatch({ type: "storyImage", id, patch: { status: "error", error: (e as Error).message } });
    }
  }, []);

  const generate = async (headlines: string[], tone: Tone, masthead: string) => {
    setBusy(true);
    setError(null);
    try {
      const gen = await api.generate({ headlines, tone, masthead: masthead || undefined, model: textModel || undefined });
      const next = applyGenerated(latest.current, headlines, gen, tone);
      dispatch({ type: "load", sheet: next });
      // Only pay for images the current template will actually show.
      if (health?.openrouter) {
        const { imageIds } = assign(next.stories, SPECS[next.template]);
        for (const s of next.stories) if (s.image && imageIds.has(s.id)) regenerateImage(s.id, s.image.prompt);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const ctx: SheetCtx = useMemo(() => ({ sheet, dispatch, regenerateImage, uploadImage }), [sheet, regenerateImage, uploadImage]);

  const disabledReason =
    health && !health.openrouter ? "OPENROUTER_API_KEY isn't set in .env, so generation is off. You can still edit by hand and upload images." : undefined;

  return (
    <SheetContext.Provider value={ctx}>
      <style>{`@page { size: ${sheet.paper === "a4" ? "A4" : "letter"}; margin: 0; }`}</style>
      <div className="app">
        <aside className="controls no-print">
          <h1 className="app-title">Screamsheet Generator</h1>
          <HeadlineInput
            initial={sheet.stories.map((s) => s.headline)}
            tone={sheet.tone}
            busy={busy}
            error={error}
            disabledReason={disabledReason}
            onGenerate={generate}
          />
          <Toolbar
            template={sheet.template}
            paper={sheet.paper}
            textModel={textModel}
            textModels={textModels}
            onTextModel={setTextModel}
            imageModel={imageModel}
            imageModels={imageModels}
            overflowing={overflowing}
            onTemplate={(template) => dispatch({ type: "sheet", patch: { template } })}
            onPaper={(paper) => dispatch({ type: "sheet", patch: { paper } })}
            onImageModel={setImageModel}
            onPrint={() => {
              (document.activeElement as HTMLElement | null)?.blur();
              setTimeout(() => window.print(), 50);
            }}
            onPng={() => {
              (document.activeElement as HTMLElement | null)?.blur();
              // Let the blur commit before capturing.
              setTimeout(() => {
                if (sheetEl.current) exportPng(sheetEl.current, latest.current).catch((e) => setError(`PNG export failed: ${e.message}`));
              }, 50);
            }}
            onSave={() => saveJson(sheet)}
            onLoad={async (f) => {
              try {
                dispatch({ type: "load", sheet: migrate(JSON.parse(await f.text())) });
              } catch (e) {
                setError(`Couldn't load file: ${(e as Error).message}`);
              }
            }}
            onAddStory={() => dispatch({ type: "addStory" })}
            onReset={() => {
              if (confirm("Replace this sheet with the sample? Unsaved work is lost.")) dispatch({ type: "load", sheet: sampleSheet() });
            }}
          />
        </aside>
        <div className="canvas">
          <Sheet ref={sheetEl} sheet={sheet} onOverflow={setOverflowing} />
        </div>
      </div>
    </SheetContext.Provider>
  );
}
