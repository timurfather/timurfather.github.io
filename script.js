/*!
 * Spinra – Ana sayfa vitrin yükleyicisi
 * - style.css'i bu dosyanın yayınlandığı adresten (GitHub Pages) yükler
 * - React yeniden render ettiğinde de varsayılan sekmeyi (Ra) seçili tutar
 *
 * Kullanım (klasik script olarak, type="module" DEĞİL):
 *   <script src="https://timurfather.github.io/script.js?v=1" defer></script>
 *
 * İsteğe bağlı:
 *   data-css="https://.../baska.css"  → CSS adresini elle belirt
 *   script.js?v=3                     → aynı ?v=3 style.css'e de eklenir (cache kırma)
 */
(() => {
  'use strict';

  // Script iki kez eklenirse (React StrictMode, route değişimi vb.) tekrar çalışma
  if (window.__spAnaLoaded) return;
  window.__spAnaLoaded = true;

  const CSS_LINK_ID = 'sp-ana-style';
  const ROOT_SELECTOR = '.sp-ana';
  const DEFAULT_RADIO_ID = 'sp-k-ra';

  /** Bu script'in <script> elemanını bulur. */
  const findSelf = () =>
    document.currentScript ??
    [...document.scripts].find((s) => /\/script\.js(\?|#|$)/.test(s.src)) ??
    null;

  /** CSS adresini, script'in kendi adresine göre çözer. */
  const resolveCssUrl = (self) => {
    if (self?.dataset.css) return self.dataset.css;
    if (!self?.src) return null;

    const url = new URL('style.css', self.src);
    url.search = new URL(self.src).search; // ?v=... cache kırıcıyı taşı
    return url.href;
  };

  /** <link rel="stylesheet"> ekler (zaten varsa eklemez). */
  const injectStylesheet = (href) => {
    if (!href || document.getElementById(CSS_LINK_ID)) return;

    const link = document.createElement('link');
    link.id = CSS_LINK_ID;
    link.rel = 'stylesheet';
    link.href = href;
    link.crossOrigin = 'anonymous';
    link.addEventListener('error', () =>
      console.warn('[spinra] style.css yüklenemedi:', href)
    );
    (document.head ?? document.documentElement).append(link);
  };

  /** Hiç sekme seçili değilse varsayılanı işaretler. */
  const ensureDefaultTab = () => {
    for (const root of document.querySelectorAll(ROOT_SELECTOR)) {
      if (root.querySelector('input[type="radio"]:checked')) continue;
      const radio = root.querySelector(`#${DEFAULT_RADIO_ID}`);
      if (radio) radio.checked = true;
    }
  };

  /** React DOM'u sonradan bastığı/yeniden oluşturduğu için DOM'u izle. */
  //   MutationObserver değişiklikleri zaten mikro-görev başına toplar.
  const watchDom = () => {
    new MutationObserver(ensureDefaultTab).observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
    ensureDefaultTab();
  };

  try {
    injectStylesheet(resolveCssUrl(findSelf()));
    watchDom();
  } catch (err) {
    console.warn('[spinra] başlatılamadı:', err);
  }
})();
