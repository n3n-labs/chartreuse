// A small accessible select (the WAI-ARIA "select-only combobox"): a button that opens a listbox under it.
// Keyboard: ↓/↑ open and move, Home/End, PageUp/PageDown, type a few letters to jump, Enter/Space pick, Esc closes,
// Tab picks the active option and moves on. Options may carry a hint line, a tiny preview and a group heading.
// Used in place of every native <select> on the site (no shadcn here; colours only from tokens, src/components/select.css).
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import "./select.css";

export type SelectOption = { value: string; label: string; hint?: string; preview?: ReactNode; group?: string; disabled?: boolean };

type Props = {
  value: string; options: SelectOption[]; onChange: (v: string) => void;
  id?: string; label?: string; labelledBy?: string; describedBy?: string; className?: string; placeholder?: string;
};

export function Select({ value, options, onChange, id, label, labelledBy, describedBy, className, placeholder = "Choose…" }: Props) {
  const auto = useId().replace(/:/g, ""), base = id ?? `sel-${auto}`, listId = `${base}-list`;
  const [open, setOpen] = useState(false), [active, setActive] = useState(-1), [up, setUp] = useState(false);
  const btn = useRef<HTMLButtonElement>(null), list = useRef<HTMLDivElement>(null), typed = useRef({ s: "", at: 0 });
  const sel = options.findIndex((o) => o.value === value), cur = options[sel];
  const enabled = useMemo(() => options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0), [options]);

  const show = (at = sel) => { setActive(at >= 0 ? at : enabled[0] ?? -1); setOpen(true); };
  const close = (focus = true) => { setOpen(false); if (focus) btn.current?.focus(); };
  const pick = (i: number) => { const o = options[i]; if (!o || o.disabled) return; if (o.value !== value) onChange(o.value); close(); };
  const move = (from: number, by: number) => { if (!enabled.length) return; const k = enabled.indexOf(from);
    const n = k < 0 ? (by > 0 ? 0 : enabled.length - 1) : Math.max(0, Math.min(enabled.length - 1, k + by)); setActive(enabled[n]); };

  // close on a press outside
  useEffect(() => { if (!open) return;
    const on = (e: PointerEvent) => { const t = e.target as Node; if (!btn.current?.contains(t) && !list.current?.contains(t)) close(false); };
    document.addEventListener("pointerdown", on, true); return () => document.removeEventListener("pointerdown", on, true); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // open upwards when there is no room below; keep the active option in view
  useLayoutEffect(() => { if (!open || !btn.current) return; const r = btn.current.getBoundingClientRect();
    setUp(innerHeight - r.bottom < 260 && r.top > innerHeight - r.bottom); }, [open]);
  useLayoutEffect(() => { if (!open) return; list.current?.querySelector<HTMLElement>(`#${CSS.escape(`${base}-o${active}`)}`)?.scrollIntoView({ block: "nearest" }); }, [open, active, base]);

  const onKey = (e: React.KeyboardEvent) => {
    const k = e.key;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(k)) { e.preventDefault(); show(); }
      else if (k === "Home" || k === "End") { e.preventDefault(); show(k === "Home" ? enabled[0] : enabled[enabled.length - 1]); }
      else if (k.length === 1 && /\S/.test(k)) { jump(k, true); }
      return;
    }
    if (k === "ArrowDown" || k === "ArrowUp") { e.preventDefault(); move(active, k === "ArrowDown" ? 1 : -1); }
    else if (k === "PageDown" || k === "PageUp") { e.preventDefault(); move(active, k === "PageDown" ? 8 : -8); }
    else if (k === "Home" || k === "End") { e.preventDefault(); setActive(k === "Home" ? enabled[0] : enabled[enabled.length - 1]); }
    else if (k === "Enter" || k === " ") { e.preventDefault(); pick(active); }
    else if (k === "Escape") { e.preventDefault(); close(); }
    else if (k === "Tab") { pick(active); setOpen(false); }
    else if (k.length === 1 && /\S/.test(k)) jump(k, false);
  };
  // type-ahead: letters typed within half a second build a prefix; the next option that starts with it becomes active
  const jump = (ch: string, closed: boolean) => {
    const t = performance.now(), s = (t - typed.current.at < 500 ? typed.current.s : "") + ch.toLowerCase(); typed.current = { s, at: t };
    const from = closed ? sel : active, order = [...enabled.filter((i) => i > from), ...enabled.filter((i) => i <= from)];
    const hit = order.find((i) => options[i].label.toLowerCase().startsWith(s)) ?? (s.length > 1 ? undefined : order.find((i) => options[i].label.toLowerCase().startsWith(ch.toLowerCase())));
    if (hit == null) return; if (closed) { if (options[hit].value !== value) onChange(options[hit].value); } else setActive(hit);
  };

  let lastGroup: string | undefined;
  return (
    <div className={`cr-sel${open ? " is-open" : ""}${className ? ` ${className}` : ""}`}>
      <button ref={btn} id={base} type="button" role="combobox" className="cr-sel-btn" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${base}-o${active}` : undefined} aria-label={labelledBy ? undefined : label} aria-labelledby={labelledBy}
        aria-describedby={describedBy} onClick={() => (open ? close() : show())} onKeyDown={onKey}>
        {cur?.preview ? <span className="cr-sel-pv" aria-hidden="true">{cur.preview}</span> : null}
        <span className="cr-sel-v">{cur ? cur.label : placeholder}</span>
        <svg className="cr-sel-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <div ref={list} id={listId} role="listbox" tabIndex={-1} className={`cr-sel-list${up ? " up" : ""}`} hidden={!open} aria-labelledby={labelledBy ?? base}>
        {options.map((o, i) => {
          const head = o.group && o.group !== lastGroup ? o.group : null; lastGroup = o.group;
          return [
            head ? <div key={`g-${head}`} className="cr-sel-group" role="presentation">{head}</div> : null,
            <div key={o.value} id={`${base}-o${i}`} role="option" aria-selected={i === sel} aria-disabled={o.disabled || undefined}
              className={`cr-sel-opt${i === active ? " on" : ""}`} onPointerMove={() => !o.disabled && active !== i && setActive(i)}
              onClick={() => pick(i)}>
              {o.preview ? <span className="cr-sel-pv" aria-hidden="true">{o.preview}</span> : null}
              <span className="cr-sel-t"><span>{o.label}</span>{o.hint ? <small>{o.hint}</small> : null}</span>
              {i === sel ? <svg className="cr-sel-tick" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2 5 8.6 9.5 3.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
            </div>,
          ];
        })}
      </div>
    </div>
  );
}
