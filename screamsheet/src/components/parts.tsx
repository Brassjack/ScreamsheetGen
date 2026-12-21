import type { ReactNode } from "react";
import { MODE_FOR } from "../image/halftone";
import { PRIORITIES, SECTIONS, type Story } from "../types";
import { BodyText, EditableText } from "./EditableText";
import { ImagePanel } from "./ImagePanel";
import { useSheet } from "./SheetContext";

export type Size = "lead" | "major" | "minor";

interface StoryProps {
  story: Story;
  size: Size;
  showImage: boolean;
  className?: string;
  /** Decoration rendered first inside the story (e.g. an item number). */
  badge?: ReactNode;
}

export function StoryPanel({ story, size, showImage, className = "", badge }: StoryProps) {
  const { sheet, dispatch, regenerateImage, uploadImage } = useSheet();
  const set = (patch: Partial<Story>) => dispatch({ type: "story", id: story.id, patch });

  const image =
    showImage && story.image ? (
      <ImagePanel
        image={story.image}
        mode={MODE_FOR[sheet.template]}
        onRegenerate={(p) => regenerateImage(story.id, p)}
        onUpload={(f) => uploadImage(story.id, f)}
        onRemove={() => dispatch({ type: "storyImage", id: story.id, patch: null })}
      />
    ) : null;

  return (
    <article className={`story size-${size} sec-${story.section} ${className}`}>
      <div className="story-tools no-export">
        <select value={story.priority} onChange={(e) => set({ priority: e.target.value as Story["priority"] })} title="Priority">
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select value={story.section} onChange={(e) => set({ section: e.target.value as Story["section"] })} title="Section">
          {SECTIONS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button title="Earlier in its tier" onClick={() => dispatch({ type: "moveStory", id: story.id, dir: -1 })}>↑</button>
        <button title="Later in its tier" onClick={() => dispatch({ type: "moveStory", id: story.id, dir: 1 })}>↓</button>
        {!story.image && (
          <button title="Add an image slot" onClick={() => dispatch({ type: "storyImage", id: story.id, patch: { prompt: story.headline } })}>
            + img
          </button>
        )}
        <button title="Delete story" onClick={() => dispatch({ type: "removeStory", id: story.id })}>✕</button>
      </div>

      {badge}
      <EditableText className="kicker" value={story.kicker} onChange={(kicker) => set({ kicker })} placeholder="KICKER" />
      <EditableText as="h2" className="headline" value={story.headline} onChange={(h) => set({ headline: h })} />
      <EditableText as="p" className="subhead" value={story.subhead} onChange={(subhead) => set({ subhead })} placeholder="Subhead" />
      {image}
      <div className="meta">
        <EditableText className="dateline" value={story.dateline} onChange={(dateline) => set({ dateline })} placeholder="DATELINE" />
        <EditableText className="byline" value={story.byline} onChange={(byline) => set({ byline })} placeholder="By …" />
      </div>
      <BodyText value={story.body} onChange={(body) => set({ body })} />
    </article>
  );
}

export function Masthead({ className = "" }: { className?: string }) {
  const { sheet, dispatch } = useSheet();
  return (
    <EditableText
      as="h1"
      className={`masthead-title ${className}`}
      value={sheet.masthead}
      onChange={(masthead) => dispatch({ type: "sheet", patch: { masthead } })}
    />
  );
}

export function SheetField({ field, className = "", placeholder }: { field: "tagline" | "issue" | "date" | "price"; className?: string; placeholder?: string }) {
  const { sheet, dispatch } = useSheet();
  return (
    <EditableText
      className={className}
      value={sheet[field]}
      placeholder={placeholder ?? field}
      onChange={(v) => dispatch({ type: "sheet", patch: { [field]: v } })}
    />
  );
}

export function SectionTabs({ format = (s) => s, className = "" }: { format?: (s: string, active: boolean) => ReactNode; className?: string }) {
  const { sheet, dispatch } = useSheet();
  return (
    <nav className={`sections ${className}`}>
      {SECTIONS.map((s) => (
        <span
          key={s}
          className={s === sheet.activeSection ? "active" : ""}
          onClick={() => dispatch({ type: "sheet", patch: { activeSection: s } })}
          title="Set active section"
        >
          {format(s, s === sheet.activeSection)}
        </span>
      ))}
    </nav>
  );
}

/** Briefs plus any stories that didn't fit the template (as headline-only items). */
export function Briefs({ overflow, className = "", bullet }: { overflow: Story[]; className?: string; bullet?: ReactNode }) {
  const { sheet, dispatch } = useSheet();
  return (
    <ul className={`briefs ${className}`}>
      {overflow.map((s) => (
        <li key={s.id} className="overflow" title="Didn't fit this template: shown as a brief">
          {bullet}
          <EditableText value={s.headline} onChange={(headline) => dispatch({ type: "story", id: s.id, patch: { headline } })} />
        </li>
      ))}
      {sheet.briefs.map((b) => (
        <li key={b.id}>
          {bullet}
          <EditableText value={b.headline} onChange={(headline) => (headline ? dispatch({ type: "brief", id: b.id, patch: { headline } }) : dispatch({ type: "removeBrief", id: b.id }))} />
        </li>
      ))}
      <li className="no-export add">
        <button onClick={() => dispatch({ type: "addBrief" })}>+ brief</button>
      </li>
    </ul>
  );
}

export function Ads({ className = "", label }: { className?: string; label?: string }) {
  const { sheet, dispatch } = useSheet();
  return (
    <>
      {sheet.ads.map((ad) => (
        <div key={ad.id} className={`ad ${className}`}>
          {label && <div className="ad-label">{label}</div>}
          <EditableText className="ad-brand" value={ad.brand} onChange={(brand) => dispatch({ type: "ad", id: ad.id, patch: { brand } })} />
          <EditableText className="ad-tagline" value={ad.tagline} onChange={(tagline) => dispatch({ type: "ad", id: ad.id, patch: { tagline } })} />
        </div>
      ))}
    </>
  );
}

export function Ticker({ className = "", sep = "◆" }: { className?: string; sep?: string }) {
  const { sheet, dispatch } = useSheet();
  return (
    <div className={`ticker ${className}`}>
      {sheet.ticker.map((t, i) => (
        <span key={i}>
          {i > 0 && <span className="sep">{sep}</span>}
          <EditableText value={t} onChange={(text) => dispatch({ type: "ticker", index: i, text })} />
        </span>
      ))}
    </div>
  );
}
