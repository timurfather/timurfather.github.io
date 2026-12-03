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
 * Cache kırma: script.js?v=21 → aynı ?v=21 style.css ve header.css'e de eklenir.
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
  const CSS_VERSION = '21';

  /**
   * Bahis tablosu demo akışı (tasarımı canlı sitede görmek için).
   * true iken tüm ziyaretçilerde gerçek satırlar gizlenir, yerine örnek bahisler
   * akar; başlığın sağında her zaman "DEMO" etiketi görünür (örnek veriler
   * gerçek bahis sanılmasın diye). Tasarımı gördükten sonra false yapın.
   */
  const DEMO_DATA = true;

  /**
   * Kar modu: true iken siteye yumuşak kar yağar (tıklamaları engellemeyen bir
   * canvas katmanı) ve içerik bloklarının (header, menü, kartlar, vitrinler)
   * üst kenarında kar birikintisi oluşur. Sezon bitince false yapın.
   * "Hareketi azalt" tercihi olan ziyaretçilerde yağış çalışmaz, birikinti kalır.
   */
  const SNOW_MODE = true;

  /**
   * Thoth maskotu: sağ altta 3D Thoth (Sketchfab) arada bir asasını kaldırıp
   * VIP seviye atlama bonusunu tanıtan kartı açar. Yalnızca masaüstünde, hızlı
   * bağlantıda ve "hareketi azalt" kapalıyken yüklenir; kullanıcı "Gizle" derse
   * bir daha gösterilmez (localStorage). Kapatmak için false yapın.
   */
  const THOTH_MODE = true;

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

      if (SNOW_MODE) karKokler.add(root);
      const apply = () => {
        ensureStylesheet(root);
        ensureDefaultTab(root);
        if (SNOW_MODE) karYiginlar();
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

  /**
   * Kasa (Para Yatır / Para Çek) kapalı (closed) bir shadow root içinde: içi
   * dışarıdan ne seçilebiliyor ne de erişilebiliyor. Kök oluşturulurken
   * yakalanır ve diğer kökler gibi bağlanır (style.css içine eklenir; stiller
   * style.css'te .cash-shadow-mount altında). Kök mode'u değiştirilmez.
   *
   * Zamanlama: kasa kodu script.js'ten önce çalışabilir. Bu yüzden asıl kanca
   * footer'daki yükleyicide (erken) kurulur ve kapalı kökleri
   * window.__spKapali kuyruğuna atar; burada kuyruk işlenir. Footer kancası
   * yoksa aynı kanca burada kurulur (SPA geçişlerinde yine yakalar).
   */
  try {
    const kasaMi = (el) => el.isConnected && !!el.closest('[class~="@container/cash_main"]');
    const kapaliIsle = (host, kok) => {
      let deneme = 0;
      const dene = () => {
        if (kasaMi(host)) mount(kok);
        else if (++deneme < 20) requestAnimationFrame(dene);
      };
      dene();
    };
    const kuyruk = Array.isArray(window.__spKapali) ? window.__spKapali : [];
    window.__spKapali = { push: (...ciftler) => ciftler.forEach(([h, k]) => kapaliIsle(h, k)) };
    kuyruk.forEach(([h, k]) => kapaliIsle(h, k));

    if (!Element.prototype.attachShadow.__sp) {
      const asilAttach = Element.prototype.attachShadow;
      const sarili = function (secenek) {
        const kok = asilAttach.call(this, secenek);
        try {
          if (secenek?.mode === 'closed') window.__spKapali.push([this, kok]);
        } catch {
          // Yakalama başarısız olsa da platformun kendi akışı etkilenmez
        }
        return kok;
      };
      sarili.__sp = true;
      Element.prototype.attachShadow = sarili;
    }
  } catch (err) {
    console.warn('[spinra] kasa köprüsü kurulamadı:', err);
  }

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

  /* ------------------------------------------------------------------------
   * "Bahisler" tablosu (Bahisler / En Son Kazananlar / Şanslı Bahisler / …)
   * Veri platformdan canlı gelir (websocket); tabloyu değiştirmiyoruz, sadece
   * stil kancaları (data-*) ekliyoruz: oyuncu adı maskelenir, kazanan satır ve
   * çarpan işaretlenir, yeni gelen satıra giriş efekti verilir.
   * Masaüstünde satırlar <tr>, mobilde <div>; ikisinde de [data-flip-id] var.
   * ---------------------------------------------------------------------- */
  const BAHIS_SEKME = /^(bahisler|bets)$/i;

  const bahisBul = () => {
    for (const s of document.querySelectorAll('.ui-tabs .ui-tab-button span')) {
      if (!BAHIS_SEKME.test(s.textContent.trim())) continue;
      const tabs = s.closest('.ui-tabs');
      const kutu = tabs.closest('[data-intersection-state]')?.firstElementChild;
      if (kutu?.contains(tabs)) return { tabs, kutu };
    }
    return null;
  };

  /** "@nomad#883988" → "@no••••88" */
  const maskele = (ad) => {
    const on = ad.startsWith('@') ? '@' : '';
    const govde = ad.slice(on.length);
    if (govde.length <= 4) return `${on}${govde.slice(0, 1)}••••`;
    return `${on}${govde.slice(0, 2)}••••${govde.slice(-2)}`;
  };

  /* --- Oyun görselleri ------------------------------------------------------
   * Satırı çizen React bileşeninin `winner` verisinde oyunun küçük görseli var
   * (images.original). Veriyi yalnızca okuyup ikonun yerine görseli koyuyoruz.
   * Bulunamazsa (platform yapısı değişirse) ikon olduğu gibi kalır.
   * ---------------------------------------------------------------------- */
  const satirVerisi = (satir) => {
    try {
      const k = Object.keys(satir).find((x) => x.startsWith('__reactFiber$'));
      let f = k && satir[k];
      for (let i = 0; i < 12 && f; i++, f = f.return) {
        const w = f.memoizedProps?.winner;
        if (w) return w;
      }
    } catch {}
    return null;
  };

  /** Satırın ikonunu oyunun görseliyle değiştirir (yalnızca CSS değişkeni + data-*). */
  const bahisGorsel = (satir) => {
    if (satir.dataset.spGorsel) return;
    let src = satir.dataset.spDemoGorsel;
    if (!src) {
      const w = satirVerisi(satir);
      src = w?.images?.original || w?.game?.thumbsVerticalUrl?.original;
      // Retina için biraz daha büyük boy (görsel servisi boyutu adresten alıyor)
      if (src) src = src.replace(/\/64x76\//, '/128x152/');
    }
    const kap = satir.querySelector('.ui-icon-wrapper')?.parentElement;
    if (!src || !kap) return;
    kap.style.setProperty('--sp-gorsel', `url("${src}")`);
    kap.dataset.spGorselKap = '1';
    satir.dataset.spGorsel = '1';
  };

  const bahisSatir = (satir) => {
    bahisGorsel(satir);
    if (satir.dataset.spSatir) return;
    satir.dataset.spSatir = '1';
    const oyuncu = satir.querySelector('p.ui-typography_align_left.ui-typography_strong');
    if (oyuncu) oyuncu.dataset.maske = maskele(oyuncu.textContent.trim());
    for (const p of satir.querySelectorAll('p')) {
      const m = p.textContent.trim().match(/^x([\d.,]+)$/i);
      if (m) p.dataset.spKat = parseFloat(m[1].replace(',', '.')) > 0 ? 'kazan' : 'sifir';
    }
    if (satir.querySelector('.ui-typography_kind_success-500')) satir.dataset.spKazan = '1';
  };

  /* --- Demo akışı (DEMO_DATA) ---------------------------------------------- */
  const DEMO_LIMIT = 8;
  const DEMO_OYUN = ['Gates of Olympus', 'Sweet Bonanza', 'Big Bass Bonanza', 'Aviator', 'JetX', 'Sugar Rush', 'Book of Dead', 'Wanted Dead or a Wild'];
  // Kullanıcı adı parçaları (platform biçimi: @ad#123456)
  const DEMO_AD = [
    'nomad', 'kartal', 'firavun', 'sfenks', 'horus', 'anubis', 'kobra', 'akrep', 'kurt', 'aslan',
    'deniz', 'emre', 'mert', 'burak', 'kaan', 'can', 'efe', 'ozan', 'serkan', 'baris',
    'ayse', 'elif', 'zeynep', 'selin', 'ece', 'merve', 'shadow', 'lucky', 'ace', 'maverick',
    'viper', 'blaze', 'ghost', 'joker', 'king', 'tiger', 'falcon', 'storm', 'neo', 'zed',
  ];
  const DEMO_EK = ['', '', '', '34', '06', '35', '07', '_tr', 'x', '01', '99', '1903', '61', '_'];
  const sec = (a) => a[Math.floor(Math.random() * a.length)];
  /** Ağırlıklı seçim: [[değer, ağırlık], …] */
  const agirlikli = (liste) => {
    let r = Math.random() * liste.reduce((t, [, w]) => t + w, 0);
    for (const [v, w] of liste) if ((r -= w) <= 0) return v;
    return liste[0][0];
  };
  const aralik = (a, b) => a + Math.random() * (b - a);

  const demoKullanici = () => `@${sec(DEMO_AD)}${sec(DEMO_EK)}#${100000 + Math.floor(Math.random() * 900000)}`;

  /** Para birimleri ve ağırlıkları: çoğunluk TRY. İkonlar sitenin /static/icons/currencies/{kod}.svg dosyaları. */
  const DEMO_PARA = [
    ['TRY', 60],
    ['USDT', 12],
    ['EUR', 10],
    ['USD', 8],
    ['TRX', 4],
    ['BTC', 3],
    ['ETH', 2],
    ['LTC', 1],
  ];
  /** Tutar kademeleri: küçük, düşük, orta, yüksek, çok yüksek, büyük. Son kademe "büyük bahis". */
  const KADEME_AGIRLIK = [24, 30, 22, 12, 5, 7];
  const BUYUK = KADEME_AGIRLIK.length - 1;
  const FIAT_TUTAR = [
    [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8],
    [1, 1.2, 1.5, 2, 2.4, 2.5, 3, 4],
    [5, 6, 7.5, 8, 10, 12, 15],
    [20, 25, 30, 40, 50, 60, 75],
    [100, 120, 150],
    [200, 200, 250, 300, 500, 500, 750, 1000],
  ];
  const TRY_TUTAR = [
    [2.5, 3, 4, 5, 6, 8],
    [10, 15, 20, 25, 30, 40, 50],
    [75, 100, 150, 200, 250, 300],
    [500, 750, 1000, 1500, 2000, 2500],
    [4000, 5000, 6000, 7500],
    [10000, 10000, 15000, 20000, 25000, 50000],
  ];
  /** Kripto: 1 EUR'luk karşılık ve gösterilen ondalık; tutar fiat kademesinden çevrilir (yuvarlak durmaz, gerçekçi). */
  const KRIPTO = { BTC: [0.0000111, 8], ETH: [0.00033, 6], LTC: [0.0125, 4], TRX: [4, 2] };
  const BUYUK_ARA = 6; // iki büyük bahis arasında en az bu kadar satır
  let buyuktenBeri = BUYUK_ARA;

  /** Bahis: {tutar, para, ondalik, buyuk}. Büyük bahis ~%5, art arda iki tane gelmez. */
  const demoBahis = () => {
    const para = agirlikli(DEMO_PARA);
    let kademe = agirlikli(KADEME_AGIRLIK.map((w, i) => [i, w]));
    if (kademe === BUYUK && buyuktenBeri < BUYUK_ARA) kademe = 3;
    buyuktenBeri = kademe === BUYUK ? 0 : buyuktenBeri + 1;

    const buyuk = kademe === BUYUK;
    if (para === 'TRY') return { tutar: sec(TRY_TUTAR[kademe]), para, ondalik: 2, buyuk };
    if (KRIPTO[para]) {
      const [oran, ondalik] = KRIPTO[para];
      const tutar = +(sec(FIAT_TUTAR[kademe]) * oran * aralik(0.9, 1.1)).toFixed(ondalik);
      return { tutar, para, ondalik, buyuk };
    }
    return { tutar: sec(FIAT_TUTAR[kademe]), para, ondalik: 2, buyuk };
  };

  /**
   * Çarpan: ~2/3 kazanç. Büyük bahislerde çarpan ılımlı tutulur (en fazla ~x15),
   * böylece kazanç tutarları dengeli kalır.
   */
  const demoCarpan = (buyuk) =>
    +agirlikli(
      buyuk
        ? [
            [() => 0, 30],
            [() => aralik(0.3, 0.95), 14],
            [() => aralik(1.05, 2.5), 38],
            [() => aralik(2.5, 6), 15],
            [() => aralik(6, 15), 3],
          ]
        : [
            [() => 0, 34],
            [() => aralik(0.2, 0.95), 14],
            [() => aralik(1.05, 2.5), 29],
            [() => aralik(2.5, 8), 14],
            [() => aralik(8, 40), 7],
            [() => aralik(40, 500), 2],
          ],
    )().toFixed(2);
  const KAT_RE = /^x[\d.,]+$/i;

  /** Oyunlar: sitedeki oyun kartlarından (ad, sayfa, görsel); yoksa sabit ad listesi. */
  const demoOyunlar = () => {
    const site = new Map();
    for (const a of document.querySelectorAll('[data-testid="casino-card"] a[aria-label][href]')) {
      const ad = a.getAttribute('aria-label');
      if (!site.has(ad)) site.set(ad, { ad, href: a.getAttribute('href'), src: a.querySelector('img')?.getAttribute('src') || '' });
    }
    return site.size >= 4 ? [...site.values()] : DEMO_OYUN.map((ad) => ({ ad, href: '', src: '' }));
  };

  /** Gerçek bir satırı kopyalayıp örnek veriyle doldurur (platformun yapısı korunur). */
  const demoSatir = (sablon, oyunlar) => {
    const k = sablon.cloneNode(true);
    for (const e of [k, ...k.querySelectorAll('*')]) {
      for (const d of ['spSatir', 'spKazan', 'spYeni', 'maske', 'spKat', 'spGorsel', 'spGorselKap', 'spHref', 'spDemoGorsel']) delete e.dataset[d];
      e.style?.removeProperty('--sp-gorsel');
    }
    k.dataset.flipId = `sp-demo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    k.dataset.spDemo = '1';

    const ps = [...k.querySelectorAll('p')];
    const oyuncu = k.querySelector('p.ui-typography_align_left.ui-typography_strong');
    const oyun = ps.find((p) => p !== oyuncu && !KAT_RE.test(p.textContent.trim()));
    const o = sec(oyunlar);
    if (oyun) oyun.textContent = o.ad;
    if (o.href) k.dataset.spHref = o.href;
    if (o.src) k.dataset.spDemoGorsel = o.src;
    if (oyuncu) oyuncu.textContent = demoKullanici();

    const bet = demoBahis();
    const kat = demoCarpan(bet.buyuk);
    const katP = ps.find((p) => KAT_RE.test(p.textContent.trim()));
    if (katP) katP.textContent = `x${kat}`;
    const tutarlar = k.querySelectorAll('span > span.ui-typography');
    for (const t of tutarlar) {
      const ikon = t.parentElement.querySelector('img');
      if (ikon) {
        ikon.alt = bet.para;
        ikon.src = `/static/icons/currencies/${bet.para.toLowerCase()}.svg`;
      }
    }
    if (tutarlar.length > 1) tutarlar[0].textContent = bet.tutar.toFixed(bet.ondalik);
    const kazanc = tutarlar[tutarlar.length - 1];
    if (kazanc) {
      kazanc.textContent = (bet.tutar * kat).toFixed(bet.ondalik);
      kazanc.className = kazanc.className.replace(
        /ui-typography_kind_[\w-]+/,
        kat > 0 ? 'ui-typography_kind_success-500' : 'ui-typography_kind_primary-1-600',
      );
    }
    return k;
  };

  /**
   * Gerçek satırlar CSS ile gizlenir (React'ın satırlarını silmek onu bozar);
   * yalnızca kendi eklediğimiz demo satırlarını ekleyip kaldırıyoruz.
   */
  const demoBaslat = (kutu, ust) => {
    ust.dataset.demo = 'DEMO';
    kutu.dataset.spDemoMod = '1';
    const oyunlar = demoOyunlar();

    /**
     * Bir demo satırı ekler. Satır kabı boşsa ya da platform onu yeniden çizdiyse
     * (sekme değişimi) önce toplu doldurur — toplu gelen satırlarda efekt olmaz.
     */
    const tik = () => {
      if (!kutu.isConnected) return;
      const sablon = kutu.querySelector('[data-flip-id]:not([data-sp-demo])') ?? kutu.querySelector('[data-flip-id]');
      if (sablon) {
        const kap = sablon.parentElement;
        const adet = kap.querySelectorAll(':scope > [data-sp-demo]').length < 2 ? DEMO_LIMIT - 1 : 1;
        for (let i = 0; i < adet; i++) {
          kap.insertBefore(demoSatir(sablon, oyunlar), kap.querySelector(':scope > [data-flip-id]'));
        }
        const demolar = kap.querySelectorAll(':scope > [data-sp-demo]');
        for (let i = DEMO_LIMIT; i < demolar.length; i++) demolar[i].remove();
      }
      setTimeout(tik, sablon ? 1400 + Math.random() * 2400 : 500);
    };
    tik();
  };

  /** Sayfa yenilenmeden adrese git (React Router popstate'i dinler); olmazsa normal geçiş. */
  const spaGit = (url) => {
    try {
      history.pushState({}, '', url);
      dispatchEvent(new PopStateEvent('popstate', { state: {} }));
    } catch {
      location.assign(url);
    }
  };

  const bahisKur = ({ tabs, kutu }) => {
    const lang = (document.documentElement.lang || 'tr').slice(0, 2).toLowerCase();
    kutu.dataset.spBahis = 'kutu';
    tabs.parentElement.dataset.spBahis = 'ust';
    tabs.parentElement.dataset.baslik = lang === 'tr' ? 'CANLI BAHİSLER' : 'LIVE BETS';
    // Satırları taşıyan platform paneli (sekmeleri içermeyen kardeş)
    const govde = [...kutu.children].find((c) => !c.contains(tabs));
    if (govde) govde.dataset.spBahis = 'govde';

    if (kutu.__spBahis) return;
    kutu.__spBahis = true;
    ensureStylesheet(document);

    const gorulen = new Set();
    const isle = (ilk) => {
      const yeni = [];
      for (const satir of kutu.querySelectorAll('[data-flip-id]')) {
        bahisSatir(satir);
        const id = satir.dataset.flipId;
        if (gorulen.has(id)) continue;
        gorulen.add(id);
        if (!ilk) yeni.push(satir);
      }
      // Tek tük gelen satır = canlı akış → giriş efekti. Aynı anda çok satır
      // gelmesi sekme değişimi demektir; o zaman efekt yok.
      if (yeni.length && yeni.length <= 2) {
        for (const satir of yeni) {
          satir.dataset.spYeni = '1';
          setTimeout(() => delete satir.dataset.spYeni, 1800);
        }
      }
    };
    isle(true);
    // Senkron gözlemci: işaret boyamadan önce konur, efekt ilk kareden başlar
    new MutationObserver(() => isle(false)).observe(kutu, { childList: true, subtree: true });

    // Satırın herhangi bir yerine tıklayınca oyuna git
    kutu.addEventListener('click', (e) => {
      const satir = e.target.closest?.('[data-flip-id]');
      if (!satir || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (satir.dataset.spDemo) {
        // Demo satırı: sitedeki oyun kartını tıkla (SPA geçişi), yoksa adrese git
        const href = satir.dataset.spHref;
        if (!href) return;
        e.preventDefault();
        const kart = [...document.querySelectorAll('[data-testid="casino-card"] a[href]')].find((a) => a.getAttribute('href') === href);
        if (kart) kart.click();
        else spaGit(href);
        return;
      }
      // Gerçek satır: platformun oyun butonu zaten götürüyor; satırın başka bir
      // yerine tıklandıysa o butonu tıkla. Buton yoksa (mobil) satır verisindeki
      // oyun adresine sayfa yenilenmeden git.
      if (e.target.closest('button')) return;
      const buton = satir.querySelector('button');
      if (buton) {
        buton.click();
        return;
      }
      const url = satirVerisi(satir)?.game?.realUrl;
      if (!url) return;
      e.preventDefault();
      e.stopPropagation();
      spaGit(url);
    });

    if (DEMO_DATA) demoBaslat(kutu, tabs.parentElement);
  };

  const bahisUygula = () => {
    try {
      const b = bahisBul();
      if (b) bahisKur(b);
    } catch (err) {
      console.warn('[spinra] Bahis tablosu düzenlenemedi:', err);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Oyun kartları: altta oyun adı + sağlayıcı şeridi (platform verisinden) */
  /* ------------------------------------------------------------------ */

  /** Kartın React verisinden oyun nesnesini okur (salt okunur). */
  const kartOyun = (kart) => {
    try {
      const k = Object.keys(kart).find((x) => x.startsWith('__reactFiber$'));
      let f = k && kart[k];
      for (let i = 0; i < 5 && f; i++, f = f.return) {
        const g = f.memoizedProps?.game;
        if (g && g.name) return g;
      }
    } catch {}
    return null;
  };

  /**
   * "Ayın Oyunları" bannerındaki küçük kapaklar da .game-card; bunlara kart
   * süslemesi (hover adı, çevrimiçi, kar) uygulanmaz, banner kendi stilini alır.
   * React bileşen adıyla tanınır; ad değişirse satır içi degrade zemin yedek.
   */
  const ayinBanner = (kart) => {
    try {
      const k = Object.keys(kart).find((x) => x.startsWith('__reactFiber$'));
      let f = k && kart[k];
      for (let i = 0; i < 14 && f; i++, f = f.return) {
        const ad = typeof f.type === 'function' || typeof f.type === 'object' ? f.type?.displayName || f.type?.name || '' : '';
        if (/GameOfMonth/i.test(ad)) {
          return kart.closest('[style*="gradient"]') || kart.parentElement?.parentElement?.parentElement || null;
        }
      }
    } catch {}
    return kart.closest('[data-slider-track] [style*="linear-gradient"]:has(> * > * > .game-card)');
  };

  /** Banner kapağını işaretler, daha önce eklenmiş süslemeleri geri alır. */
  const ayinHazirla = (kart, banner) => {
    kart.dataset.spAyinKart = '';
    banner.dataset.spAyin = '';
    banner.parentElement.dataset.spAyinKap = '';
    if ('spKart' in kart.dataset) {
      delete kart.dataset.spKart;
      delete kart.parentElement.dataset.spKartKap;
    }
    kart.querySelectorAll(':scope > .sp-kart-ad, :scope > .sp-kart-alt, :scope > .sp-kar').forEach((e) => e.remove());
  };

  /** Metinden sabit 32-bit sayı (FNV-1a). */
  const ozet = (s) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    return h >>> 0;
  };

  /**
   * Demo çevrimiçi sayısı (yalnızca DEMO_DATA açıkken, metinde "(DEMO)" ile).
   * Oyun adından türetilir: aynı oyun her yerde ve her yenilemede aynı sayıyı
   * gösterir; 15 dakikada bir en fazla ±%8 oynar.
   */
  const CEVRIMICI_ARALIK = 15 * 60 * 1000;
  const demoCevrimici = (ad) => {
    const taban = 8 + Math.round(342 * Math.pow(ozet(`sp:${ad}`) / 2 ** 32, 1.6));
    const dilim = Math.floor(Date.now() / CEVRIMICI_ARALIK);
    const oyna = 0.92 + 0.16 * (ozet(`${ad}#${dilim}`) / 2 ** 32);
    return Math.round(taban * oyna);
  };

  /** Kartın içine bir kez eklenen öğe (tıklama alttaki bağlantıya gider). */
  const kartOge = (kart, sinif, html) => {
    let e = kart.querySelector(`:scope > .${sinif}`);
    if (!e) {
      e = document.createElement('div');
      e.className = sinif;
      e.setAttribute('aria-hidden', 'true'); // ad zaten bağlantının aria-label'ında
      e.innerHTML = html;
      kart.appendChild(e);
    }
    return e;
  };

  /**
   * Oyun kartları: hover'da görselin altında ad + sağlayıcı; DEMO_DATA açıkken
   * kartın altında çevrimiçi sayısı ("DEMO" etiketiyle). React aynı kartı başka
   * bir oyunla yeniden kullanırsa (slider) içerik güncellenir.
   */
  const kartlarUygula = () => {
    const lang = (document.documentElement.lang || 'tr').slice(0, 2).toLowerCase();
    const dilim = Math.floor(Date.now() / CEVRIMICI_ARALIK);
    for (const kart of document.querySelectorAll('.game-card')) {
      if ('spAyinKart' in kart.dataset) continue;
      const a = kart.querySelector(':scope > a[href]');
      if (!a) continue;
      const banner = ayinBanner(kart);
      if (banner) {
        ayinHazirla(kart, banner);
        continue;
      }
      const g = kartOyun(kart);
      const ad = g?.name || a.getAttribute('aria-label') || '';
      const saglayici = g?.displayOperator || '';
      const imza = `${ad}|${saglayici}|${DEMO_DATA ? dilim : ''}|${lang}`;
      if (kart.dataset.spKart === imza) continue;

      // Hover adı (görselin üstünde; tıklamayı engellemez)
      const ust = kartOge(kart, 'sp-kart-ad', '<b></b><span></span>');
      ust.firstChild.textContent = ad;
      ust.lastChild.textContent = saglayici.toLocaleUpperCase('en-US'); // tr'de "İ" olmasın
      ust.lastChild.hidden = !saglayici;

      // Çevrimiçi sayısı (yalnızca demo)
      if (DEMO_DATA) {
        const alt = kartOge(kart, 'sp-kart-alt', '<span class="sp-kart-on"><i></i></span>');
        if (!alt.dataset.tik) {
          alt.dataset.tik = '1';
          alt.addEventListener('click', () => kart.querySelector(':scope > a[href]')?.click());
        }
        const sayi = demoCevrimici(ad).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US');
        alt.querySelector('i').textContent = lang === 'tr' ? `${sayi} çevrimiçi` : `${sayi} online`;
      }
      kart.dataset.spKart = imza;
      kart.parentElement.dataset.spKartKap = '';
    }
  };
  // Çevrimiçi sayıları 15 dakikalık dilim değişince yenilensin
  if (DEMO_DATA) setInterval(kartlarUygula, 60 * 1000);

  /* ------------------------------------------------------------------------
   * Kar modu (SNOW_MODE)
   * Yağış: sayfanın üstünde tam ekran, tıklanamaz bir canvas. Taneler üç
   * derinlikte (uzak = küçük, soluk, yavaş); hepsi yavaşça salınır, rüzgâr
   * zamanla hafifçe yön değiştirir. Sekme gizlenince durur.
   * Birikinti: hedef blokların içine eklenen <i class="sp-kar"> (görünüm
   * style.css'te). Blok başına rastgele desen kayması ve ölçek; sayfa açılışında
   * birikintiler yavaşça büyür.
   * ---------------------------------------------------------------------- */
  const KAR_HEDEF = [
    // Sayfa
    '.ui-header > .ui-header__container',
    '.ui-side-menu-v2 .ui-submenu__items',
    // Sol menü üye kartı (giriş sonrası; sınıflar hash'li → yapıdan)
    '.ui-side-menu-v2 .ui-submenu__menu > div:has(> a.ui-button):has(.progressbar-v2)',
    '.game-card',
    '[data-sp-ayin]',
    '.sp-ozel',
    '.sp-sag',
    'footer.spf',
    '.lobby-page :has(> a.ui-link[aria-label] > p.ui-typography + .ui-image-loader-wrapper) > a.ui-link',
    // CMS bloğu (shadow root): hero ve kategori kartları
    '.sp-hero',
    '.sp-kart',
    '.sp-kat-kart',
    '.sp-kat-btn',
  ].join(',');

  /** Birikinti aranacak kökler: sayfa + CMS bloklarının shadow root'ları (mount ekler). */
  const karKokler = new Set([document]);

  const karYiginlar = () => {
    // Sayfa açıldıktan sonra çizilen bloklarda (SPA geçişi, slider) büyüme animasyonu yok
    const anlik = performance.now() > 20000;
    for (const kok of karKokler) {
      let hedefler;
      try {
        hedefler = kok.querySelectorAll(KAR_HEDEF);
      } catch {
        continue;
      }
      for (const el of hedefler) {
        if ('spAyinKart' in el.dataset || el.querySelector(':scope > .sp-kar')) continue;
        const b = el.getBoundingClientRect();
        if (b.width < 60) continue; // gizli/çizilmemiş: sonraki turda tekrar denenir
        if (getComputedStyle(el).position === 'static') el.dataset.spKarKonum = '';
        const kar = document.createElement('i');
        kar.className = 'sp-kar';
        kar.setAttribute('aria-hidden', 'true');
        const olcek = b.width < 200 ? 0.72 : b.width < 420 ? 0.86 : 1;
        kar.style.cssText =
          `--kar-o:${olcek};--kar-g:${(0.85 + Math.random() * 0.4).toFixed(2)};` +
          `--kar-x:${Math.round(Math.random() * 160)}px;--kar-gecikme:${(Math.random() * 2.5).toFixed(2)}s`;
        if (anlik) kar.dataset.anlik = '';
        el.append(kar);
      }
    }
  };

  const karYagis = () => {
    if (document.getElementById('sp-kar-yagis')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const c = document.createElement('canvas');
    c.id = 'sp-kar-yagis';
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483000';
    document.body.append(c);
    const ctx = c.getContext('2d');
    if (!ctx) return;

    // Yumuşak kenarlı tane: bir kez çizilir, her karede ölçeklenerek basılır
    const tane = document.createElement('canvas');
    tane.width = tane.height = 64;
    const tc = tane.getContext('2d');
    const grad = tc.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.62, 'rgba(232,240,255,0.4)');
    grad.addColorStop(1, 'rgba(232,240,255,0)');
    tc.fillStyle = grad;
    tc.fillRect(0, 0, 64, 64);

    let w = 0;
    let h = 0;
    const taneler = [];
    const yeni = (ustten) => {
      const d = Math.random() ** 2; // çoğu tane uzakta: derinlik hissi
      return {
        x: Math.random() * w,
        y: ustten ? -12 - Math.random() * 40 : Math.random() * h,
        r: 1.1 + d * 3.4 + Math.random() * 0.6,
        hiz: 16 + d * 46 + Math.random() * 10, // px/sn
        a: 0.3 + d * 0.55,
        salinim: 6 + Math.random() * 20,
        frek: 0.35 + Math.random() * 0.8,
        faz: Math.random() * Math.PI * 2,
        d,
      };
    };
    const boyutla = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = innerWidth;
      h = innerHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mobil = w < 769;
      const hedef = Math.round(Math.min(mobil ? 70 : 150, (w * h) / (mobil ? 6000 : 10000)));
      while (taneler.length < hedef) taneler.push(yeni(false));
      taneler.length = hedef;
    };
    boyutla();
    let boyutZamanlayici = 0;
    addEventListener('resize', () => {
      clearTimeout(boyutZamanlayici);
      boyutZamanlayici = setTimeout(boyutla, 200);
    });

    let son = performance.now();
    let t = 0;
    let raf = 0;
    const kare = (simdi) => {
      const dt = Math.min(0.05, (simdi - son) / 1000);
      son = simdi;
      t += dt;
      const ruzgar = Math.sin(t * 0.11) * 12 + Math.sin(t * 0.047 + 1.3) * 7; // px/sn
      ctx.clearRect(0, 0, w, h);
      for (const f of taneler) {
        f.y += f.hiz * dt;
        f.x += ruzgar * (0.35 + f.d) * dt;
        if (f.y - f.r * 2 > h) Object.assign(f, yeni(true));
        if (f.x < -30) f.x += w + 60;
        else if (f.x > w + 30) f.x -= w + 60;
        const x = f.x + Math.sin(t * f.frek + f.faz) * f.salinim;
        const boy = f.r * 3.2;
        ctx.globalAlpha = f.a;
        ctx.drawImage(tane, x - boy / 2, f.y - boy / 2, boy, boy);
      }
      raf = requestAnimationFrame(kare);
    };
    raf = requestAnimationFrame(kare);
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        son = performance.now();
        raf = requestAnimationFrame(kare);
      }
    });
  };

  if (SNOW_MODE) {
    if (document.body) karYagis();
    else document.addEventListener('DOMContentLoaded', karYagis, { once: true });
  }

  /**
   * Mobilde giriş/kayıt modal değil ayrı sayfa (/login, /registration); bu
   * sayfalarda ayırt edici sınıf yok. <html data-sp-sayfa="giris|kayit">
   * işareti style.css'teki giriş/kayıt stillerini bu sayfalara da uygular.
   */
  const sayfaIsaretle = () => {
    const yol = location.pathname.replace(/^\/[a-z]{2}(-[a-z]{2})?(?=\/)/i, '');
    const tur = /^\/login(\/|$)/.test(yol) ? 'giris' : /^\/registration(\/|$)/.test(yol) ? 'kayit' : '';
    const kok = document.documentElement;
    if (tur) {
      if (kok.dataset.spSayfa !== tur) kok.dataset.spSayfa = tur;
    } else if ('spSayfa' in kok.dataset) {
      delete kok.dataset.spSayfa;
    }
  };

  /**
   * CMS bloklarının shadow root'larını kendimiz bulup bağlarız; blokların Custom
   * JS alanında yükleyici olmasa da (yalnızca footer yüklese de) hero / kategori
   * blokları stilini alır. CMS kökleri #shadow-html-app-styles ile işaretli;
   * başka bir bileşenin shadow root'una CSS sızdırmayız.
   */
  const bakilanKonaklar = new WeakSet();
  const bloklariBul = () => {
    for (const el of document.body?.querySelectorAll('*') ?? []) {
      const sr = el.shadowRoot;
      if (!sr || bakilanKonaklar.has(el)) continue;
      if (!sr.getElementById('shadow-html-app-styles')) continue;
      bakilanKonaklar.add(el);
      mount(sr);
    }
  };

  /**
   * Hesap sayfaları (/account/...): masaüstünde menü + içerik iki sütunlu bir
   * grid; sınıflar hash'li. style.css'in seçebilmesi için işaretler:
   * <html data-sp-hesap>, grid [data-sp-hesap="izgara"], sol panel "menu",
   * sağ panel "icerik". Ayrı nitelik: data-sp-sayfa giriş/kayıt stillerini açar.
   */
  const isaretle = (el, deger) => {
    if (el && el.dataset.spHesap !== deger) el.dataset.spHesap = deger;
  };
  const hesapIsaretle = () => {
    const kok = document.documentElement;
    const yol = location.pathname.replace(/^\/[a-z]{2}(-[a-z]{2})?(?=\/)/i, '');
    const izgara = /^\/account(\/|$)/.test(yol)
      ? document.querySelector('main.layout__page-container > div:has(> div .ui-submenu__menu)')
      : null;
    if (!izgara || izgara.childElementCount < 2) {
      if ('spHesap' in kok.dataset) delete kok.dataset.spHesap;
      return;
    }
    isaretle(kok, '');
    isaretle(izgara, 'izgara');
    isaretle(izgara.firstElementChild, 'menu');
    isaretle(izgara.lastElementChild, 'icerik');
  };

  // React bölümleri geç çizer / SPA geçişlerinde yeniden çizer: değişiklikleri izle
  const vitrinler = () => {
    bloklariBul();
    sayfaIsaretle();
    hesapIsaretle();
    ozelUygula();
    sagUygula();
    bahisUygula();
    kartlarUygula();
    if (SNOW_MODE) karYiginlar();
  };
  let vitrinZamanlayici = 0;
  new MutationObserver(() => {
    clearTimeout(vitrinZamanlayici);
    vitrinZamanlayici = setTimeout(vitrinler, 150);
  }).observe(document.documentElement, { childList: true, subtree: true });
  vitrinler();

  /**
   * Thoth maskotu (bkz. THOTH_MODE). Sketchfab görüntüleyicisi 1000×1000 iframe
   * olarak W×H'lik taşmasız pencereye kırpılır; kamera modeli pencerenin ortasına
   * kaydırılır. Görüntüleyicinin ipucu ve yazıları pencere dışında kalır.
   */
  const thothKur = () => {
    const ANAHTAR = 'sp-thoth-kapali';
    const UID = 'b8c0ecaa0780458b86774b3a576bf28f';
    const IDLE = '4d39f9adcd3e48eb986bd01c8934416a';
    const SKILL = '69189e9633694ef68caf8a725f9d9e07';
    const W = 200, H = 275, BOY = 1000, PX = 700, PY = 560, FOV = 30;
    const DONGU_MS = 16000, KART_MS = 7000, ZAMAN_ASIMI_MS = 8000;

    const yavasBaglanti = () => {
      const c = navigator.connection;
      return Boolean(
        c?.saveData ||
          (c && /2g|3g/.test(c.effectiveType || '')) ||
          (c?.downlink && c.downlink < 1.5) ||
          matchMedia('(prefers-reduced-data: reduce)').matches
      );
    };
    let kapali = false;
    try {
      kapali = Boolean(localStorage.getItem(ANAHTAR));
    } catch {}
    if (
      kapali ||
      document.getElementById('sp-thoth') ||
      matchMedia('(max-width: 900px)').matches ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      yavasBaglanti()
    )
      return;

    const lang = (document.documentElement.lang || 'tr').slice(0, 2).toLowerCase();
    const metin =
      lang === 'tr'
        ? { baslik: 'SEVİYE ATLAMA BONUSU', gizle: 'Gizle', gizleEtiket: 'Karakteri gizle', kapat: 'Kartı kapat' }
        : { baslik: 'LEVEL UP BONUS', gizle: 'Hide', gizleEtiket: 'Hide character', kapat: 'Close card' };
    const zamanlayicilar = [];
    const sonra = (fn, ms) => zamanlayicilar.push(setTimeout(fn, ms));

    const st = document.createElement('style');
    st.id = 'sp-thoth-stil';
    st.textContent = `
#sp-thoth{--e:cubic-bezier(.2,.8,.2,1);position:fixed;right:12px;bottom:0;width:${W}px;height:${H}px;z-index:99990;pointer-events:none;opacity:0;translate:0 24px;transition:opacity .9s ease,translate .9s var(--e)}
#sp-thoth.sp-th-hazir{opacity:1;translate:0 0}
#sp-thoth.sp-th-gidiyor{opacity:0;translate:0 24px}
#sp-thoth .sp-th-sahne{position:absolute;inset:0;overflow:hidden}
#sp-thoth .sp-th-sahne iframe{position:absolute;left:${-PX}px;top:${-PY}px;width:${BOY}px;height:${BOY}px;border:0;pointer-events:none;background:transparent}
#sp-thoth .sp-th-isik{position:absolute;left:46%;bottom:12px;width:100px;height:14px;translate:-50% 0;border-radius:50%;background:radial-gradient(closest-side,rgb(255 212 59/.32),transparent);filter:blur(3px)}
#sp-thoth .sp-th-kar{position:absolute;left:0;top:-70px;z-index:1;width:100%;height:calc(100% + 70px);pointer-events:none;-webkit-mask:radial-gradient(75% 62% at 50% 52%,#000 50%,transparent 100%);mask:radial-gradient(75% 62% at 50% 52%,#000 50%,transparent 100%)}
#sp-thoth .sp-th-gizle{position:absolute;top:30px;right:40px;z-index:2;display:flex;align-items:center;gap:0;height:28px;padding:0 8px;border:0;border-radius:999px;background:linear-gradient(160deg,#0d1760,#08133c);box-shadow:inset 0 0 0 1px rgb(255 212 59/.45),0 8px 18px -8px rgb(0 0 0/.8);color:#fff;font:700 11px/1 "Plus Jakarta Sans",Arial,sans-serif;cursor:pointer;pointer-events:auto;transition:gap .3s var(--e),background .25s,box-shadow .25s}
#sp-thoth .sp-th-gizle span{max-width:0;overflow:hidden;white-space:nowrap;transition:max-width .3s var(--e)}
#sp-thoth .sp-th-gizle:hover,#sp-thoth .sp-th-gizle:focus-visible{gap:6px;background:linear-gradient(180deg,#ffe474,#fbc51d);color:#0b1a4f;box-shadow:0 8px 20px -6px rgb(251 197 29/.6)}
#sp-thoth .sp-th-gizle:hover span,#sp-thoth .sp-th-gizle:focus-visible span{max-width:60px}
#sp-thoth .sp-th-kart{position:absolute;right:${W - 24}px;bottom:120px;z-index:3;width:290px;opacity:0;translate:14px 8px;scale:.94;transform-origin:100% 100%;transition:opacity .5s var(--e),translate .6s var(--e),scale .6s var(--e);pointer-events:none}
#sp-thoth.sp-th-acik .sp-th-kart{opacity:1;translate:0 0;scale:1;pointer-events:auto}
#sp-thoth .sp-th-link{position:relative;isolation:isolate;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;padding:22px 22px 24px;border-radius:22px;color:#fff;text-decoration:none;background:radial-gradient(85% 75% at 25% 20%,rgb(255 212 59/.14),transparent 65%),linear-gradient(160deg,#0d1760 0%,#08133c 100%);box-shadow:0 18px 40px -20px rgb(0 0 0/.85);transition:transform .3s var(--e),box-shadow .3s var(--e)}
#sp-thoth .sp-th-link::before{content:"";position:absolute;inset:0;z-index:3;padding:1px;border-radius:inherit;background:linear-gradient(145deg,rgb(255 212 59/.5),rgb(130 156 226/.14) 35%,rgb(130 156 226/.08) 70%,rgb(255 212 59/.3));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);pointer-events:none}
#sp-thoth .sp-th-link::after{content:"";position:absolute;top:-40px;right:-40px;z-index:-1;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,rgb(255 212 59/.22),transparent 65%)}
#sp-thoth .sp-th-link:hover{transform:translateY(-4px);box-shadow:0 24px 44px -20px rgb(0 0 0/.85),0 0 36px -12px rgb(255 212 59/.45)}
#sp-thoth .sp-th-baslik{position:relative;z-index:1;font:italic 900 34px/.98 "Barlow Condensed","Arial Narrow",sans-serif;letter-spacing:.01em;text-shadow:0 4px 24px rgb(0 0 0/.35)}
#sp-thoth .sp-th-ok{position:absolute;right:14px;bottom:14px;z-index:2;display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:rgb(130 156 226/.14);box-shadow:inset 0 0 0 1px rgb(130 156 226/.2);color:#ffd43b;transition:background-color .3s,color .3s,transform .3s var(--e)}
#sp-thoth .sp-th-ok::before{content:"";width:8px;height:8px;margin-left:-3px;border-top:2.5px solid currentColor;border-right:2.5px solid currentColor;border-radius:1px;transform:rotate(45deg)}
#sp-thoth .sp-th-link:hover .sp-th-ok{background:#ffd43b;color:#0b1a4f;transform:translateX(3px)}
#sp-thoth .sp-th-sure{position:absolute;left:18px;right:18px;bottom:0;z-index:4;height:2px;border-radius:2px;background:linear-gradient(90deg,#ffe474,#fbc51d);transform-origin:left;scale:0 1}
#sp-thoth.sp-th-acik .sp-th-sure{animation:sp-th-sure ${KART_MS}ms linear both}
#sp-thoth .sp-th-kart:hover .sp-th-sure{animation-play-state:paused}
@keyframes sp-th-sure{from{scale:1 1}to{scale:0 1}}
#sp-thoth .sp-th-kapat{position:absolute;top:-8px;left:-8px;z-index:5;display:grid;place-items:center;width:24px;height:24px;padding:0;border:0;border-radius:50%;background:#0b1a4f;box-shadow:inset 0 0 0 1px rgb(130 156 226/.4),0 6px 14px -4px rgb(0 0 0/.7);color:#a9b9e8;cursor:pointer;transition:background .2s,color .2s}
#sp-thoth .sp-th-kapat:hover{background:#ffd43b;color:#0b1a4f}
#sp-thoth .sp-th-kapat svg,#sp-thoth .sp-th-gizle svg{display:block;flex:none}
#sp-thoth .sp-th-kapat svg{width:9px;height:9px}
#sp-thoth .sp-th-gizle svg{width:10px;height:10px}`;
    document.head.appendChild(st);

    const carpi =
      '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 1l8 8M9 1L1 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const kutu = document.createElement('div');
    kutu.id = 'sp-thoth';
    kutu.innerHTML = `<div class="sp-th-isik"></div><div class="sp-th-sahne"><iframe title="Thoth" allow="autoplay" tabindex="-1" aria-hidden="true"></iframe></div>${SNOW_MODE ? '<canvas class="sp-th-kar" aria-hidden="true"></canvas>' : ''}
<button class="sp-th-gizle" type="button" aria-label="${metin.gizleEtiket}">${carpi}<span>${metin.gizle}</span></button>
<div class="sp-th-kart" role="status"><button class="sp-th-kapat" type="button" aria-label="${metin.kapat}">${carpi}</button>
<a class="sp-th-link" href="/statuses"><span class="sp-th-baslik">${metin.baslik}</span><span class="sp-th-ok" aria-hidden="true"></span><span class="sp-th-sure"></span></a></div>`;
    document.body.appendChild(kutu);

    // Modelin üzerine yağan kar (SNOW_MODE): katmanlı, salınan taneler; sekme gizliyken durur.
    const kar = () => {
      const c = kutu.querySelector('.sp-th-kar');
      if (!c) return;
      const x = c.getContext('2d');
      const dpr = Math.min(devicePixelRatio || 1, 2), KW = W, KH = H + 70;
      c.width = KW * dpr;
      c.height = KH * dpr;
      x.scale(dpr, dpr);
      const yeni = (ilk) => {
        const z = Math.random();
        return { x: Math.random() * KW, y: ilk ? Math.random() * KH : -4, r: 0.6 + z * 1.9, v: 14 + z * 28, a: 0.35 + z * 0.55, f: Math.random() * 6.28, s: 0.6 + Math.random() * 1.2, g: 5 + z * 10 };
      };
      const p = Array.from({ length: 48 }, () => yeni(true));
      let son = performance.now();
      const kare = (t) => {
        if (!kutu.isConnected) return;
        const dt = Math.min((t - son) / 1000, 0.05);
        son = t;
        if (!document.hidden) {
          x.clearRect(0, 0, KW, KH);
          x.shadowColor = 'rgba(220,235,255,.9)';
          for (const k of p) {
            k.y += k.v * dt;
            k.f += k.s * dt;
            k.x += Math.sin(k.f) * k.g * dt;
            if (k.y > KH + 4 || k.x < -6 || k.x > KW + 6) Object.assign(k, yeni(false));
            x.beginPath();
            x.arc(k.x, k.y, k.r, 0, 6.283);
            x.fillStyle = `rgba(255,255,255,${k.a})`;
            x.shadowBlur = k.r * 3;
            x.fill();
          }
        }
        requestAnimationFrame(kare);
      };
      requestAnimationFrame(kare);
    };

    let dongu = 0, gorunurluk = null;
    const kartiKapat = () => kutu.classList.remove('sp-th-acik');
    const yokEt = () => {
      clearInterval(dongu);
      zamanlayicilar.forEach(clearTimeout);
      if (gorunurluk) document.removeEventListener('visibilitychange', gorunurluk);
      kutu.classList.add('sp-th-gidiyor');
      setTimeout(() => {
        kutu.remove();
        st.remove();
      }, 900);
    };
    kutu.querySelector('.sp-th-kapat').onclick = kartiKapat;
    kutu.querySelector('.sp-th-gizle').onclick = () => {
      try {
        localStorage.setItem(ANAHTAR, String(Date.now()));
      } catch {}
      yokEt();
    };
    kutu.querySelector('.sp-th-link').addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      kartiKapat();
      spaGit('/statuses');
    });

    // Kamerayı modeli pencerenin ortasına alacak şekilde kaydır (k: uzaklık, ix/iy: ince ayar px).
    const kadraj = (api, k = 13.8, ix = -6, iy = -36) => {
      const sx = PX + W / 2 - BOY / 2 + ix, sy = PY + H / 2 - BOY / 2 + iy;
      const d = [34.5, -40.94], dl = Math.hypot(d[0], d[1]);
      const wpp = (2 * dl * k * Math.tan((FOV * Math.PI) / 360)) / BOY;
      const sag = [-d[1] / dl, d[0] / dl], t0 = [6, -0.79, 60];
      const h = [t0[0] - sx * wpp * sag[0], t0[1] - sx * wpp * sag[1], t0[2] + sy * wpp];
      api.setCameraLookAt([h[0] + d[0] * k, h[1] + d[1] * k, h[2] + 30], h, 0.01);
    };

    const baslat = () => {
      const zamanAsimi = setTimeout(yokEt, ZAMAN_ASIMI_MS);
      const client = new window.Sketchfab(kutu.querySelector('iframe'));
      client.init(UID, {
        autostart: 1, preload: 1, transparent: 1, dnt: 1, camera: 0, scrollwheel: 0,
        ui_hint: 0, ui_controls: 0, ui_infos: 0, ui_watermark: 0, ui_loading: 0,
        error: () => {
          clearTimeout(zamanAsimi);
          yokEt();
        },
        success: (api) => {
          api.start();
          api.addEventListener('viewerready', () => {
            clearTimeout(zamanAsimi);
            api.setPostProcessing({ enable: false }, () => {});
            api.setBackground({ transparent: true }, () => {});
            api.setFov(FOV, () => kadraj(api));
            const bosta = () => api.setCurrentAnimationByUID(IDLE, () => api.setCycleMode('loop', () => api.play()));
            const tanit = () => {
              // Sekme gizliyse ya da zaten VIP sayfasındaysa tanıtma
              if (document.hidden || /\/statuses(\/|$)/.test(location.pathname)) return;
              api.setCurrentAnimationByUID(SKILL, () => api.setCycleMode('one', () => api.seekTo(0, () => api.play())));
              sonra(() => kutu.classList.add('sp-th-acik'), 900);
              sonra(bosta, 4400);
              sonra(() => {
                if (!kutu.querySelector('.sp-th-kart:hover')) kartiKapat();
              }, 900 + KART_MS);
            };
            bosta();
            kar();
            sonra(() => kutu.classList.add('sp-th-hazir'), 500);
            sonra(tanit, 2500);
            dongu = setInterval(tanit, DONGU_MS);
            gorunurluk = () => (document.hidden ? api.pause() : api.play());
            document.addEventListener('visibilitychange', gorunurluk);
          });
        },
      });
    };
    const yukle = () => {
      if (window.Sketchfab) return baslat();
      const s = document.createElement('script');
      s.src = 'https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js';
      s.onload = baslat;
      s.onerror = yokEt;
      document.head.appendChild(s);
    };
    // Sayfa tamamen yüklenip tarayıcı boşa çıkınca başla (ilk açılışı yavaşlatmasın)
    const bosaCikinca = () => (window.requestIdleCallback ? requestIdleCallback(yukle, { timeout: 3000 }) : setTimeout(yukle, 1500));
    if (document.readyState === 'complete') bosaCikinca();
    else addEventListener('load', bosaCikinca, { once: true });
  };

  if (THOTH_MODE) {
    if (document.body) thothKur();
    else document.addEventListener('DOMContentLoaded', thothKur, { once: true });
  }

  // Kuyruğu işle, sonraki push'ları doğrudan mount'a yönlendir
  const queued = Array.isArray(window.__spAnaRoots) ? window.__spAnaRoots : [];
  window.__spAnaRoots = { push: (...roots) => roots.forEach(mount) };

  queued.forEach(mount);
  // Sayfanın kendisi (header, lobi, footer widget'ları) her zaman; mount aynı kökü iki kez işlemez
  mount(document);
})();
