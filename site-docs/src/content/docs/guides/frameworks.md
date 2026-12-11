---
title: React, Vue, Svelte and plain HTML
description: Mount a Chartreuse chart in any framework, and clean it up when the component goes away.
---

`mount` works on any DOM element and returns a cleanup function, so wiring it into a framework is a few lines.

## React

```tsx
import { useEffect, useRef } from "react";
import "./chartreuse/chartreuse.css";
import { mount } from "./chartreuse/lib/mount";
import render from "./chartreuse/charts/sorted-bars/index";
import meta from "./chartreuse/charts/sorted-bars/meta.json";

export function SalesChart({ rows }: { rows: unknown[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => mount(ref.current!, render, { meta: { ...meta, title: "North sold the most" }, data: rows }), [rows]);
  return <div ref={ref} />;
}
```

In Next.js, mark the component `"use client"`: charts draw in the browser.

## Vue

```vue
<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from "vue";
import "./chartreuse/chartreuse.css";
import { mount } from "./chartreuse/lib/mount";
import render from "./chartreuse/charts/sorted-bars/index";
import meta from "./chartreuse/charts/sorted-bars/meta.json";

const props = defineProps<{ rows: unknown[] }>();
const el = ref<HTMLElement>();
let stop: () => void;
onMounted(() => (stop = mount(el.value!, render, { meta, data: props.rows })));
onBeforeUnmount(() => stop?.());
</script>

<template><div ref="el" /></template>
```

## Svelte

```svelte
<script lang="ts">
  import "./chartreuse/chartreuse.css";
  import { mount } from "./chartreuse/lib/mount";
  import render from "./chartreuse/charts/sorted-bars/index";
  import meta from "./chartreuse/charts/sorted-bars/meta.json";
  let { rows } = $props();
  const chart = (el: HTMLElement) => mount(el, render, { meta, data: rows });
</script>

<div {@attach chart}></div>
```

On Svelte 4, use an action: `use:chart` with `return { destroy: mount(...) }`.

## Plain HTML with a bundler

```html
<div id="chart"></div>
<script type="module">
  import "./chartreuse/chartreuse.css";
  import { mount } from "./chartreuse/lib/mount";
  import render from "./chartreuse/charts/sorted-bars/index";
  import meta from "./chartreuse/charts/sorted-bars/meta.json";
  import data from "./chartreuse/charts/sorted-bars/data.json";
  mount(document.getElementById("chart"), render, { meta, data });
</script>
```

## Light and dark

Charts follow the viewer's system setting. To force one, set `data-theme="dark"` or `data-theme="light"` on `<html>`. See [Themes](/docs/guides/themes/).
