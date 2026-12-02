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
 * Cache kırma: script.js?v=18 → aynı ?v=18 style.css ve header.css'e de eklenir.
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
  const CSS_VERSION = '18';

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

  /**
   * Sekmeleri React'a rağmen çalıştırır.
   * Platform CMS HTML'ini React ile çiziyor; `checked` niteliği olan radio'lar
   * React'ın kontrolünde. Radio'ya tıklanınca React (restoreStateOfTarget)
   * seçimi hemen Ra'ya geri alıyor. Bu yüzden etikete tıklamanın varsayılan
   * davranışını durdurup radio'yu doğrudan işaretliyoruz: React'ın dinlediği
   * input olayı hiç oluşmadığı için seçim geri alınmaz, CSS (:checked) çalışır.
   */
  const enableTabs = (root) => {
    const select = (radio) => {
      radio.checked = true;
      radio.focus({ preventScroll: true });
    };

    root.addEventListener('click', (e) => {
      const label = e.target.closest?.('.sp-ana-sekmeler label[for]');
      if (!label) return;
      const radio = label.closest('.sp-ana')?.querySelector(`#${CSS.escape(label.htmlFor)}`);
      if (!radio) return;
      e.preventDefault();
      radio.checked = true;
    }, true);

    // Klavye: gizli radio'larda ok tuşları / boşluk (yerel davranış da React'a takılır)
    root.addEventListener('keydown', (e) => {
      const radio = e.target;
      if (!(radio instanceof HTMLInputElement) || radio.type !== 'radio' || !radio.closest('.sp-ana')) return;
      const group = [...radio.closest('.sp-ana').querySelectorAll(`input[type="radio"][name="${CSS.escape(radio.name)}"]`)];
      const i = group.indexOf(radio);
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step) {
        e.preventDefault();
        select(group[(i + step + group.length) % group.length]);
      } else if (e.key === ' ') {
        e.preventDefault();
        select(radio);
      }
    }, true);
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
      try {
        enableTabs(root);
      } catch {
        // Boş blok kökü (Proxy) olay dinleyiciyi kabul etmeyebilir — sekme de yok
      }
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

  /* ------------------------------------------------------------------------
   * "Sana Özel" vitrini
   * Platformun kendi bölümü (banner + oyun kartları) React ile çiziliyor ve
   * HTML'ine erişimimiz yok. React'ın elemanlarını taşımadan gizliyoruz;
   * yanına kendi vitrinimizi (banner arkaplanda, oyunlar çapraz akan
   * sıralarda) ekliyoruz. Kart tıklanınca asıl kart tıklanır → SPA geçişi.
   * ---------------------------------------------------------------------- */
  const OZEL_BASLIK = /^(sana özel|for you)$/i;
  const OZEL_SIRA = 4;
  const OZEL_LOGO = '/media/ui/spinra/tr/logo';
  const OZEL_ALT = {
    tr: 'Senin için seçtiğimiz oyunlar',
    en: 'Games picked just for you',
  };

  /** Platformun "Sana Özel" bölümünü bulur: başlık <p> → banner kutusu → kart listesi. */
  const ozelBul = () => {
    for (const p of document.querySelectorAll('p.ui-typography')) {
      if (!OZEL_BASLIK.test(p.textContent.trim())) continue;
      const ust = p.parentElement;
      const liste = ust?.nextElementSibling;
      const kutu = ust?.parentElement;
      if (kutu && liste?.querySelector('[data-testid="casino-card"]')) return { p, ust, liste, kutu };
    }
    return null;
  };

  const ozelOyunlar = (liste) =>
    [...liste.querySelectorAll('[data-testid="casino-card"] a[href]')]
      .map((a) => {
        const img = a.querySelector('img');
        return {
          href: a.getAttribute('href'),
          ad: a.getAttribute('aria-label') || (img?.alt ?? '').replace(/^Game thumb - /, ''),
          src: img?.getAttribute('src') || '',
        };
      })
      .filter((o) => o.href && o.src);

  const ozelKart = (o, gizli) => {
    const a = document.createElement('a');
    a.className = 'sp-ozel-kart';
    a.href = o.href;
    a.title = o.ad;
    if (gizli) {
      a.tabIndex = -1;
      a.setAttribute('aria-hidden', 'true');
    } else {
      a.setAttribute('aria-label', o.ad);
    }
    const img = document.createElement('img');
    img.src = o.src;
    img.alt = '';
    img.width = 290;
    img.height = 342;
    img.decoding = 'async';
    // Hover katmanı: oynat butonu + oyun adı
    const ust = document.createElement('span');
    ust.className = 'sp-ozel-kart-ust';
    const oyna = document.createElement('i');
    const ad = document.createElement('b');
    ad.textContent = o.ad;
    ust.append(oyna, ad);
    a.append(img, ust);
    return a;
  };

  const ozelCiz = ({ p, ust, liste, kutu }, oyunlar, imza) => {
    const lang = (document.documentElement.lang || 'tr').slice(0, 2).toLowerCase();
    const bg = ust.querySelector('img')?.getAttribute('src');

    const kok = document.createElement('div');
    kok.className = 'sp-ozel';
    kok.dataset.imza = imza;
    if (bg) kok.style.setProperty('--sp-ozel-bg', `url("${bg}")`);

    // Çapraz akan sıralar: her sıra listeyi farklı yerden başlatır, yönü bir
    // öncekinin tersidir. Kesintisiz döngü için set iki kez yan yana konur.
    const akis = document.createElement('div');
    akis.className = 'sp-ozel-akis';
    const egik = document.createElement('div');
    egik.className = 'sp-ozel-egik';
    const tekrar = Math.max(1, Math.ceil(10 / oyunlar.length));
    const kaydir = Math.max(1, Math.round(oyunlar.length / OZEL_SIRA));

    for (let r = 0; r < OZEL_SIRA; r++) {
      const bas = (r * kaydir) % oyunlar.length;
      const sirali = [...oyunlar.slice(bas), ...oyunlar.slice(0, bas)];
      const set = Array.from({ length: tekrar }, () => sirali).flat();

      const sira = document.createElement('div');
      sira.className = 'sp-ozel-sira';
      const serit = document.createElement('div');
      serit.className = 'sp-ozel-serit';
      serit.style.setProperty('--sure', `${set.length * 3.2}s`);
      // Klavye/ekran okuyucu her oyunu bir kez görsün: yalnızca ilk sıranın ilk seti
      [...set, ...set].forEach((o, i) => serit.append(ozelKart(o, r > 0 || i >= oyunlar.length)));
      sira.append(serit);
      egik.append(sira);
    }
    akis.append(egik);

    const metin = document.createElement('div');
    metin.className = 'sp-ozel-metin';
    const h = document.createElement('h2');
    h.textContent = p.textContent.trim().toLocaleUpperCase(lang === 'tr' ? 'tr-TR' : 'en-US');
    const alt = document.createElement('p');
    alt.textContent = OZEL_ALT[lang] ?? OZEL_ALT.en;
    const logo = document.createElement('img');
    logo.className = 'sp-ozel-logo';
    logo.src = OZEL_LOGO;
    logo.alt = 'Spinra';
    logo.decoding = 'async';
    metin.append(logo, h, alt);

    kok.append(akis, metin);

    // Asıl kartı tıkla: React router'ın SPA geçişi korunur
    kok.addEventListener('click', (e) => {
      const kart = e.target.closest('.sp-ozel-kart');
      if (!kart || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const href = kart.getAttribute('href');
      const asil = [...liste.querySelectorAll('a[href]')].find((a) => a.getAttribute('href') === href);
      if (!asil) return;
      e.preventDefault();
      asil.click();
    });

    kutu.querySelector(':scope > .sp-ozel')?.remove();
    ust.dataset.spOzel = 'gizli';
    liste.dataset.spOzel = 'gizli';
    kutu.dataset.spOzel = 'kutu';
    kutu.append(kok);
  };

  const ozelUygula = () => {
    try {
      const b = ozelBul();
      if (!b) return;
      const oyunlar = ozelOyunlar(b.liste);
      if (!oyunlar.length) return;
      const imza = oyunlar.map((o) => o.href).join('|');
      const mevcut = b.kutu.querySelector(':scope > .sp-ozel');
      if (mevcut?.dataset.imza === imza && b.ust.dataset.spOzel === 'gizli') return;
      ensureStylesheet(document);
      ozelCiz(b, oyunlar, imza);
    } catch (err) {
      console.warn('[spinra] Sana Özel vitrini kurulamadı:', err);
    }
  };

  /* ------------------------------------------------------------------------
   * "Sağlayıcılar" vitrini
   * Platformun slider'ı (başlık + oklar + 2 sıra logo) gizlenir; yerine solda
   * başlık, sağda ters yönlere akan iki logo sırası konur. Logo SVG'leri
   * adresteki renk parametreleriyle (…/{renk1}/{renk2}) beyaz ve altın çekilir.
   * ---------------------------------------------------------------------- */
  const SAG_BASLIK = /^(sağlayıcılar|providers)$/i;
  const SAG_SIRA = 2;
  const SAG_RENK = /\/[0-9a-f]{6}\/[0-9a-f]{6}$/i;
  const SAG_METIN = {
    tr: 'Sevdiğin stüdyoların en iyi oyunları',
    en: 'Top games from the studios you love',
  };

  /** Başlık <p> → slider'ı da içeren ilk ata (kutu): içinde başlık satırı + iz. */
  const sagBul = () => {
    for (const p of document.querySelectorAll('p.ui-typography')) {
      if (!SAG_BASLIK.test(p.textContent.trim())) continue;
      let kutu = p.parentElement;
      while (kutu && !kutu.querySelector(':scope > [data-slider-track]')) kutu = kutu.parentElement;
      if (!kutu || kutu === document.body) continue;
      const iz = kutu.querySelector(':scope > [data-slider-track]');
      const ust = [...kutu.children].find((c) => c !== iz && c.contains(p));
      if (ust && iz.querySelector('a[href]')) return { p, ust, iz, kutu };
    }
    return null;
  };

  /** "/casino/slots/providers-is-Pragmatic-Play" → "Pragmatic Play" */
  const sagAd = (href) => decodeURIComponent((href.match(/providers-is-([^/?#]+)/) || [])[1] || '').replace(/-/g, ' ');

  /**
   * Platform slider'ın yalnızca görünen sayfasındaki logoları yükler (diğerleri
   * boş). Bu yüzden logosu henüz gelmemiş sağlayıcılar da listeye alınır; vitrin
   * onları adıyla gösterir, logo yüklenince yerine koyar (bkz. sagDoldur).
   */
  const sagListe = (iz) =>
    [...iz.querySelectorAll('a[href]')]
      .map((a) => {
        const href = a.getAttribute('href');
        const src = a.querySelector('img')?.getAttribute('src') || '';
        return { href, src, ad: a.getAttribute('aria-label') || sagAd(href) };
      })
      .filter((o) => o.href && o.ad);

  /** Kutucuğa logoyu koyar: beyaz (normal) + altın (hover) iki görsel. */
  const sagDoldur = (a, src) => {
    const renkli = SAG_RENK.test(src);
    for (const [cls, renk] of [['sp-sag-n', 'ffffff/ffffff'], ['sp-sag-a', 'ffd43b/ffe474']]) {
      const img = document.createElement('img');
      img.className = cls;
      img.src = renkli ? src.replace(SAG_RENK, `/${renk}`) : src;
      img.alt = '';
      img.decoding = 'async';
      a.append(img);
    }
    a.classList.add('sp-sag-var');
    if (!renkli) a.classList.add('sp-sag-filtre');
  };

  const sagLogo = (o, gizli) => {
    const a = document.createElement('a');
    a.className = 'sp-sag-logo';
    a.href = o.href;
    a.title = o.ad;
    if (gizli) {
      a.tabIndex = -1;
      a.setAttribute('aria-hidden', 'true');
    } else {
      a.setAttribute('aria-label', o.ad);
    }
    const ad = document.createElement('span');
    ad.className = 'sp-sag-ad';
    ad.textContent = o.ad;
    a.append(ad);
    if (o.src) sagDoldur(a, o.src);
    return a;
  };

  /** Sonradan yüklenen logoları mevcut kutucuklara işler (vitrin yeniden kurulmaz). */
  const sagGuncelle = (kok, liste) => {
    const src = new Map(liste.filter((o) => o.src).map((o) => [o.href, o.src]));
    for (const a of kok.querySelectorAll('.sp-sag-logo:not(.sp-sag-var)')) {
      const s = src.get(a.getAttribute('href'));
      if (s) sagDoldur(a, s);
    }
  };

  const sagCiz = ({ p, ust, iz, kutu }, liste, imza) => {
    const lang = (document.documentElement.lang || 'tr').slice(0, 2).toLowerCase();

    const kok = document.createElement('div');
    kok.className = 'sp-sag';
    kok.dataset.imza = imza;

    const metin = document.createElement('div');
    metin.className = 'sp-sag-metin';
    const h = document.createElement('h2');
    h.textContent = p.textContent.trim().toLocaleUpperCase(lang === 'tr' ? 'tr-TR' : 'en-US');
    const alt = document.createElement('p');
    alt.textContent = SAG_METIN[lang] ?? SAG_METIN.en;
    metin.append(h, alt);

    // Liste sıralara bölünür; her sıra ekranı dolduracak kadar tekrarlanır ve
    // kesintisiz döngü için iki kez yan yana konur. Sıralar ters yönlere akar.
    const akis = document.createElement('div');
    akis.className = 'sp-sag-akis';
    const boy = Math.ceil(liste.length / SAG_SIRA);
    for (let r = 0; r < SAG_SIRA; r++) {
      let parca = liste.slice(r * boy, (r + 1) * boy);
      if (!parca.length) parca = liste;
      const set = Array.from({ length: Math.max(1, Math.ceil(8 / parca.length)) }, () => parca).flat();
      const sira = document.createElement('div');
      sira.className = 'sp-sag-sira';
      const serit = document.createElement('div');
      serit.className = 'sp-sag-serit';
      serit.style.setProperty('--sure', `${set.length * 3.5}s`);
      [...set, ...set].forEach((o, i) => serit.append(sagLogo(o, i >= parca.length)));
      sira.append(serit);
      akis.append(sira);
    }

    kok.append(metin, akis);

    kok.addEventListener('click', (e) => {
      const logo = e.target.closest('.sp-sag-logo');
      if (!logo || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const href = logo.getAttribute('href');
      const asil = [...iz.querySelectorAll('a[href]')].find((a) => a.getAttribute('href') === href);
      if (!asil) return;
      e.preventDefault();
      asil.click();
    });

    kutu.querySelector(':scope > .sp-sag')?.remove();
    ust.dataset.spOzel = 'gizli';
    // Slider'ı tamamen gizleme: görünmez ama ekranda kalsın ki platform
    // tüm logoları yüklesin (logolar ancak görünür alana girince çiziliyor)
    iz.dataset.spOzel = 'yukle';
    iz.setAttribute('aria-hidden', 'true');
    iz.querySelectorAll('a[href]').forEach((a) => (a.tabIndex = -1));
    kutu.dataset.spOzel = 'kutu';
    kutu.append(kok);
  };

  const sagUygula = () => {
    try {
      const b = sagBul();
      if (!b) return;
      const liste = sagListe(b.iz);
      if (!liste.length) return;
      const imza = liste.map((o) => o.href).join('|');
      const mevcut = b.kutu.querySelector(':scope > .sp-sag');
      if (mevcut?.dataset.imza === imza && b.ust.dataset.spOzel === 'gizli') {
        sagGuncelle(mevcut, liste);
        return;
      }
      ensureStylesheet(document);
      sagCiz(b, liste, imza);
    } catch (err) {
      console.warn('[spinra] Sağlayıcılar vitrini kurulamadı:', err);
    }
  };

  // React bölümleri geç çizer / SPA geçişlerinde yeniden çizer: değişiklikleri izle
  const vitrinler = () => {
    ozelUygula();
    sagUygula();
  };
  let vitrinZamanlayici = 0;
  new MutationObserver(() => {
    clearTimeout(vitrinZamanlayici);
    vitrinZamanlayici = setTimeout(vitrinler, 150);
  }).observe(document.documentElement, { childList: true, subtree: true });
  vitrinler();

  // Kuyruğu işle, sonraki push'ları doğrudan mount'a yönlendir
  const queued = Array.isArray(window.__spAnaRoots) ? window.__spAnaRoots : [];
  window.__spAnaRoots = { push: (...roots) => roots.forEach(mount) };

  if (queued.length) queued.forEach(mount);
  else mount(document);
})();
