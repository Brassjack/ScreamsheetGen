import type { Question } from "../types";

interface Props {
  questions: Question[];
  answers: Record<string, string>;
  busy: boolean;
  canCall: boolean;
  onAnswer: (id: string, answer: string) => void;
  onGenerate: () => void;
}

export function Questions(p: Props) {
  return (
    <section className="step">
      <h2><span className="num">2</span> A few questions</h2>
      {p.questions.length === 0 ? (
        <p className="hint">The text model couldn't come up with questions this time. You can go straight to generating.</p>
      ) : (
        <>
          <p className="hint">All optional. Click an option again to clear it, or type your own.</p>
          {p.questions.map((q) => {
            const answer = p.answers[q.id] ?? "";
            const custom = answer && !q.options.includes(answer) ? answer : "";
            return (
              <div className="question" key={q.id}>
                <p className="qtext">{q.text}</p>
                <div className="row">
                  {q.options.map((o) => (
                    <button key={o} className={`chip ${answer === o ? "on" : ""}`} onClick={() => p.onAnswer(q.id, answer === o ? "" : o)}>
                      {o}
                    </button>
                  ))}
                  <input
                    className={`other ${custom ? "on" : ""}`}
                    placeholder="Other…"
                    value={custom}
                    onChange={(e) => p.onAnswer(q.id, e.target.value)}
                  />
                </div>
              </div>
            );
          })}
        </>
      )}
      <button className="primary" disabled={p.busy || !p.canCall} onClick={p.onGenerate}>
        {p.busy ? "Generating…" : "Generate 4 maps →"}
      </button>
    </section>
  );
}
