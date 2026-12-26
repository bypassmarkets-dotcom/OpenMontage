import { cancelRender, continueRender, delayRender } from "remotion";

import kanit300Url from "../fonts/Kanit-300-thai.woff2";
import kanit400Url from "../fonts/Kanit-400-thai.woff2";
import kanit500Url from "../fonts/Kanit-500-thai.woff2";
import kanit600Url from "../fonts/Kanit-600-thai.woff2";
import kanit700Url from "../fonts/Kanit-700-thai.woff2";
import kanit800Url from "../fonts/Kanit-800-thai.woff2";
import kanit900Url from "../fonts/Kanit-900-thai.woff2";
import playfairItalicUrl from "../fonts/PlayfairDisplay-Italic-latin.woff2";
import playfairUrl from "../fonts/PlayfairDisplay-latin.woff2";
import sarabun300Url from "../fonts/Sarabun-300-thai.woff2";
import sarabun400Url from "../fonts/Sarabun-400-thai.woff2";
import sarabun500Url from "../fonts/Sarabun-500-thai.woff2";
import sarabun600Url from "../fonts/Sarabun-600-thai.woff2";
import sarabun700Url from "../fonts/Sarabun-700-thai.woff2";
import sarabun800Url from "../fonts/Sarabun-800-thai.woff2";
import spaceGroteskUrl from "../fonts/SpaceGrotesk-latin.woff2";

/**
 * Fonts bundled with the compositions instead of fetched from Google Fonts at
 * render time, so a render needs no network and a flaky connection cannot fail
 * it. The files are the exact latin woff2 files @remotion/google-fonts
 * requested (Space Grotesk v22, Playfair Display v40; SIL OFL 1.1, licences in
 * ../fonts), registered the same way: one FontFace per requested weight, same
 * family name, same unicode range, so glyphs render identically.
 *
 * Registration is DEFERRED to a microtask. Remotion's delay-render module runs
 * `window.remotion_delayRenderHandles = []` when it is evaluated, and this
 * bundle holds two copies of it. A handle created during bundle evaluation,
 * before the second copy ran, was wiped from the list while its timeout
 * survived: continueRender could not find it and the render failed "not
 * cleared after 28000ms" (2 of 3 collage renders, measured 2026-09-16). A
 * microtask runs after the whole synchronous bundle evaluation — so after every
 * Remotion init — and before any frame can be captured.
 */

const LATIN =
  "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";

// Google's Thai subset, minus the combining marks it shares with other scripts. Restricting the range
// keeps Latin text on the font it already used: these faces only ever supply Thai glyphs.
const THAI = "U+0E01-0E5B, U+200C-200D, U+25CC";

const loaded = new Set<string>();

const register = (family: string, url: string, style: "normal" | "italic", weights: string[], unicodeRange = LATIN) => {
  if (typeof FontFace === "undefined") return family;
  for (const weight of weights) {
    const key = `${family}-${style}-${weight}`;
    if (loaded.has(key)) continue;
    loaded.add(key);
    queueMicrotask(() => {
      const handle = delayRender(`Loading bundled font ${key}`);
      const face = new FontFace(family, `url(${url}) format('woff2')`, { weight, style, unicodeRange });
      face
        .load()
        .then(() => {
          document.fonts.add(face);
          continueRender(handle);
        })
        // Never silently fall back to a system font: fail the render.
        .catch((err) => cancelRender(new Error(`Bundled font ${key} failed to load: ${err}`)));
    });
  }
  return family;
};

const KANIT: Record<string, string> = {
  "300": kanit300Url,
  "400": kanit400Url,
  "500": kanit500Url,
  "600": kanit600Url,
  "700": kanit700Url,
  "800": kanit800Url,
  "900": kanit900Url,
};
const SARABUN: Record<string, string> = {
  "300": sarabun300Url,
  "400": sarabun400Url,
  "500": sarabun500Url,
  "600": sarabun600Url,
  "700": sarabun700Url,
  "800": sarabun800Url,
};

/**
 * Thai fallback faces: Kanit for headlines, Sarabun for body text and captions (Kanit v17, Sarabun v17;
 * SIL OFL 1.1). The Latin faces have no Thai glyphs, so without these Thai text is drawn in whatever
 * the rendering machine has installed. Name them in a font stack before the generic family.
 */
export const loadThaiFonts = () => {
  for (const [weight, url] of Object.entries(KANIT)) register("Kanit", url, "normal", [weight], THAI);
  for (const [weight, url] of Object.entries(SARABUN)) register("Sarabun", url, "normal", [weight], THAI);
};

export const loadSpaceGrotesk = (weights: string[]) => ({
  fontFamily: `${register("Space Grotesk", spaceGroteskUrl, "normal", weights)}, Kanit`,
});
export const loadPlayfair = (style: "normal" | "italic", weights: string[]) => ({
  fontFamily: `${register("Playfair Display", style === "italic" ? playfairItalicUrl : playfairUrl, style, weights)}, Kanit`,
});
