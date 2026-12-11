import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import md from "../../docs/design-language.md?raw";
import "./themes.css";
import { AnnotationsDemo } from "../components/AnnotationsDemo";
import { SoundDemo } from "../components/SoundDemo";

// The design language, from the same file agents read (docs/design-language.md), plus a live strip of the current inks.
const inline = (s: string): ReactNode[] => s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((p, i) =>
  p.startsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : p.startsWith("`") ? <code key={i}>{p.slice(1, -1)}</code> : <Fragment key={i}>{p}</Fragment>);

function render(text: string) {
  const out: ReactNode[] = []; let list: string[] = [];
  const flush = () => { if (list.length) out.push(<ul key={out.length}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>); list = []; };
  for (const line of text.split("\n")) {
    if (line.startsWith("- ")) { list.push(line.slice(2)); continue; }
    flush();
    if (line.startsWith("# ")) continue; // the page has its own heading
    if (line.startsWith("## ")) { out.push(<h2 key={out.length}>{line.slice(3)}</h2>); if (line === "## Annotations") out.push(<AnnotationsDemo key={out.length} />); }
    else if (line.trim()) out.push(<p key={out.length}>{inline(line)}</p>);
  }
  flush();
  return out;
}

export function Design() {
  const intro = md.split("\n").find((l) => l && !l.startsWith("#")) ?? "";
  return (
    <main className="wrap">
      <header className="page-h"><h1>Design language</h1><p>{intro}</p></header>
      <div className="cr-demo" aria-label="The current theme's inks, line shades and rest grey">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <figure key={i}><svg width="44" height="56" viewBox="0 0 44 56" aria-hidden="true"><rect x="4" y="4" width="36" height="34" rx="6" fill={`var(--c${i})`} /><line x1="4" y1="48" x2="40" y2="48" stroke={`var(--c${i}-line, var(--c${i}))`} strokeWidth="2" /><circle cx="22" cy="48" r="3" fill={`var(--c${i}-line, var(--c${i}))`} /></svg><figcaption>c{i}</figcaption></figure>
        ))}
        <figure><svg width="44" height="56" viewBox="0 0 44 56" aria-hidden="true"><rect x="4" y="4" width="36" height="34" rx="6" fill="var(--rest)" /></svg><figcaption>rest</figcaption></figure>
        <p className="cr-note" style={{ flexBasis: "100%" }}>Fills use the ink; the line and dot under each use its line shade automatically. Change the look in the <Link to="/studio">Studio</Link> (Style › Theme).</p>
      </div>
      <SoundDemo />
      <article className="cr-design">{render(md.split("\n").slice(md.split("\n").indexOf(intro) + 1).join("\n"))}</article>
    </main>
  );
}
