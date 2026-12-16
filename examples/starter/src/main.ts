// `npm run dev` first runs `chartreuse add bar-race --dir src`, which copies the chart's source into src/chartreuse/.
import "./chartreuse/chartreuse.css";
import { mount } from "./chartreuse/lib/mount";
import render from "./chartreuse/charts/bar-race/index";
import meta from "./chartreuse/charts/bar-race/meta.json";
import rows from "./chartreuse/charts/bar-race/data.json"; // the example data: replace it with your own rows in the same shape

mount(document.getElementById("chart")!, render, { meta, data: rows });
