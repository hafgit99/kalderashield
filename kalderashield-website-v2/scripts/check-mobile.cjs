#!/usr/bin/env node
'use strict';

/**
 * Mobile layout gate.
 *
 * Two bugs shipped in the first deployment and neither was visible to any
 * existing gate: at 390px the header row was wider than the screen (brand 160px
 * plus theme + language + CTA + menu button 334px in a 350px row), so the menu
 * button sat off-screen; and the comparison tables were 680px wide inside a
 * grid track whose automatic minimum size is its content, so they widened the
 * page instead of scrolling inside their card. Both are invisible to a
 * byte-level check and obvious to a browser.
 *
 * This runs the same browser the E2E job already installs and fails on:
 *   - a document wider than the viewport (horizontal page scroll)
 *   - any element outside the viewport that is not inside a horizontal scroller
 *   - a menu button that is not on screen
 *
 * Usage: node kalderashield-website-v2/scripts/check-mobile.cjs
 * The preview server is started here on port 4192 and stopped afterwards.
 */

const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const PORT = 4192;
const BASE = `http://127.0.0.1:${PORT}`;

const PAGES = ['/', '/urun/', '/guvenlik/', '/eklenti/', '/download/', '/sss/', '/privacy.html', '/tr/', '/ar/', '/ja/'];
const WIDTHS = [320, 375, 390, 768];

let failures = 0;
function fail(message) {
  console.error('  FAIL:', message);
  failures += 1;
}

function startPreview() {
  const child = spawn(process.execPath, [path.join(ROOT, 'preview.cjs')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('preview server timeout')), 8000);
    child.stdout.on('data', (chunk) => {
      if (String(chunk).includes('preview ready')) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error('preview server exited with code ' + code));
    });
  });
}

async function audit(page, pagePath, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(BASE + pagePath, { waitUntil: 'load' });
  await page.waitForTimeout(150);

  const result = await page.evaluate(() => {
    const vw = window.innerWidth;
    const outside = [];

    for (const el of document.querySelectorAll('body *')) {
      const box = el.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) continue;
      if (box.right <= vw + 1 && box.left >= -1) continue;

      // Content wider than its own card is fine when the card scrolls.
      let node = el.parentElement;
      let scrolls = false;
      while (node) {
        const overflowX = getComputedStyle(node).overflowX;
        if (overflowX === 'auto' || overflowX === 'scroll') {
          scrolls = true;
          break;
        }
        node = node.parentElement;
      }
      if (scrolls) continue;

      if (outside.length < 4) {
        outside.push(
          `${el.tagName.toLowerCase()}.${String(el.className || '').split(' ')[0]} ` +
            `[${Math.round(box.left)}..${Math.round(box.right)}] "${(el.textContent || '').trim().slice(0, 30)}"`
        );
      }
    }

    const toggle = document.querySelector('.nav-toggle');
    const toggleBox = toggle ? toggle.getBoundingClientRect() : null;

    return {
      vw,
      scrollWidth: document.documentElement.scrollWidth,
      outside,
      toggleVisible: toggleBox ? toggleBox.right <= vw + 1 && toggleBox.left >= -1 : true,
    };
  });

  if (result.scrollWidth > result.vw + 1) {
    fail(`${pagePath} @${width}px: page is ${result.scrollWidth}px wide (horizontal scroll)`);
  }
  for (const element of result.outside) {
    fail(`${pagePath} @${width}px: element outside the viewport — ${element}`);
  }
  if (!result.toggleVisible) {
    fail(`${pagePath} @${width}px: the menu button is off-screen`);
  }
}

(async () => {
  const preview = await startPreview();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ isMobile: true, hasTouch: true });
    for (const width of WIDTHS) {
      for (const pagePath of PAGES) {
        await audit(page, pagePath, width);
      }
    }
    console.log(
      `check-mobile: ${PAGES.length} pages x ${WIDTHS.length} widths ` +
        `(${WIDTHS.join(', ')}px)`
    );
  } finally {
    await browser.close();
    preview.kill();
  }

  if (failures > 0) {
    console.error(`\nFAILED with ${failures} mobile layout error(s).`);
    process.exit(1);
  }
  console.log('PASS mobile layout: no page overflow, nothing clipped, menu reachable.');
})().catch((error) => {
  console.error('check-mobile crashed:', error);
  process.exit(1);
});
