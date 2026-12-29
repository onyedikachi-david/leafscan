import { initHeroLight } from './light.js';

const PRESET_KEY = 'leafscan-preset';
const APPEARANCE_KEY = 'leafscan-appearance';

const SCREENS = [
  { id: 'onboarding', title: 'Welcome Flow', sub: 'Clean, guided first launch', kind: 'workspace', src: 'screenshots/01-onboarding.png', wide: false, night: false },
  { id: 'home-light', title: 'Home · Light Paper', sub: 'Quick tools, recent scans & instant status', kind: 'workspace', src: 'screenshots/02-home-light.png', wide: false, night: false },
  { id: 'home-dark', title: 'Home · Dark Studio', sub: 'Comfortable low-glare scanning at night', kind: 'workspace', src: 'screenshots/03-home-dark.png', wide: false, night: true },
  { id: 'scanner-docs', title: 'Live Camera · Docs', sub: 'Single page or rapid batch scanning', kind: 'scanner', src: 'screenshots/04-scanner-docs.png', wide: false, night: true },
  { id: 'scanner-book', title: 'Book Mode · A / B Split', sub: 'Splits two facing pages automatically', kind: 'scanner', src: 'screenshots/05-scanner-book.png', wide: false, night: true },
  { id: 'crop-editor', title: 'Smart 4-Point Crop', sub: 'Auto edge detection & perspective flatten', kind: 'scanner', src: 'screenshots/06b-crop-editor.png', wide: false, night: true },
  { id: 'scan-editor', title: 'Enhance & Filter', sub: 'Magic Color, B&W, Grayscale & Rotate', kind: 'scanner', src: 'screenshots/06-scan-editor.png', wide: false, night: false },
  { id: 'document-viewer', title: 'Document Studio', sub: 'Sign, watermark, extract text & share PDF', kind: 'scanner', src: 'screenshots/07-document-viewer.png', wide: false, night: false },
  { id: 'import-files', title: 'Import Files', sub: 'File manager, photos, drives & vault backup', kind: 'tools', src: 'screenshots/08-import-files.png', wide: false, night: false },
  { id: 'convert-excel', title: 'Format Converter', sub: 'Word, Excel, PDF, JPG, Long Image & TXT', kind: 'tools', src: 'screenshots/09-convert-excel.png', wide: false, night: false },
  { id: 'files-dark', title: 'Files Vault · Dark', sub: 'Folders, grid or list view & batch merge', kind: 'workspace', src: 'screenshots/10-files-dark.png', wide: false, night: true },
  { id: 'tools-light', title: 'All Tools Hub', sub: 'Scan, import, convert & edit in one place', kind: 'workspace', src: 'screenshots/11-tools-light.png', wide: false, night: false },
  { id: 'settings-dark', title: 'Preferences & Vault', sub: 'Default filters, page size & offline backup', kind: 'workspace', src: 'screenshots/12-settings-dark.png', wide: false, night: true },
  { id: 'desktop-light', title: 'Desktop · Light Paper', sub: 'Clean sidebar layout for Mac, Windows & Linux', kind: 'desktop', src: 'screenshots/13-desktop-light.png', wide: true, night: false },
  { id: 'desktop-dark', title: 'Desktop · Dark Studio', sub: 'Full-screen document workspace on desktop', kind: 'desktop', src: 'screenshots/14-desktop-dark.png', wide: true, night: true },
];

const HERO_VIEWS = {
  home: { light: 'screenshots/02-home-light.png', dark: 'screenshots/03-home-dark.png', alt: 'Leafscan Home workspace', desktop: false },
  scanner: { light: 'screenshots/04-scanner-docs.png', dark: 'screenshots/04-scanner-docs.png', alt: 'Leafscan live camera viewfinder', desktop: false },
  book: { light: 'screenshots/05-scanner-book.png', dark: 'screenshots/05-scanner-book.png', alt: 'Leafscan Book A/B Split mode', desktop: false },
  crop: { light: 'screenshots/06b-crop-editor.png', dark: 'screenshots/06b-crop-editor.png', alt: 'Leafscan Smart 4-Point Crop', desktop: false },
  convert: { light: 'screenshots/09-convert-excel.png', dark: 'screenshots/09-convert-excel.png', alt: 'Leafscan Format Converter', desktop: false },
  desktop: { light: 'screenshots/13-desktop-light.png', dark: 'screenshots/14-desktop-dark.png', alt: 'Leafscan Desktop workspace', desktop: true },
};

const FILTER_PRESETS = [
  {
    id: 'magic',
    label: 'Magic Color',
    size: '~60 KB · A4 PDF',
    desc: 'Ideal for receipts, invoices, IDs, and highlighted notes — lifts shadows while keeping color accents vivid.',
    base: 'contrast(1.16) saturate(1.22) brightness(1.03)',
    b: 4, c: 16, w: 12,
  },
  {
    id: 'bw',
    label: 'B&W Doc',
    size: '~38 KB · A4 PDF',
    desc: 'Razor-sharp black ink on pure white paper — built for contracts, office forms, and crisp laser printing.',
    base: 'grayscale(1) contrast(1.62) brightness(1.08)',
    b: 8, c: 42, w: 28,
  },
  {
    id: 'gray',
    label: 'Grayscale',
    size: '~46 KB · A4 PDF',
    desc: 'Balanced monochrome tone that preserves fine pencil shading, stamps, and subtle printed textures.',
    base: 'grayscale(1) contrast(1.12) brightness(1.01)',
    b: 2, c: 12, w: 6,
  },
  {
    id: 'whiteboard',
    label: 'Whiteboard',
    size: '~54 KB · A4 PDF',
    desc: 'Eliminates glare from glossy whiteboards and lecture slides while making dry-erase marker ink pop.',
    base: 'contrast(1.28) saturate(1.35) brightness(1.09)',
    b: 10, c: 24, w: 22,
  },
  {
    id: 'original',
    label: 'Original',
    size: '~74 KB · A4 PDF',
    desc: 'Keeps natural lighting and authentic paper texture untouched after straightening the page.',
    base: 'contrast(1) saturate(1) brightness(1)',
    b: 0, c: 0, w: 0,
  },
];

