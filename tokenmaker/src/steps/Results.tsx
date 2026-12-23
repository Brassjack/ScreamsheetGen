import { Elapsed } from "../Elapsed";
import type { Tile } from "../state";

interface Props {
  tiles: Tile[];
  /** The picture currently picked, highlighted. */
  pickedImageId: string | null;
  busy: boolean;
  canCall: boolean;
  onPick: (index: number) => void;
  onRetry: (index: number) => void;
  onNewBatch: () => void;
}

export function Results(p: Props) {
  return (
    <section className="step">
      <h2><span className="num">2</span> Pick a picture</h2>
      <div className="tiles">
        {p.tiles.map((t, i) => (
          <figure key={i} className={`tile ${t.image && t.image.imageId === p.pickedImageId ? "picked" : ""}`}>
            {t.image ? (
              <button className="imgbtn" onClick={() => p.onPick(i)} title="Use this picture">
                <img src={t.image.src} alt={t.caption} />
              </button>
            ) : t.loading ? (
              <div className="placeholder">Drawing… <Elapsed /></div>
            ) : (
              <div className="placeholder error">
                <p>{t.error ?? "Failed."}</p>
                <button className="chip" disabled={!p.canCall || p.busy} onClick={() => p.onRetry(i)}>Retry</button>
              </div>
            )}
            <figcaption>{t.caption}</figcaption>
          </figure>
        ))}
      </div>
      <button className="chip" disabled={p.busy || !p.canCall} onClick={p.onNewBatch}>↻ New batch</button>
    </section>
  );
}
