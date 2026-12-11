// The US Department of Commerce and its agencies, with how many documents each published in the Federal Register in 2025.
// Federal Register API (Office of the Federal Register, US government work, public domain).
import { writeFileSync } from "node:fs";
const ag = await (await fetch("https://www.federalregister.gov/api/v1/agencies")).json();
const byId = new Map(ag.map((a) => [a.id, a]));
const root = ag.find((a) => a.slug === "commerce-department");
const count = async (slug) => (await (await fetch(`https://www.federalregister.gov/api/v1/documents.json?per_page=1&conditions[agencies][]=${slug}&conditions[publication_date][year]=2025`)).json()).count;
const node = async (a, depth) => ({ name: a.name, short: a.short_name || "", docs: await count(a.slug), children: depth < 2 ? (await Promise.all(a.child_ids.map((id) => byId.get(id)).filter(Boolean).map((c) => node(c, depth + 1)))).filter((c) => c.docs > 0 || c.children?.length).sort((x, y) => y.docs - x.docs) : undefined });
const d = await node(root, 0);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const show = (n, p = "") => { console.log(p + n.name, n.short, n.docs); (n.children || []).forEach((c) => show(c, p + "  ")); }; show(d);
