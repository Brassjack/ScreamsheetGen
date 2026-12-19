import { Ads, Briefs, Masthead, SectionTabs, SheetField, StoryPanel, Ticker } from "../components/parts";
import { useSheet } from "../components/SheetContext";
import type { Layout } from "../layout/assign";

const num = (n: number) => <div className="big-no">{String(n).padStart(2, "0")}</div>;

/** Concept: hard red/black/white blocks, diagonal cuts, giant numbers. */
export function Redline({ layout }: { layout: Layout }) {
  const { lead, majors, minors, overflow, imageIds } = layout;
  const { sheet } = useSheet();
  let n = 0;
  return (
    <>
      <div className="rail">
        {sheet.activeSection} // NIGHT CITY // 2045 // {sheet.issue}
      </div>
      <header className="mast">
        <Masthead />
        <div className="mast-meta">
          <SheetField field="tagline" className="tagline" />
          <span>
            <SheetField field="date" /> — <SheetField field="price" />
          </span>
        </div>
      </header>
      <SectionTabs />
      {lead && <StoryPanel story={lead} size="lead" showImage={imageIds.has(lead.id)} badge={num(++n)} />}
      <div className="stripe" />
      <div className="lower">
        <div className="col">
          <div className="majors">
            {majors.map((s) => (
              <StoryPanel key={s.id} story={s} size="major" showImage={imageIds.has(s.id)} badge={num(++n)} />
            ))}
          </div>
          <div className="minors">
            {minors.map((s) => (
              <StoryPanel key={s.id} story={s} size="minor" showImage={imageIds.has(s.id)} badge={num(++n)} />
            ))}
          </div>
        </div>
        <div className="side">
          <div className="side-title">FAST FEED</div>
          <Briefs overflow={overflow} />
          <Ads />
        </div>
      </div>
      <Ticker sep="/" />
    </>
  );
}
