// The Chartreuse docs: Astro Starlight, served at chartreuse.dev/docs. Static HTML, no server.
// `npm run build` at the repo root runs the site's build, then this one, which writes into ../dist/docs.
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLlmsTxt from "starlight-llms-txt";
import starlightPageActions from "starlight-page-actions";
import { chartCount } from "../scripts/chart-count.ts";

const SITE = process.env.CHARTREUSE_SITE || "https://chartreuse.dev";
const CHART_COUNT = chartCount(); // never type the number (scripts/chart-count.ts)

export default defineConfig({
  site: SITE,
  base: "/docs",
  outDir: "../dist/docs",
  trailingSlash: "ignore",
  telemetry: false,
  integrations: [
    starlight({
      title: "Chartreuse docs",
      description: `How to pick, install, theme and record Chartreuse charts: ${CHART_COUNT} chart types with motion and sound, for people and AI agents. Free and open source (MIT).`,
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/n3n-labs/chartreuse" }],
      editLink: { baseUrl: "https://github.com/n3n-labs/chartreuse/edit/main/site-docs/" },
      lastUpdated: false,
      customCss: ["./src/styles/site.css", "./src/styles/chartreuse.css"],
      // the site's fonts (index.html)
      head: [
        { tag: "link", attrs: { rel: "preconnect", href: "https://fonts.googleapis.com" } },
        { tag: "link", attrs: { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: true } },
        // share cards: the site's image (Starlight already sets twitter:card to summary_large_image)
        { tag: "meta", attrs: { property: "og:image", content: `${SITE}/og.png` } },
        { tag: "meta", attrs: { property: "og:image:width", content: "1200" } },
        { tag: "meta", attrs: { property: "og:image:height", content: "630" } },
        { tag: "meta", attrs: { name: "twitter:image", content: `${SITE}/og.png` } },
        { tag: "link", attrs: { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&family=Hanken+Grotesk:wght@400;500;600;700&family=Geist:wght@400..800&family=Geist+Mono:wght@400;500;600&family=Shantell+Sans:wght@400..700&display=swap" } },
      ],
      // the site's own top bar, footer, hero and light/dark choice in place of Starlight's
      components: { Header: "./src/components/Header.astro", Footer: "./src/components/Footer.astro", Hero: "./src/components/Hero.astro", ThemeProvider: "./src/components/ThemeProvider.astro" },
      expressiveCode: {
        themes: ["github-dark-default", "github-light-default"],
        useStarlightUiThemeColors: false,
        styleOverrides: {
          borderRadius: "12px", borderColor: "var(--line)", codeBackground: "var(--surface)", codeFontFamily: "var(--ui-mono)", uiFontFamily: "var(--ui-font)",
          frames: { frameBoxShadowCssValue: "none", editorTabBarBackground: "var(--raise)", editorActiveTabBackground: "var(--surface)", terminalTitlebarBackground: "var(--raise)", terminalBackground: "var(--surface)", terminalTitlebarBorderBottomColor: "var(--line)", editorTabBarBorderBottomColor: "var(--line)" },
        },
      },
      sidebar: [
        { label: "Start here", items: ["start/introduction", "start/quickstart", "start/pick-a-chart", "start/faq"] },
        { label: "Guides", items: ["guides/your-data", "guides/frameworks", "guides/video", "guides/chart-to-mp4", "guides/no-build", "guides/charts-with-sound", "guides/themes", "guides/studio-and-looks", "guides/callouts", "guides/illustrative-data"] },
        { label: "For agents", items: ["agents", "agents/overview", "agents/choosing-a-chart", "agents/mcp", "agents/skill", "agents/llms-txt", "agents/design-tokens"] },
        { label: "Agent recipes", items: ["agents/recipes/claude-code", "agents/recipes/vercel-ai-sdk", "agents/recipes/langchain-js", "agents/recipes/langgraph"] },
        { label: "Reference", items: ["reference/cli", "reference/mount", "reference/look-format", "reference/meta", "reference/charts", "reference/telemetry"] },
        { label: "Contribute", items: ["contribute/add-a-chart", "contribute/develop"] },
      ],
      plugins: [
        starlightPageActions({ prompt: "Read {url} and help me use Chartreuse with my data.", actions: { chatgpt: true, claude: true, cursor: true, markdown: true } }),
        starlightLlmsTxt({
          projectName: "Chartreuse",
          description: `Chartreuse is an open-source chart library with motion and sound, for people and AI agents: ${CHART_COUNT} chart types grouped by data type, installed as source with a CLI, a shadcn registry, an MCP server and an agent skill. MIT.`,
          details: "Pick by data type first, then the chart. The chart catalogue itself (use/avoid, fields, example data for every chart) is at https://chartreuse.dev/llms-full.txt and https://chartreuse.dev/catalog.json; these files cover how to use the library.",
          promote: ["start/**", "agents/**"],
          demote: ["contribute/**"],
        }),
      ],
    }),
  ],
});
