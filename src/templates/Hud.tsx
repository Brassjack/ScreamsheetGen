import { Ads, Briefs, Masthead, SectionTabs, SheetField, StoryPanel, Ticker } from "../components/parts";
import type { Layout } from "../layout/assign";
import type { Story } from "../types";

const feed = (n: number, s: Story) => (
  <div className="feed-no">
    <span>FEED//{String(n).padStart(2, "0")}</span>
    <span className="feed-sec">{s.section}</span>
  </div>
);

/** Concept: the news as an AR overlay feed. */
export function Hud({ layout }: { layout: Layout }) {
  const { lead, majors, minors, overflow, imageIds } = layout;
  let n = 0;
  return (
    <>
      <header className="mast">
        <div className="mast-top">
          <span className="live">● LIVE</span>
          <SheetField field="date" />
          <SheetField field="issue" />
          <span>SIGNAL ▮▮▮▮▯</span>
        </div>
        <Masthead />
        <SheetField field="tagline" className="tagline" />
      </header>
      <SectionTabs format={(s) => s} />
      <div className="grid">
        <div className="main">
          {lead && <StoryPanel story={lead} size="lead" showImage={imageIds.has(lead.id)} badge={feed(++n, lead)} />}
          <div className="majors">
            {majors.map((s) => (
              <StoryPanel key={s.id} story={s} size="major" showImage={imageIds.has(s.id)} badge={feed(++n, s)} />
            ))}
          </div>
          <div className="minors">
            {minors.map((s) => (
              <StoryPanel key={s.id} story={s} size="minor" showImage={imageIds.has(s.id)} badge={feed(++n, s)} />
            ))}
          </div>
        </div>
        <aside>
          <div className="panel-title">INCOMING</div>
          <Briefs overflow={overflow} bullet={<span className="blip">▸</span>} />
          <div className="panel-title">SPONSORED</div>
          <Ads />
        </aside>
      </div>
      <Ticker sep="▲" />
    </>
  );
}
