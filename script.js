/*!
 * Spinra – Ana sayfa vitrin yükleyicisi
 * - style.css'i widget'ın bulunduğu köke (sayfa ya da CMS bloğunun shadow root'u) ekler
 * - Varsayılan sekmeyi (Ra) seçili tutar, blok yeniden çizilirse tekrar uygular
 * - header.css'i sayfanın kendi <head>'ine ekler (header shadow root'ta değil)
 *
 * CMS bloğunda `document` bloğun shadow root'udur; sayfanın <head>'indeki CSS
 * shadow root'un içine işlemez. Bu yüzden yükleyici kökü kuyruğa koyar:
 *
 *   (window.__spAnaRoots = window.__spAnaRoots || []).push(document);
 *
 * script.js yüklenince kuyruktaki her köke CSS'i ekler; sonradan push edilen
 * kökler (SPA geçişi vb.) anında işlenir. Kuyruk boşsa sayfanın kendisi kullanılır.
 *
 * Cache kırma: script.js?v=11 → aynı ?v=11 style.css ve header.css'e de eklenir.
 * Script'in adresi bulunamazsa FALLBACK_BASE_URL + CSS_VERSION kullanılır.
 */
(() => {
  'use strict';

  if (window.__spAnaLoaded) return;
  window.__spAnaLoaded = true;

  const CSS_LINK_ID = 'sp-ana-style';
  const HEADER_LINK_ID = 'sp-header-style';
  const DEFAULT_RADIO_ID = 'sp-k-ra';
  const FALLBACK_BASE_URL = 'https://timurfather.github.io/';
  const CSS_VERSION = '11';

  /** Bu script'in <script> elemanı (shadow root içinde çalışıyorsa null). */
  const self =
    document.currentScript ??
    [...document.scripts].find((s) => /\/script\.js(\?|#|$)/.test(s.src)) ??
    null;

  /** Bu script'in yanındaki bir dosyanın adresi (?v=... cache kırıcıyı taşır). */
  const assetUrl = (name) => {
    if (self?.src) {
      const url = new URL(name, self.src);
      url.search = new URL(self.src).search;
      return url.href;
    }
    return `${FALLBACK_BASE_URL}${name}?v=${CSS_VERSION}`;
  };

  const cssUrl = self?.dataset.css || assetUrl('style.css');
  const headerCssUrl = assetUrl('header.css');

  const isRoot = (r) => r && typeof r.querySelector === 'function' && typeof r.appendChild === 'function';

  /**
   * CMS'in verdiği `document` gerçek bir Node olmayabilir: shadow root'u saran bir
   * Proxy, `instanceof Node` testini geçse de MutationObserver gibi yerel API'ler
   * onu reddeder. Gerçek kökü her zaman içerideki bir elemandan getRootNode() ile al.
   */
  const toRealRoot = (r) => {
    try {
      return r.querySelector('*')?.getRootNode() ?? r;
    } catch {
      return r;
    }
  };

  /** Köke <link rel="stylesheet"> ekler (aynı id'li link varsa eklemez). */
  const ensureStylesheet = (root, id = CSS_LINK_ID, href = cssUrl) => {
    if (root.querySelector(`#${id}`)) return;

    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = href;
    link.crossOrigin = 'anonymous';
    link.addEventListener('error', () => console.warn('[spinra] CSS yüklenemedi:', href));

    // Document → <head>; ShadowRoot → kökün kendisi
    (root.head ?? root).append(link);
  };

  /** Hiç sekme seçili değilse varsayılanı işaretler. */
  const ensureDefaultTab = (root) => {
    for (const ana of root.querySelectorAll('.sp-ana')) {
      if (ana.querySelector('input[type="radio"]:checked')) continue;
      const radio = ana.querySelector(`#${DEFAULT_RADIO_ID}`);
      if (radio) radio.checked = true;
    }
  };

  const mounted = new WeakSet();

  /** Bir kökü hazırlar ve içerik yeniden çizilirse tekrar uygular. */
  const mount = (given) => {
    try {
      if (!isRoot(given)) return;
      const root = toRealRoot(given);
      if (mounted.has(root)) return;
      mounted.add(root);

      const apply = () => {
        ensureStylesheet(root);
        ensureDefaultTab(root);
      };
      apply();
      if (root instanceof Node) {
        new MutationObserver(apply).observe(root, { childList: true, subtree: true });
      }
    } catch (err) {
      console.warn('[spinra] başlatılamadı:', err);
    }
  };

  // Header sayfanın kendi DOM'unda: header.css her zaman window.document'e
  try {
    ensureStylesheet(document, HEADER_LINK_ID, headerCssUrl);
  } catch (err) {
    console.warn('[spinra] header.css eklenemedi:', err);
  }

  // Kuyruğu işle, sonraki push'ları doğrudan mount'a yönlendir
  const queued = Array.isArray(window.__spAnaRoots) ? window.__spAnaRoots : [];
  window.__spAnaRoots = { push: (...roots) => roots.forEach(mount) };

  if (queued.length) queued.forEach(mount);
  else mount(document);
})();
