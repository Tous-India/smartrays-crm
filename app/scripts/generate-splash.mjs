#!/usr/bin/env node
/**
 * Generates the native launch splash logo (client, 14 Dec 2026): the Smartrays
 * logo with the tagline "We Deliver, What we Commit" under it.
 *   node scripts/generate-splash.mjs        (run from app/)
 *
 * Writes android/app/src/main/res/drawable-<density>/bootsplash_logo.png —
 * the one drawable react-native-bootsplash draws everywhere:
 * - Android 12+: the system splash's windowSplashScreenAnimatedIcon
 *   (BootTheme -> Theme.BootSplash, values-v31), on the white
 *   windowSplashScreenBackground (@color/bootsplash_background);
 * - Android 8-11: the layer-list windowBackground (compat_splash_screen),
 *   the same image centred at 288dp on the same white;
 * - and the bootsplash view JS keeps up until RootNavigator hides it, after
 *   which the window is on AppTheme (postBootSplashTheme).
 *
 * The canvas is 288dp square. Android 12+ masks the icon to a centred circle
 * 192dp across, so the logo and the tagline together are kept inside a
 * circle of ~176dp (a margin on every side): checked below, it throws if not.
 *
 * Source: frontend/src/assets/logo-horizontal.png, its dark anti-aliasing
 * fringe cleaned the same way generate-icons.mjs cleans the mark. The tagline
 * is set in Inter Medium (android/app/src/main/res/font) — the app's own font.
 *
 * sharp comes with react-native-bootsplash (its own asset generator uses it).
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.resolve(APP, "../frontend/src/assets/logo-horizontal.png");
const RES = path.join(APP, "android/app/src/main/res");
const FONT = path.join(RES, "font/inter_medium.ttf");

const TAGLINE = "We Deliver, What we Commit"; // = src/constants/brand.constants.js
const TAGLINE_COLOR = "#5b6478"; // = colors.textSecondary

const CANVAS_DP = 288;
const SAFE_DIAMETER_DP = 176; // inside Android 12's 192dp circle, with a margin
const LOGO_WIDTH_DP = 156;
const GAP_DP = 6;
const TAGLINE_SIZE_DP = 10.5;

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

/** The full horizontal logo, its dark fringe dropped, trimmed to its own edges. */
async function cleanLogo() {
  const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const saturation = max === 0 ? 0 : (max - min) / max;
    const nearBlack = max < 60;
    const dullEdge = a < 220 && saturation < 0.5;
    const lightGrey = saturation < 0.12 && max > 110;
    if (nearBlack || dullEdge || lightGrey || a < 40) data[i + 3] = 0;
  }

  const raw = await sharp(data, { raw: info }).png().toBuffer();
  const alpha = await sharp(raw).extractChannel("alpha").blur(0.8).linear(1.3, -30).toBuffer();
  const rgb = await sharp(raw).removeAlpha().toBuffer();
  return sharp(rgb).joinChannel(alpha).trim({ threshold: 1 }).png().toBuffer();
}

async function tagline(scale) {
  // Pango sizes text in points at the given dpi: 72 dpi makes 1pt = 1px.
  const px = TAGLINE_SIZE_DP * scale;
  return sharp({
    text: {
      text: `<span foreground="${TAGLINE_COLOR}" font_desc="Inter Medium ${px}px">${TAGLINE}</span>`,
      fontfile: FONT,
      rgba: true,
      dpi: 72,
    },
  })
    .png()
    .toBuffer();
}

async function main() {
  const logo = await cleanLogo();

  for (const [density, scale] of Object.entries(DENSITIES)) {
    const canvas = Math.round(CANVAS_DP * scale);
    const logoWidth = Math.round(LOGO_WIDTH_DP * scale);
    const logoImage = await sharp(logo).resize({ width: logoWidth }).png().toBuffer();
    const logoHeight = (await sharp(logoImage).metadata()).height;
    const text = await tagline(scale);
    const { width: textWidth, height: textHeight } = await sharp(text).metadata();
    const gap = Math.round(GAP_DP * scale);

    const blockWidth = Math.max(logoWidth, textWidth);
    const blockHeight = logoHeight + gap + textHeight;
    const halfDiagonal = Math.hypot(blockWidth / 2, blockHeight / 2) / scale;
    if (halfDiagonal > SAFE_DIAMETER_DP / 2) {
      throw new Error(`${density}: logo + tagline reach ${halfDiagonal.toFixed(1)}dp from the centre (max ${SAFE_DIAMETER_DP / 2})`);
    }

    const top = Math.round((canvas - blockHeight) / 2);
    const out = path.join(RES, `drawable-${density}`, "bootsplash_logo.png");
    await sharp({ create: { width: canvas, height: canvas, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([
        { input: logoImage, left: Math.round((canvas - logoWidth) / 2), top },
        { input: text, left: Math.round((canvas - textWidth) / 2), top: top + logoHeight + gap },
      ])
      .png({ compressionLevel: 9 })
      .toFile(out);
    console.log(`${density}: ${canvas}px, logo ${logoWidth}x${logoHeight}, tagline ${textWidth}x${textHeight}, reach ${halfDiagonal.toFixed(1)}dp`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
