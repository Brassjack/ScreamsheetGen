import type { Tile } from "../state";
import { Elapsed } from "../Elapsed";

interface Props {
  tiles: Tile[];
  /** The image currently picked for editing, highlighted. */
  pickedImageId: string | null;
  busy: boolean;
  onPick: (index: number) => void;
  onRetry: (index: number) => void;
  onNewBatch: () => void;
}

export function Results(p: Props) {
  return (
    <section className="step">
      <h2><span className="num">3</span> Pick a map</h2>
      <div className="tiles">
        {p.tiles.map((t, i) => (
          <figure key={i} className={`tile ${t.image && t.image.imageId === p.pickedImageId ? "picked" : ""}`}>
            {t.image ? (
              <button className="imgbtn" onClick={() => p.onPick(i)} title="Use this map">
                <img src={t.image.src} alt={t.caption} />
              </button>
            ) : t.loading ? (
              <div className="placeholder">
                Painting… <Elapsed />
              </div>
            ) : (
              <div className="placeholder error">
                <p>{t.error ?? "Failed."}</p>
                <button className="chip" onClick={() => p.onRetry(i)}>Retry</button>
              </div>
            )}
            <figcaption>
              <span>{t.caption}</span>
              {t.image && (
                <span className="meta">
                  {t.image.width}×{t.image.height} · {t.image.pxPerSquare} px/sq
                </span>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
      <button className="chip" disabled={p.busy} onClick={p.onNewBatch}>↻ New batch</button>
    </section>
  );
}
