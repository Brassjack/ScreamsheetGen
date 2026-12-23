import { STYLE } from "./style.ts";
import { corners, cropRect, type Crop, type Shape } from "./token.ts";

export interface TokenLook {
  shape: Shape;
  colour: string;
}

function outline(ctx: CanvasRenderingContext2D, shape: Shape, px: number, inset: number) {
  ctx.beginPath();
  if (shape === "circle") ctx.arc(px / 2, px / 2, px / 2 - inset, 0, Math.PI * 2);
  else corners(shape, px, inset).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** Draw the token: cropped picture, dark band, glowing neon line. Everything outside the shape stays transparent. */
export function drawToken(canvas: HTMLCanvasElement, img: HTMLImageElement, crop: Crop, look: TokenLook, px: number) {
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { sx, sy, side } = cropRect(crop, img.naturalWidth, img.naturalHeight);
  const band = STYLE.ring.width * px;

  ctx.save();
  outline(ctx, look.shape, px, 0);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, side, side, 0, 0, px, px);

  outline(ctx, look.shape, px, band / 2);
  ctx.lineWidth = band;
  ctx.strokeStyle = STYLE.ring.band;
  ctx.stroke();

  outline(ctx, look.shape, px, band * 0.55);
  ctx.lineWidth = band * 0.5;
  ctx.strokeStyle = look.colour;
  ctx.shadowColor = look.colour;
  ctx.shadowBlur = band * 0.9;
  ctx.stroke();

  // A pale core makes the line read as a lit tube.
  ctx.shadowBlur = 0;
  ctx.lineWidth = band * 0.12;
  ctx.strokeStyle = "rgba(255,255,255,.75)";
  ctx.stroke();
  ctx.restore();
}
