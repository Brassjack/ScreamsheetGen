import { forwardRef, useLayoutEffect, useRef } from "react";
import { assign, SPECS } from "../layout/assign";
import { Hud } from "../templates/Hud";
import { Redline } from "../templates/Redline";
import type { Sheet as SheetT } from "../types";

const TEMPLATES = { hud: Hud, redline: Redline };

interface Props {
  sheet: SheetT;
  onOverflow: (overflowing: boolean) => void;
}

export const Sheet = forwardRef<HTMLDivElement, Props>(function Sheet({ sheet, onOverflow }, ref) {
  const inner = useRef<HTMLDivElement | null>(null);
  const layout = assign(sheet.stories, SPECS[sheet.template]);
  const Template = TEMPLATES[sheet.template];

  // Warn when content runs past the bottom of the page (it gets clipped in print).
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const check = () => onOverflow(el.scrollHeight > el.clientHeight + 2);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => ro.disconnect();
  });

  return (
    <div
      ref={(el) => {
        inner.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      className={`sheet tpl-${sheet.template} paper-${sheet.paper}`}
    >
      <Template layout={layout} />
    </div>
  );
});
