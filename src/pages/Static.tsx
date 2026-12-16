import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

// Pages that exist only as static HTML built by scripts/pages.ts: /for/<type>/, /guides/…, /compare/, /log/. On a first load the
// app keeps the page's own <main> (read here, before React replaces #root); reached by a link inside the app, it fetches
// the page's HTML and shows its <main>.
const first = { path: location.pathname, html: document.querySelector("#root main.static")?.outerHTML ?? "" };

export function Static() {
  const { pathname } = useLocation();
  const [html, setHtml] = useState(pathname === first.path ? first.html : "");
  useEffect(() => {
    if (pathname === first.path && first.html) { setHtml(first.html); return; }
    let live = true;
    fetch(pathname.endsWith("/") ? pathname : pathname + "/").then((r) => r.text()).then((t) => {
      const m = new DOMParser().parseFromString(t, "text/html").querySelector("#root main.static");
      if (live) setHtml(m ? m.outerHTML : `<main class="wrap page-h"><h1>Not here yet</h1><p>This page is built by <code>npm run build</code>. <a href="/charts">See all charts</a>.</p></main>`);
    }).catch(() => live && setHtml(""));
    return () => { live = false; };
  }, [pathname]);
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
