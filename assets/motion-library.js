const bundles = new Map();

/** Load each existing UMD bundle once, including concurrent section requests.
 * @param {string} filename
 * @param {string} exportName
 */
function loadBundle(filename, exportName) {
  if (window[exportName]) return Promise.resolve(window[exportName]);
  if (!bundles.has(filename)) {
    bundles.set(filename, new Promise((resolve, reject) => {
      const src = new URL(filename, import.meta.url).href;
      let script = Array.from(document.scripts).find((element) => element.src.split('?')[0] === src.split('?')[0]);
      const existing = Boolean(script);
      script ??= document.createElement('script');
      script.addEventListener('load', () => {
        if (window[exportName]) resolve(window[exportName]);
        else reject(new Error(`Missing motion export: ${exportName}`));
      }, { once: true });
      script.addEventListener('error', () => reject(new Error(`Unable to load ${filename}`)), { once: true });
      if (!existing) {
        script.src = src;
        script.async = true;
        document.head.append(script);
      }
    }));
  }
  return bundles.get(filename);
}

/** Reuse the bundled GSAP core without loading unused scroll plugins. */
export function loadGsap() {
  return loadBundle('collab-gsap.min.js', 'gsap');
}

/** Existing collection heading motion also needs ScrollTrigger. */
export async function loadMotion() {
  const gsap = await loadGsap();
  const ScrollTrigger = await loadBundle('collab-ScrollTrigger.min.js', 'ScrollTrigger');
  gsap.registerPlugin(ScrollTrigger);
  return gsap;
}
