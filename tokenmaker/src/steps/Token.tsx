import { useEffect, useRef, useState, type PointerEvent } from "react";
import { saveBlob } from "../api";
import { drawToken, type TokenLook } from "../drawToken";
import { STYLE } from "../style";
import { MIN_CROP, SHAPES, TOKEN_PX, clampCrop, panCrop, type Crop } from "../token";
import type { StoredImage } from "../types";

/** About one square on a 20×15 map from mapmaker. */
const MAP_PX = 76;

interface Props {
  image: StoredImage;
  crop: Crop;
  look: TokenLook;
  filename: string;
  onCrop: (crop: Crop) => void;
  onLook: (look: TokenLook) => void;
  onReset: () => void;
}

export function Token(p: Props) {
  const big = useRef<HTMLCanvasElement>(null);
  const small = useRef<HTMLCanvasElement>(null);
  // Moves are measured from the start of the drag: they can arrive faster than the crop re-renders.
  const drag = useRef<{ x: number; y: number; crop: Crop } | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { width, height } = p.image;

  useEffect(() => {
    let live = true;
    const el = new Image();
    el.onload = () => live && (setImg(el), setError(null));
    el.onerror = () => live && (setImg(null), setError("That picture is no longer on disk."));
    el.src = p.image.src;
    return () => {
      live = false;
    };
  }, [p.image.src]);

  useEffect(() => {
    if (!img || !big.current || !small.current) return;
    drawToken(big.current, img, p.crop, p.look, TOKEN_PX);
    drawToken(small.current, img, p.crop, p.look, MAP_PX * 2); // 2x for sharp screens
  }, [img, p.crop, p.look]);

  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const side = e.currentTarget.getBoundingClientRect().width;
    const dx = (e.clientX - drag.current.x) / side;
    const dy = (e.clientY - drag.current.y) / side;
    p.onCrop(panCrop(drag.current.crop, dx, dy, width, height));
  };

  const download = () => {
    big.current?.toBlob((blob) => (blob ? saveBlob(blob, p.filename) : setError("Couldn't make the PNG.")), "image/png");
  };

  return (
    <section className="step">
      <h2><span className="num">4</span> Token</h2>
      <div className="token">
        <canvas
          ref={big}
          className="tokenbig"
          aria-label="Token preview. Drag to move the picture."
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, crop: p.crop };
          }}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        />
        <div className="onmap">
          <canvas ref={small} style={{ width: MAP_PX, height: MAP_PX }} aria-label="Token at map size" />
          <span className="hint">On a map</span>
        </div>
        <aside>
          <label>
            <span className="label">Zoom</span>
            <input
              type="range"
              min={0}
              max={1 - MIN_CROP}
              step={0.005}
              value={1 - p.crop.size}
              onChange={(e) => p.onCrop(clampCrop({ ...p.crop, size: 1 - Number(e.target.value) }, width, height))}
            />
          </label>
          <p className="hint">Drag the token to move the picture. <button className="link" onClick={p.onReset}>Reset</button></p>
          <span className="label">Shape</span>
          <div className="chips">
            {SHAPES.map((s) => (
              <button key={s} className={`chip ${p.look.shape === s ? "on" : ""}`} aria-pressed={p.look.shape === s} onClick={() => p.onLook({ ...p.look, shape: s })}>
                {s[0].toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
          <span className="label">Ring colour</span>
          <div className="chips">
            {STYLE.ring.colours.map((c) => (
              <button key={c} className={`swatch ${p.look.colour === c ? "on" : ""}`} style={{ background: c }} aria-label={`Ring colour ${c}`} aria-pressed={p.look.colour === c} onClick={() => p.onLook({ ...p.look, colour: c })} />
            ))}
            <input type="color" aria-label="Custom ring colour" value={p.look.colour} onChange={(e) => p.onLook({ ...p.look, colour: e.target.value })} />
          </div>
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={!img} onClick={download}>Download token</button>
          <p className="hint">{TOKEN_PX} × {TOKEN_PX} px, transparent background</p>
        </aside>
      </div>
    </section>
  );
}
