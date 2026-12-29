import { initHeroLight } from './light.js';

const PRESET_KEY = 'leafscan-preset';
const APPEARANCE_KEY = 'leafscan-appearance';

const SCREENS = [
  { id: 'onboarding', title: 'Onboarding', sub: 'Drafting-grid intro', kind: 'workspace', src: 'screenshots/01-onboarding.png', wide: false, night: false },
  { id: 'home-light', title: 'Home · Light Paper', sub: 'Quick tools, Recents & bottom toast', kind: 'workspace', src: 'screenshots/02-home-light.png', wide: false, night: false },
  { id: 'home-dark', title: 'Home · Dark Studio', sub: 'Neutral Liquid Glass dock', kind: 'workspace', src: 'screenshots/03-home-dark.png', wide: false, night: true },
  { id: 'scanner-docs', title: 'Live Viewfinder · Docs', sub: 'Camera2 & WebRTC Single/Batch capture', kind: 'scanner', src: 'screenshots/04-scanner-docs.png', wide: false, night: true },
  { id: 'scanner-book', title: 'Book Mode · A / B Split', sub: 'Automatic double-page spread split', kind: 'scanner', src: 'screenshots/05-scanner-book.png', wide: false, night: true },
  { id: 'crop-editor', title: '4-Point Perspective Crop', sub: 'Rust 8×8 projective homography', kind: 'scanner', src: 'screenshots/06b-crop-editor.png', wide: false, night: true },
  { id: 'scan-editor', title: 'Enhance & Filter Studio', sub: 'Magic Color, B&W, Grayscale, Rotate', kind: 'scanner', src: 'screenshots/06-scan-editor.png', wide: false, night: false },
  { id: 'document-viewer', title: 'Document Viewer', sub: 'Sign, Watermark, OCR & PDF 1.4 export', kind: 'scanner', src: 'screenshots/07-document-viewer.png', wide: false, night: false },
  { id: 'import-files', title: 'Import Files', sub: 'File manager, Gallery, Drives & Vault', kind: 'tools', src: 'screenshots/08-import-files.png', wide: false, night: false },
  { id: 'convert-excel', title: 'Format Converter', sub: 'Word, Excel, PDF, JPG, Long Image, TXT', kind: 'tools', src: 'screenshots/09-convert-excel.png', wide: false, night: false },
  { id: 'files-dark', title: 'Files Vault · Dark', sub: 'Folders, grid/list view & batch merge', kind: 'workspace', src: 'screenshots/10-files-dark.png', wide: false, night: true },
  { id: 'tools-light', title: 'Tools Hub', sub: 'All scan, import, convert & edit tools', kind: 'workspace', src: 'screenshots/11-tools-light.png', wide: false, night: false },
  { id: 'settings-dark', title: 'Me & Preferences', sub: 'Default filters, PDF sizing & JSON backup', kind: 'workspace', src: 'screenshots/12-settings-dark.png', wide: false, night: true },
  { id: 'desktop-light', title: 'Desktop · Light Paper', sub: 'Adaptive floating Liquid Glass rail', kind: 'desktop', src: 'screenshots/13-desktop-light.png', wide: true, night: false },
  { id: 'desktop-dark', title: 'Desktop · Dark Studio', sub: 'macOS, Windows & Linux native shell', kind: 'desktop', src: 'screenshots/14-desktop-dark.png', wide: true, night: true },
];

