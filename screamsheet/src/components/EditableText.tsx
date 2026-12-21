import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";

interface Props {
  value: string;
  onChange: (v: string) => void;
  as?: ElementType;
  className?: string;
  placeholder?: string;
  multiline?: boolean;
  /** Custom display when not editing (e.g. body paragraphs). */
  render?: (v: string) => ReactNode;
}

/**
 * Click-to-edit plain text. Single-line fields commit on Enter or blur; Escape cancels.
 * Empty fields show a placeholder that is hidden when printing or exporting.
 */
export function EditableText({ value, onChange, as: Tag = "span", className = "", placeholder = "…", multiline, render }: Props) {
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!editing || !ref.current) return;
    const el = ref.current;
    el.textContent = value;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    // Only on entering edit mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const commit = () => {
    // innerText applies CSS text-transform (uppercase headlines), so only use it where line breaks matter.
    const el = ref.current;
    const text = ((multiline ? el?.innerText : el?.textContent) ?? "").replace(/ /g, " ");
    setEditing(false);
    const next = multiline ? text.replace(/\n{3,}/g, "\n\n").trimEnd() : text.replace(/\s+/g, " ").trim();
    if (next !== value) onChange(next);
  };

  if (editing) {
    return (
      <Tag
        key="edit"
        ref={ref}
        className={`${className} editing`}
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        onBlur={commit}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === "Escape") {
            if (ref.current) ref.current.textContent = value;
            setEditing(false);
          } else if (e.key === "Enter" && (!multiline || e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            commit();
          }
        }}
      />
    );
  }

  const empty = !value.trim();
  return (
    <Tag
      key="view"
      className={`${className} editable${empty ? " is-empty" : ""}`}
      onClick={() => setEditing(true)}
      tabIndex={0}
      onKeyDown={(e: React.KeyboardEvent) => e.key === "Enter" && setEditing(true)}
      title="Click to edit"
    >
      {empty ? <span className="placeholder">{placeholder}</span> : render ? render(value) : value}
    </Tag>
  );
}

/** Article body: paragraphs split on blank lines; empty shows greeked guide lines. */
export function BodyText({ value, onChange, className = "" }: { value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <EditableText
      as="div"
      multiline
      className={`body ${className}`}
      value={value}
      onChange={onChange}
      placeholder="// write copy here"
      render={(v) => v.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}
    />
  );
}
