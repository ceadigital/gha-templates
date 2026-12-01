#!/usr/bin/env node
/**
 * Generic dual-viewport (1440x900 Desktop & 393x852 Mobile) Playwright + Axe WCAG 2.2 AA verifier.
 * Usage: node scripts/qa-dual-viewport.mjs <url> [output-dir]
 */

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import AxeBuilder from "@axe-core/playwright";

function domAudit({ checkTouchTargets }) {
  const isVisible = (el) => {
    const s = window.getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
  const orphanedInputs = [];
  for (const el of document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), select, textarea')) {
    if (!isVisible(el)) continue;
    const hasLabel = Boolean(
      (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) ||
      el.closest("label") ||
      el.getAttribute("aria-label")?.trim() ||
      el.getAttribute("aria-labelledby")?.trim()
    );
    if (!hasLabel) orphanedInputs.push(el.tagName.toLowerCase());
  }
  const smallTargets = [];
  if (checkTouchTargets) {
    for (const el of document.querySelectorAll('button, a[href], input, select, summary, [role="button"]')) {
      if (!isVisible(el)) continue;
      if (el.tagName === "A" && el.closest("p, li")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 24 || r.height < 24) {
        smallTargets.push({ tag: el.tagName.toLowerCase(), w: Math.round(r.width), h: Math.round(r.height) });
      }
    }
  }
  const brokenImages = [];
  for (const img of document.querySelectorAll("img")) {
    if (!isVisible(img)) continue;
    if (!img.complete || img.naturalWidth === 0) brokenImages.push(img.getAttribute("src") || "img");
  }
  return { overflowPx, orphanedInputs, smallTargets, brokenImages };
}

async function main() {
  const [url, customOut] = process.argv.slice(2);
  if (!url) {
    console.error("Usage: node scripts/qa-dual-viewport.mjs <url> [output-dir]");
    process.exit(1);
  }
  const outDir = path.resolve(customOut || "./.qa-report");
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const results = [];
  let hardFailures = 0;

  try {
    for (const vp of [
      { name: "desktop", width: 1440, height: 900, checkTouchTargets: false },
      { name: "mobile", width: 393, height: 852, checkTouchTargets: true },
    ]) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", (e) => pageErrors.push(String(e)));

      await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
      await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready; });
      await page.waitForTimeout(300);

      await page.screenshot({ path: path.join(outDir, `${vp.name}-fold.png`), fullPage: false });
      await page.screenshot({ path: path.join(outDir, `${vp.name}-full.png`), fullPage: true });

      const dom = await page.evaluate(domAudit, { checkTouchTargets: vp.checkTouchTargets });
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
      const critical = axe.violations.filter((v) => ["critical", "serious"].includes(v.impact));

      const failures = [];
      if (pageErrors.length) failures.push(`${pageErrors.length} pageerror(s)`);
      if (dom.overflowPx > 0) failures.push(`overflow=${dom.overflowPx}px`);
      if (dom.orphanedInputs.length) failures.push(`${dom.orphanedInputs.length} orphaned input(s)`);
      if (dom.smallTargets.length) failures.push(`${dom.smallTargets.length} small touch target(s)`);
      if (dom.brokenImages.length) failures.push(`${dom.brokenImages.length} broken image(s)`);
      if (critical.length) failures.push(`${critical.length} serious/critical WCAG 2.2 AA violation(s)`);

      hardFailures += failures.length;
      results.push({ viewport: vp.name, ...dom, pageErrors, criticalViolations: critical.length, failures });
      await context.close();
    }
  } finally {
    await browser.close();
  }

  fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  process.exit(hardFailures > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