const HERO_VIEWS = {
  home: { light: 'screenshots/02-home-light.png', dark: 'screenshots/03-home-dark.png', alt: 'Leafscan Home workspace', desktop: false },
  scanner: { light: 'screenshots/04-scanner-docs.png', dark: 'screenshots/04-scanner-docs.png', alt: 'Leafscan CamScanner Live Viewfinder', desktop: false },
  book: { light: 'screenshots/05-scanner-book.png', dark: 'screenshots/05-scanner-book.png', alt: 'Leafscan Book A/B Split Scanner', desktop: false },
  crop: { light: 'screenshots/06b-crop-editor.png', dark: 'screenshots/06b-crop-editor.png', alt: 'Leafscan 4-Point Perspective Crop Editor', desktop: false },
  convert: { light: 'screenshots/09-convert-excel.png', dark: 'screenshots/09-convert-excel.png', alt: 'Leafscan Format Converter To Excel', desktop: false },
  desktop: { light: 'screenshots/13-desktop-light.png', dark: 'screenshots/14-desktop-dark.png', alt: 'Leafscan Desktop adaptive layout', desktop: true },
};

const FILTER_PRESETS = [
  { id: 'magic', label: 'Magic Color', badge: 'DEFAULT', base: 'contrast(1.16) saturate(1.22) brightness(1.03)', b: 4, c: 16, w: 12 },
  { id: 'bw', label: 'B&W Doc', badge: 'CRISP INK', base: 'grayscale(1) contrast(1.62) brightness(1.08)', b: 8, c: 42, w: 28 },
  { id: 'gray', label: 'Grayscale', badge: 'ARCHIVAL', base: 'grayscale(1) contrast(1.12) brightness(1.01)', b: 2, c: 12, w: 6 },
  { id: 'whiteboard', label: 'Whiteboard', badge: 'CLEAN BG', base: 'contrast(1.28) saturate(1.35) brightness(1.09)', b: 10, c: 24, w: 22 },
  { id: 'original', label: 'Original', badge: 'RAW SCAN', base: 'contrast(1) saturate(1) brightness(1)', b: 0, c: 0, w: 0 },
];

const RELEASE_BASE = 'https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/';
const OS_DOWNLOADS = [
  { match: /Android/i, label: 'Download Android APK', url: `${RELEASE_BASE}leafscan-1.0.0-android-arm64.apk` },
  { match: /iPhone|iPad|iPod/i, label: 'Download for iOS', url: `${RELEASE_BASE}leafscan-1.0.0-ios-unsigned.ipa` },
  { match: /Mac/i, label: 'Download for macOS', url: `${RELEASE_BASE}leafscan-1.0.0-macos-universal.dmg` },
  { match: /Win/i, label: 'Download for Windows', url: `${RELEASE_BASE}leafscan-1.0.0-windows-x86_64-setup.exe` },
  { match: /Linux/i, label: 'Download for Linux', url: `${RELEASE_BASE}leafscan-1.0.0-linux-amd64.deb` },
];

