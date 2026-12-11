// Pages that should stay out of search results (QA, embeds, unknown addresses) get a robots noindex tag at run time.
// Cloudflare serves the home page's HTML for every unknown path (the app's router takes over), so without this a typo
// URL or an embed would look to Google like another copy of the home page.
import { useEffect } from "react";

export function useNoindex(on = true) {
  useEffect(() => {
    if (!on) return;
    const m = document.createElement("meta");
    m.name = "robots"; m.content = "noindex, follow"; m.dataset.cr = "noindex";
    document.querySelectorAll('meta[name="robots"]').forEach((x) => x.remove());
    document.head.appendChild(m);
    return () => { m.remove(); };
  }, [on]);
}

export function NoIndex() { useNoindex(); return null; }