const WORKFLOWS = [
  {
    title: 'Smart 4-Point Crop',
    src: 'screenshots/06b-crop-editor.png',
    altSrc: 'screenshots/06-scan-editor.png',
    alt: 'Smart 4-Point Crop screen',
    hasCompare: true,
    chips: ['Auto edge detect', 'Shadows removed', 'A4 & Letter ready'],
  },
  {
    title: 'Book Mode (A / B Auto-Split)',
    src: 'screenshots/05-scanner-book.png',
    alt: 'Book Mode A and B automatic page split',
    hasCompare: false,
    chips: ['One tap, two pages', 'Auto-ordered A & B', 'Zero spine shadows'],
  },
  {
    title: 'Sign, Watermark & Share PDF',
    src: 'screenshots/07-document-viewer.png',
    alt: 'Document Studio with Sign, Watermark, and PDF Export',
    hasCompare: false,
    chips: ['Handwritten ink sign', 'Custom watermark', 'Multi-page PDF'],
  },
  {
    title: 'Convert to Word, Excel & Long Image',
    src: 'screenshots/09-convert-excel.png',
    alt: 'Format Converter screen supporting Word, Excel, PDF, JPG, Long Image, and TXT',
    hasCompare: false,
    chips: ['Word & Excel export', 'Long image stitch', 'On-device text OCR'],
  },
  {
    title: 'Import Photos, PDFs & Cloud Files',
    src: 'screenshots/08-import-files.png',
    alt: 'Import Files screen with File Manager, Photo Gallery, and Vault Backup',
    hasCompare: false,
    chips: ['Gallery & PDFs', 'Cloud drive chooser', 'Portable vault backup'],
  },
];

const RELEASE_BASE = 'https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/';
const OS_DOWNLOADS = [
  { match: /Android/i, label: 'Download for Android', url: `${RELEASE_BASE}leafscan-1.0.0-android-arm64.apk` },
  { match: /iPhone|iPad|iPod/i, label: 'Download for iOS', url: `${RELEASE_BASE}leafscan-1.0.0-ios-unsigned.ipa` },
  { match: /Mac/i, label: 'Download for Mac', url: `${RELEASE_BASE}leafscan-1.0.0-macos-universal.dmg` },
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

  // 3. Accent presets (Emerald / Neutral / Ocean / Paper)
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

  // 7. Band 1: Fanned Interactive Filter Deck + Live Sliders + Consumer Summary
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
  const summaryName = document.getElementById('summary-name');
  const summarySize = document.getElementById('summary-size');
  const summaryDesc = document.getElementById('summary-desc');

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

    if (summaryName) summaryName.textContent = preset.label;
    if (summarySize) summarySize.textContent = preset.size;
    if (summaryDesc) summaryDesc.textContent = preset.desc;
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

  // 8. Band 2: Interactive Consumer Workflows Split Panel
  const workflowBtns = [...document.querySelectorAll('[data-workflow-idx]')];
  const workflowImg = document.getElementById('workflow-img');
  const workflowTitle = document.getElementById('workflow-pane-title');
  const workflowChips = document.getElementById('workflow-chips');
  const compareToggle = document.getElementById('crop-compare-toggle');
  let activeWorkflow = 0;

  const setWorkflow = (idx) => {
    activeWorkflow = idx;
    const wf = WORKFLOWS[idx];
    workflowBtns.forEach((b, i) => b.setAttribute('aria-selected', String(i === idx)));
    if (workflowTitle) workflowTitle.textContent = wf.title;
    if (workflowImg) {
      workflowImg.src = wf.src;
      workflowImg.alt = wf.alt;
    }
    if (compareToggle) {
      compareToggle.hidden = !wf.hasCompare;
      compareToggle.querySelectorAll('button').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.homoMode === 'crop'));
      });
    }
    if (workflowChips) {
      workflowChips.innerHTML = wf.chips.map((c) => `<span class="meta-chip"><i></i>${c}</span>`).join('');
    }
  };

  workflowBtns.forEach((btn, idx) => btn.addEventListener('click', () => setWorkflow(idx)));

  document.querySelectorAll('[data-homo-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (activeWorkflow !== 0) return;
      document.querySelectorAll('[data-homo-mode]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      if (workflowImg) {
        const isCrop = btn.dataset.homoMode === 'crop';
        workflowImg.src = isCrop ? WORKFLOWS[0].src : WORKFLOWS[0].altSrc;
        workflowImg.alt = isCrop ? 'Smart 4-Point Crop handles' : 'Straightened and enhanced final scan';
      }
    });
  });

  // 9. Band 3: Screen Wall Filtering + Accessible <dialog closedby="any"> Lightbox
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

  // 10. Subtle scroll reveals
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
