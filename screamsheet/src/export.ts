import { domToPng } from "modern-screenshot";
import type { Sheet } from "./types";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "screamsheet";

function download(href: string, name: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
}

/** PNG at 2x for VTT handouts. Editor-only controls and placeholders are left out. */
export async function exportPng(el: HTMLElement, sheet: Sheet) {
  el.classList.add("exporting");
  try {
    await document.fonts.ready;
    const url = await domToPng(el, {
      scale: 2,
      filter: (n) => !(n instanceof HTMLElement && n.classList.contains("no-export")),
    });
    download(url, `${slug(sheet.masthead)}.png`);
  } finally {
    el.classList.remove("exporting");
  }
}

export function saveJson(sheet: Sheet) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(sheet, null, 2)], { type: "application/json" }));
  download(url, `${slug(sheet.masthead)}.json`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
