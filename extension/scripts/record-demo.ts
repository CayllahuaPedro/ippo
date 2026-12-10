// Records assets/demo.gif for extension/README.md: a Japanese article before and after "Anotar página".
// Usage: bun run build && tsx scripts/record-demo.ts [article url]
// Frames go to a temp directory; only the GIF is written to assets/.
// dual-subs.gif is recorded by hand: YouTube refuses to play videos in a Playwright-driven browser.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Locator, type Page } from 'playwright';

const ROOT = resolve(import.meta.dirname, '..');
const EXTENSION_DIR = join(ROOT, '.output/chrome-mv3');
const ASSETS_DIR = join(ROOT, 'assets');
const VIEWPORT = { width: 1280, height: 720 };
const FPS = 10;
const FRAME_MS = 1000 / FPS;
const GIF_WIDTH = 960;
const MAX_GIF_BYTES = 5 * 1024 * 1024;
// A Japanese article without its own furigana, so the page shows only Ippo's annotation.
// The mobile skin keeps the text in one wide column.
const DEFAULT_ARTICLE = 'https://ja.m.wikipedia.org/wiki/%E5%AF%8C%E5%A3%AB%E5%B1%B1';
const ARTICLE_TEXT = '#mw-content-text p';

class FrameRecorder {
  private count = 0;
  constructor(private readonly dir: string) {}

  get frames(): number {
    return this.count;
  }

  async capture(page: Page, durationMs: number): Promise<void> {
    const end = Date.now() + durationMs;
    while (Date.now() < end) {
      const started = Date.now();
      const file = join(this.dir, `frame-${String(this.count).padStart(5, '0')}.png`);
      await page.screenshot({ path: file });
      this.count += 1;
      const wait = FRAME_MS - (Date.now() - started);
      if (wait > 0) await page.waitForTimeout(wait);
    }
  }
}

async function launch(): Promise<BrowserContext> {
  const profile = mkdtempSync(join(tmpdir(), 'ippo-demo-profile-'));
  return chromium.launchPersistentContext(profile, {
    headless: false,
    viewport: VIEWPORT,
    locale: 'en-US',
    args: [
      `--disable-extensions-except=${EXTENSION_DIR}`,
      `--load-extension=${EXTENSION_DIR}`,
      `--window-size=${VIEWPORT.width},${VIEWPORT.height + 120}`,
          ],
  });
}

async function extensionId(context: BrowserContext): Promise<string> {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  return new URL(worker.url()).host;
}

function toGif(framesDir: string, output: string, overlay?: { image: string; from: number; to: number }): void {
  const palette = join(framesDir, 'palette.png');
  const scale = `fps=${FPS},scale=${GIF_WIDTH}:-1:flags=lanczos`;
  const input = ['-y', '-framerate', String(FPS), '-i', join(framesDir, 'frame-%05d.png')];
  const base = overlay
    ? `[0:v][1:v]overlay=x=W-w-16:y=8:enable='between(n,${overlay.from},${overlay.to})',${scale}`
    : `[0:v]${scale}`;
  const extra = overlay ? ['-i', overlay.image] : [];

  execFileSync('ffmpeg', [...input, ...extra, '-filter_complex', `${base},palettegen=stats_mode=diff`, palette], {
    stdio: 'ignore',
  });
  execFileSync(
    'ffmpeg',
    [
      ...input,
      ...extra,
      '-i',
      palette,
      '-filter_complex',
      `${base}[v];[v][${overlay ? 2 : 1}:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
      output,
    ],
    { stdio: 'ignore' },
  );

  const bytes = statSync(output).size;
  console.log(`${output}: ${(bytes / 1024 / 1024).toFixed(2)} MB`);
  if (bytes >= MAX_GIF_BYTES) throw new Error(`${output} is over 5 MB`);
}

async function recordAnnotation(context: BrowserContext, framesDir: string, articleUrl: string): Promise<void> {
  const id = await extensionId(context);
  const article = await context.newPage();
  await article.goto(articleUrl, { waitUntil: 'load' });
  await article.locator(ARTICLE_TEXT).first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await article.mouse.wheel(0, -120);
  await article.waitForTimeout(1_000);

  const popup = await context.newPage();
  await popup.setViewportSize({ width: 280, height: 400 });
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await article.bringToFront();
  const popupImage = join(framesDir, 'popup.png');
  await popup.locator('body').screenshot({ path: popupImage });

  const recorder = new FrameRecorder(framesDir);
  await recorder.capture(article, 2_500);
  const popupFrom = recorder.frames;
  await recorder.capture(article, 1_200);

  // The real popup button, clicked while the article stays the active tab it sends to.
  await popup.click('#parse');
  await article.locator('.mjp-token').first().waitFor({ timeout: 60_000 });
  const popupTo = recorder.frames;
  await recorder.capture(article, 3_000);

  const word = article.locator(`${ARTICLE_TEXT} .mjp-token[data-mjp-reading]`).filter({ hasText: /\p{Script=Han}{2,}/u });
  const target = await firstInViewport(word);
  const box = (await target.boundingBox())!;
  await article.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await target.click();
  await article.waitForFunction(() => {
    const host = document.querySelector('.mjp-popup-host');
    return (host?.shadowRoot?.textContent?.trim().length ?? 0) > 0;
  });
  await recorder.capture(article, 4_500);
  await popup.close();

  toGif(framesDir, join(ASSETS_DIR, 'demo.gif'), { image: popupImage, from: popupFrom, to: popupTo });
}

async function firstInViewport(candidates: Locator): Promise<Locator> {
  const count = await candidates.count();
  for (let i = 0; i < count; i += 1) {
    const box = await candidates.nth(i).boundingBox();
    const isLink = await candidates.nth(i).evaluate((el) => el.closest('a') !== null);
    if (box && !isLink && box.y > 200 && box.y < VIEWPORT.height - 300) return candidates.nth(i);
  }
  throw new Error('No annotated kanji word in view');
}

async function main(): Promise<void> {
  const articleUrl = process.argv[2] ?? DEFAULT_ARTICLE;
  mkdirSync(ASSETS_DIR, { recursive: true });

  const context = await launch();
  const framesDir = mkdtempSync(join(tmpdir(), 'ippo-demo-frames-'));
  try {
    await recordAnnotation(context, framesDir, articleUrl);
  } finally {
    await context.close();
    rmSync(framesDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
