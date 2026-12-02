/*!
 * Spinra – site eklentileri (CMS bloklarından yüklenir)
 * - style.css'i vitrin widget'ının (.sp-ana) bulunduğu köke ekler
 *   (sayfa ya da CMS bloğunun shadow root'u)
 * - Varsayılan sekmeyi (Ra) seçili tutar, blok yeniden çizilirse tekrar uygular
 * - header.css'i sayfanın kendi <head>'ine ekler (header shadow root'ta değil)
 * - Eski LiveChat'i gizler/kapatır, yerine Comm100 canlı desteği yükler
 *
 * CMS bloğunda `document` bloğun shadow root'udur; sayfanın <head>'indeki CSS
 * shadow root'un içine işlemez. Bu yüzden yükleyici kökü kuyruğa koyar:
 *
 *   (window.__spAnaRoots = window.__spAnaRoots || []).push(document);
 *
 * script.js yüklenince kuyruktaki her köke CSS'i ekler; sonradan push edilen
 * kökler (SPA geçişi vb.) anında işlenir. Kuyruk boşsa sayfanın kendisi kullanılır.
 *
 * Cache kırma: script.js?v=6 → aynı ?v=6 style.css ve header.css'e de eklenir.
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
  const CSS_VERSION = '6';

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

      // style.css yalnızca widget'ı içeren köke (ör. chat bloğunun boş köküne değil)
      const apply = () => {
        if (!root.querySelector('.sp-ana')) return;
        ensureStylesheet(root);
        ensureDefaultTab(root);
      };
      apply();
      try {
        new MutationObserver(apply).observe(root, { childList: true, subtree: true });
      } catch {
        // Boş blok kökünde gerçek düğüm bulunamaz (Proxy) — izlenecek içerik de yok
      }
    } catch (err) {
      console.warn('[spinra] başlatılamadı:', err);
    }
  };

  /* --------------------------------------------------------------------------
     Canlı destek: eski LiveChat → Comm100
     (Eskiden "SP Comm100 Chat v1" CMS bloğunun JS'indeydi.)
     -------------------------------------------------------------------------- */

  const COMM100_PLAN = '2cd9e7f7-7738-43c7-bbae-aa5a84256c85';
  const COMM100_SITE_ID = 90009163;
  const COMM100_HOSTS = [
    'https://service.drgzvzbtacuq0cp.com',
    'https://service.mjhx45xlf79gly.com', // 5 sn içinde yüklenmezse yedek
  ];

  /** Eski LiveChat'i gizle ve kapat (kalıcı kaldırma: proje ayarı chat_widget, Vegangster). */
  const hideLegacyLiveChat = () => {
    if (!document.getElementById('sp-livechat-gizle')) {
      const st = document.createElement('style');
      st.id = 'sp-livechat-gizle';
      st.textContent = '#chat-widget-container,#chat-widget,#chat-widget-minimized{display:none!important}';
      document.head.append(st);
    }

    let tries = 0;
    const kill = () => {
      try {
        if (window.LiveChatWidget?.call) {
          window.LiveChatWidget.call('destroy');
          return;
        }
      } catch {}
      if (++tries < 40) setTimeout(kill, 500);
    };
    kill();
  };

  /** Comm100'ü sayfa başına bir kez yükle (SPA geçişlerinde tekrar yüklemez). */
  const loadComm100 = () => {
    if (window.__spComm100) return;
    window.__spComm100 = true;

    const divId = `comm100-button-${COMM100_PLAN}`;
    if (!document.getElementById(divId)) {
      const div = document.createElement('div');
      div.id = divId;
      document.body.append(div);
    }

    // Comm100'ün verdiği kurulum kodunun karşılığı
    const api = (window.Comm100API = window.Comm100API || {});
    api.chat_buttons = api.chat_buttons || [];
    api.chat_buttons.push({ code_plan: COMM100_PLAN, div_id: divId });
    api.site_id = COMM100_SITE_ID;
    api.main_code_plan = COMM100_PLAN;

    const inject = (host) => {
      const s = document.createElement('script');
      s.async = true;
      s.src = `${host}/livechat.ashx?siteId=${COMM100_SITE_ID}`;
      document.head.append(s);
    };
    inject(COMM100_HOSTS[0]);
    setTimeout(() => {
      if (!api.loaded) inject(COMM100_HOSTS[1]);
    }, 5000);
  };

  const initChat = () => {
    try {
      hideLegacyLiveChat();
      loadComm100();
    } catch (err) {
      console.warn('[spinra] canlı destek başlatılamadı:', err);
    }
  };

  // Header sayfanın kendi DOM'unda: header.css her zaman window.document'e
  try {
    ensureStylesheet(document, HEADER_LINK_ID, headerCssUrl);
  } catch (err) {
    console.warn('[spinra] header.css eklenemedi:', err);
  }

  if (document.body) initChat();
  else document.addEventListener('DOMContentLoaded', initChat, { once: true });

  // Kuyruğu işle, sonraki push'ları doğrudan mount'a yönlendir
  const queued = Array.isArray(window.__spAnaRoots) ? window.__spAnaRoots : [];
  window.__spAnaRoots = { push: (...roots) => roots.forEach(mount) };

  if (queued.length) queued.forEach(mount);
  else mount(document);
})();