document.addEventListener('DOMContentLoaded', () => {
  const html = document.documentElement;
  const header = document.getElementById('site-header');
  const hero = document.getElementById('hero');
  const lightCanvas = document.getElementById('hero-light');
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const mqlDark = window.matchMedia('(prefers-color-scheme: dark)');

  // 1. WebGL2 volumetric shaft of light
  const heroLight = initHeroLight(lightCanvas, hero);

  // 2. Appearance state (System / Light / Dark)
  let appearance = html.dataset.appearance || 'system';
  let currentHeroView = 'home';

  const isDarkNow = () => (appearance === 'system' ? mqlDark.matches : appearance === 'dark');

  const updateHeroImage = () => {
    const view = HERO_VIEWS[currentHeroView] || HERO_VIEWS.home;
    const img = document.getElementById('hero-shot');
    const device = document.getElementById('stage-device');
    const scene = document.getElementById('stage-scene');
    if (!img || !device || !scene) return;
    img.src = isDarkNow() ? view.dark : view.light;
    img.alt = view.alt;
    device.classList.toggle('is-desktop', view.desktop);
    scene.classList.toggle('is-desktop', view.desktop);
  };

  const applyAppearance = (next) => {
    appearance = next;
    html.dataset.appearance = next;
    const dark = isDarkNow();
    html.classList.toggle('dark', dark);
    html.classList.toggle('light', !dark);
    if (metaScheme) metaScheme.content = next === 'system' ? 'light dark' : next;
    try { localStorage.setItem(APPEARANCE_KEY, next); } catch {}
    document.querySelectorAll('[data-appearance-btn]').forEach((btn) => {
      btn.setAttribute('aria-checked', String(btn.dataset.appearanceBtn === next));
    });
    updateHeroImage();
  };

  document.querySelectorAll('[data-appearance-btn]').forEach((btn) => {
    btn.addEventListener('click', () => applyAppearance(btn.dataset.appearanceBtn));
  });
  mqlDark.addEventListener('change', () => {
    if (appearance === 'system') applyAppearance('system');
  });
  applyAppearance(appearance);

  // 3. Preset theme swatches (Emerald / Neutral / Ocean / Paper)
  const applyPreset = (id) => {
    html.dataset.preset = id;
    try { localStorage.setItem(PRESET_KEY, id); } catch {}
    document.querySelectorAll('[data-preset-choice]').forEach((el) => {
      el.setAttribute('aria-checked', String(el.dataset.presetChoice === id));
    });
    requestAnimationFrame(() => heroLight.refresh());
  };

  document.querySelectorAll('[data-preset-choice]').forEach((el) => {
    el.addEventListener('click', () => {
      applyPreset(el.dataset.presetChoice);
      const pop = document.getElementById('theme-menu');
      if (pop && pop.matches(':popover-open')) pop.hidePopover();
    });
  });
  applyPreset(html.dataset.preset || 'emerald');

  // Position theme popover cleanly below its trigger button
  const themeBtn = document.getElementById('theme-btn');
  const themeMenu = document.getElementById('theme-menu');
  if (themeBtn && themeMenu) {
    themeMenu.addEventListener('beforetoggle', (e) => {
      if (e.newState === 'open') {
        const r = themeBtn.getBoundingClientRect();
        themeMenu.style.top = `${Math.round(r.bottom + 8)}px`;
        themeMenu.style.right = `${Math.max(8, Math.round(window.innerWidth - r.right))}px`;
        themeMenu.style.left = 'auto';
      }
    });
  }

  // 4. Sticky header dark-glass over hero
  if (header && hero) {
    const syncHeader = () => {
      const rect = hero.getBoundingClientRect();
      header.classList.toggle('on-dark', rect.bottom > 110);
    };
    window.addEventListener('scroll', syncHeader, { passive: true });
    window.addEventListener('resize', syncHeader, { passive: true });
    syncHeader();
  }

  // 5. Auto-OS Download CTA detection
  const heroDl = document.getElementById('hero-download-btn');
  if (heroDl) {
    const ua = navigator.userAgent || '';
    const hit = OS_DOWNLOADS.find((d) => d.match.test(ua));
    if (hit) {
      heroDl.textContent = hit.label;
      heroDl.href = hit.url;
    }
  }

  // 6. Hero Stage screen switcher
  document.querySelectorAll('[data-hero-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentHeroView = btn.dataset.heroView;
      document.querySelectorAll('[data-hero-view]').forEach((b) => {
        b.setAttribute('aria-selected', String(b === btn));
      });
      updateHeroImage();
    });
  });

  // 7. Copy-to-clipboard pills
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    let timer;
    btn.addEventListener('click', async () => {
      const text = btn.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      btn.classList.add('is-done');
      clearTimeout(timer);
      timer = setTimeout(() => btn.classList.remove('is-done'), 1800);
    });
  });

  // 8. Band 1: Fanned Interactive Filter Deck + Live Sliders
  let activeFilterIdx = 0;
  const sliders = {
    brightness: document.getElementById('knob-brightness'),
    contrast: document.getElementById('knob-contrast'),
    whiten: document.getElementById('knob-whiten'),
  };
  const readouts = {
    brightness: document.querySelector('[data-readout="brightness"]'),
    contrast: document.querySelector('[data-readout="contrast"]'),
    whiten: document.querySelector('[data-readout="whiten"]'),
  };
  const deckCards = [...document.querySelectorAll('[data-deck-idx]')];
  const filterPills = [...document.querySelectorAll('[data-filter-idx]')];
  const jsonCode = document.getElementById('studio-json');

  const updateRangeTrack = (input) => {
    if (!input) return;
    const min = Number(input.min);
    const max = Number(input.max);
    const val = Number(input.value);
    const pct = ((val - min) / (max - min)) * 100;
    input.style.setProperty('--at', `${pct}%`);
  };

  const renderStudio = () => {
    const preset = FILTER_PRESETS[activeFilterIdx];
    const bVal = Number(sliders.brightness?.value || 0);
    const cVal = Number(sliders.contrast?.value || 0);
    const wVal = Number(sliders.whiten?.value || 0);

    if (readouts.brightness) readouts.brightness.textContent = `${bVal >= 0 ? '+' : ''}${bVal}`;
    if (readouts.contrast) readouts.contrast.textContent = `${cVal >= 0 ? '+' : ''}${cVal}`;
    if (readouts.whiten) readouts.whiten.textContent = `${wVal}%`;
    Object.values(sliders).forEach(updateRangeTrack);

    const n = deckCards.length;
    deckCards.forEach((card, idx) => {
      let off = idx - activeFilterIdx;
      if (off > n / 2) off -= n;
      if (off < -n / 2) off += n;
      card.style.setProperty('--o', String(off));
      const isFront = idx === activeFilterIdx;
      card.dataset.active = String(isFront);
      const img = card.querySelector('img');
      if (img) {
        const p = FILTER_PRESETS[idx];
        if (isFront) {
          const bMult = Math.max(0.6, 1 + (bVal + wVal * 0.25) / 100);
          const cMult = Math.max(0.6, 1 + (cVal + wVal * 0.3) / 100);
          const sat = p.id === 'bw' || p.id === 'gray' ? 0 : p.id === 'magic' ? 1.22 : p.id === 'whiteboard' ? 1.3 : 1;
          img.style.filter = `brightness(${bMult.toFixed(2)}) contrast(${cMult.toFixed(2)}) saturate(${sat})`;
        } else {
          img.style.filter = p.base;
        }
      }
    });

    filterPills.forEach((pill, idx) => {
      pill.setAttribute('aria-pressed', String(idx === activeFilterIdx));
    });

    if (jsonCode) {
      jsonCode.innerHTML = [
        `<span class="code__line"><span class="c-punc">{</span></span>`,
        `<span class="code__line">  <span class="c-prop">"filter"</span><span class="c-punc">:</span> <span class="c-str">"${preset.id}"</span><span class="c-punc">,</span></span>`,
        `<span class="code__line">  <span class="c-prop">"brightness"</span><span class="c-punc">:</span> <span class="c-num">${bVal}</span><span class="c-punc">,</span></span>`,
        `<span class="code__line">  <span class="c-prop">"contrast"</span><span class="c-punc">:</span> <span class="c-num">${cVal}</span><span class="c-punc">,</span></span>`,
        `<span class="code__line">  <span class="c-prop">"paperWhiten"</span><span class="c-punc">:</span> <span class="c-num">${wVal}</span><span class="c-punc">,</span></span>`,
        `<span class="code__line">  <span class="c-prop">"pageSize"</span><span class="c-punc">:</span> <span class="c-str">"A4"</span></span>`,
        `<span class="code__line"><span class="c-punc">}</span></span>`,
      ].join('');
    }
  };

  const selectFilter = (idx) => {
    activeFilterIdx = idx;
    const p = FILTER_PRESETS[idx];
    if (sliders.brightness) sliders.brightness.value = String(p.b);
    if (sliders.contrast) sliders.contrast.value = String(p.c);
    if (sliders.whiten) sliders.whiten.value = String(p.w);
    renderStudio();
  };

  deckCards.forEach((card, idx) => card.addEventListener('click', () => selectFilter(idx)));
  filterPills.forEach((pill, idx) => pill.addEventListener('click', () => selectFilter(idx)));
  Object.values(sliders).forEach((s) => s && s.addEventListener('input', renderStudio));
  selectFilter(0);

  // 9. Band 2: Rust Homography Before / After toggle
  const homoImg = document.getElementById('homography-img');
  document.querySelectorAll('[data-homo-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-homo-mode]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      if (homoImg) {
        const isCrop = btn.dataset.homoMode === 'crop';
        homoImg.src = isCrop ? 'screenshots/06b-crop-editor.png' : 'screenshots/06-scan-editor.png';
        homoImg.alt = isCrop ? '4-Point Perspective Crop Handles' : 'Dewarped and Enhanced Document';
      }
    });
  });

  // 10. Band 3: Screen Wall Filtering + Accessible <dialog closedby="any"> Lightbox
  const wallEl = document.getElementById('screens-wall');
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbTitle = document.getElementById('lightbox-title');
  const lbSub = document.getElementById('lightbox-sub');
  let activeLightboxIdx = 0;

  if (wallEl) {
    wallEl.innerHTML = SCREENS.map((s, idx) => `
      <li class="screen-cell${s.wide ? ' screen-cell--wide' : ''}${s.night ? ' screen-cell--night' : ''}" data-kind="${s.kind}">
        <button type="button" class="screen-cell__btn" data-open-shot="${idx}" aria-label="Inspect ${s.title} screenshot">
          <span class="screen-cell__art">
            <img class="screen-cell__shot" src="${s.src}" alt="${s.title} — ${s.sub}" loading="lazy" decoding="async" />
          </span>
          <span class="screen-cell__foot">
            <span>
              <span class="screen-cell__title">${s.title}</span>
              <span class="screen-cell__sub">${s.sub}</span>
            </span>
            <span class="screen-cell__open" aria-hidden="true">Inspect ↗</span>
          </span>
        </button>
      </li>
    `).join('');

    wallEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-shot]');
      if (!btn) return;
      openLightbox(Number(btn.dataset.openShot));
    });
  }

  const showLightboxAt = (idx) => {
    activeLightboxIdx = (idx + SCREENS.length) % SCREENS.length;
    const item = SCREENS[activeLightboxIdx];
    if (lbImg) { lbImg.src = item.src; lbImg.alt = `${item.title} — ${item.sub}`; }
    if (lbTitle) lbTitle.textContent = item.title;
    if (lbSub) lbSub.textContent = item.sub;
  };

  const openLightbox = (idx) => {
    showLightboxAt(idx);
    if (lightbox && !lightbox.open) lightbox.showModal();
  };

  document.getElementById('lightbox-prev')?.addEventListener('click', () => showLightboxAt(activeLightboxIdx - 1));
  document.getElementById('lightbox-next')?.addEventListener('click', () => showLightboxAt(activeLightboxIdx + 1));
  document.getElementById('lightbox-close')?.addEventListener('click', () => lightbox?.close());

  // Safari fallback for light-dismiss clicking outside <dialog> backdrop
  lightbox?.addEventListener('click', (e) => {
    if (e.target === lightbox) lightbox.close();
  });
  lightbox?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') showLightboxAt(activeLightboxIdx - 1);
    if (e.key === 'ArrowRight') showLightboxAt(activeLightboxIdx + 1);
  });

  document.querySelectorAll('[data-kind-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.kindChoice;
      document.querySelectorAll('[data-kind-choice]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      wallEl?.querySelectorAll('.screen-cell').forEach((cell) => {
        cell.hidden = Boolean(kind && cell.dataset.kind !== kind);
      });
    });
  });

  // 11. Subtle scroll reveals
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    html.classList.add('can-reveal');
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -80px 0px', threshold: 0.05 });
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  }
});
