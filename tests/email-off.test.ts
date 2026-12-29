// Cloudflare must not rewrite "chartreuse@0.1.6" in the raw HTML (scripts/email-off.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// @ts-expect-error plain .mjs
import { emailOff } from "../scripts/email-off.mjs";

test("the body is wrapped once, head untouched", () => {
  const out = emailOff('<html><head><title>x</title></head><body class="a"><p>npx chartreuse@0.1.6 add x</p></body></html>');
  assert.equal(out, '<html><head><title>x</title></head><body class="a"><!--email_off--><p>npx chartreuse@0.1.6 add x</p><!--/email_off--></body></html>');
  assert.equal(emailOff(out), out);
  assert.equal(emailOff("no body"), "no body");
});

test("the build runs it after every page is written", () => {
  const build: string = JSON.parse(readFileSync("package.json", "utf8")).scripts.build;
  assert.ok(build.indexOf("email-off.mjs") > build.indexOf("docs:build") && build.indexOf("email-off.mjs") > build.indexOf("npm run pages"));
});
