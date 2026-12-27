/* My Journal - custom colors and local background image */
(() => {
  const $ = id => document.getElementById(id);
  const BASE = { dark: { accent: '#9062ff', bg: '#10111a', panel: '#191c29' }, light: { accent: '#7950e8', bg: '#f2f3f8', panel: '#ffffff' } };
  const set = (accent, bg, panel, lightAccent, lightBg) => ({ dark: { accent, bg, panel }, light: { accent: lightAccent, bg: lightBg, panel: '#ffffff' } });
  const PRESETS = [
    ['Basic (ungu gelap)', BASE],
    ['Biru laut', set('#3b9cff', '#08131f', '#102033', '#1673d1', '#eef5fc')],
    ['Hijau hutan', set('#2fb98a', '#0b1612', '#13241d', '#147a58', '#eef6f2')],
    ['Merah muda', set('#f0609e', '#1a0e16', '#291724', '#c93577', '#fcf0f5')],
    ['Emas hitam', set('#d9a82e', '#0e0d0a', '#1c1a13', '#946c0a', '#f8f5ec')],
    ['Merah marun', set('#e5566d', '#180b0e', '#281318', '#b32f47', '#fbf0f1')]
  ];
  const DEFAULTS = () => ({ colors: structuredClone(BASE), dim: 0, glass: 45, dominant: true, v: 2 });
  const VARS = ['--purple', '--purple2', '--on-accent', '--bg', '--bg2', '--panel', '--panel2', '--line', '--text', '--muted', '--soft'];
  let saved = DEFAULTS(), image = null, draft = null, draftImage = null, imageURL = null, shownImage = null;

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v * (1 - t) + rgb(b)[i] * t).toString(16).padStart(2, '0')).join('');
  const luminance = hex => rgb(hex).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const textOn = hex => luminance(hex) > .18 ? '#171826' : '#f7f7fc';

  function sanitize(value) {
    const out = DEFAULTS();
    for (const mode of ['dark', 'light']) for (const key of ['accent', 'bg', 'panel']) {
      const c = value?.colors?.[mode]?.[key];
      if (/^#[0-9a-f]{6}$/i.test(c)) out.colors[mode][key] = c.toLowerCase();
    }
    const clamp = (n, min, max, d) => Number.isFinite(Number(n)) ? Math.min(max, Math.max(min, Number(n))) : d;
    if (value?.v === 2) { out.dim = clamp(value.dim, 0, 90, out.dim); out.glass = clamp(value.glass, 0, 100, out.glass); }
    out.dominant = value?.dominant !== false;
    return out;
  }

  const mode = () => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

  function apply() {
    const look = draft || saved, pic = draft ? draftImage : image, root = document.documentElement, m = mode();
    const c = look.colors[m], base = BASE[m];
    VARS.forEach(name => root.style.removeProperty(name));
    const put = (name, value) => root.style.setProperty(name, value);
    if (c.accent !== base.accent) { put('--purple', c.accent); put('--purple2', mix(c.accent, '#000000', .18)); put('--on-accent', textOn(c.accent)); }
    if (c.bg !== base.bg || c.panel !== base.panel) {
      const text = textOn(c.panel), pageText = textOn(c.bg);
      put('--bg', c.bg); put('--bg2', mix(c.panel, c.bg, .5)); put('--panel', c.panel);
      put('--panel2', mix(c.panel, text, .05)); put('--line', mix(c.panel, text, .13));
      put('--text', text); put('--muted', mix(text, c.panel, .28)); put('--soft', mix(text, c.panel, .42));
      root.style.colorScheme = text === '#171826' ? 'light' : 'dark';
      document.body.style.setProperty('--page-text', pageText);
    } else { root.style.colorScheme = ''; document.body.style.removeProperty('--page-text'); }
    if (pic !== shownImage) {
      if (imageURL) URL.revokeObjectURL(imageURL);
      imageURL = pic ? URL.createObjectURL(pic) : null; shownImage = pic;
    }
    root.classList.toggle('has-bg', Boolean(imageURL));
    put('--bg-image', imageURL ? `url("${imageURL}")` : 'none');
    root.classList.toggle('dominant', Boolean(imageURL) && look.dominant);
    put('--bg-dim', `${look.dim}%`); put('--glass', `${look.glass}%`);
    document.querySelector('meta[name="theme-color"]').content = c.bg;
  }

  function syncControls() {
    const c = draft.colors[mode()];
    $('color-accent').value = c.accent; $('color-bg').value = c.bg; $('color-panel').value = c.panel;
    $('bg-dominant').checked = draft.dominant; $('bg-dim').value = draft.dim; $('bg-glass').value = draft.glass;
    $('bg-remove').disabled = !draftImage;
    $('bg-status').textContent = draftImage ? 'Gambar latar terpasang.' : 'Belum ada gambar latar.';
    $('color-mode-label').textContent = mode() === 'light' ? 'mode terang' : 'mode gelap';
  }

  /* Downscale large photos so they do not fill browser storage. */
  async function shrink(file, max = 2560) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('encode failed')), 'image/webp', .86));
  }

  function open() {
    draft = structuredClone(saved); draftImage = image; syncControls(); $('appearance-dialog').showModal();
  }

  function bind() {
    const dialog = $('appearance-dialog');
    PRESETS.forEach(([name, colors]) => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'preset';
      button.innerHTML = `<i style="background:linear-gradient(135deg,${colors.dark.bg} 50%,${colors.dark.accent} 50%)"></i>${name}`;
      button.addEventListener('click', () => { draft.colors = structuredClone(colors); apply(); syncControls(); });
      $('preset-list').append(button);
    });
    ['accent', 'bg', 'panel'].forEach(key => $(`color-${key}`).addEventListener('input', e => { draft.colors[mode()][key] = e.target.value; apply(); }));
    $('bg-dominant').addEventListener('change', e => { draft.dominant = e.target.checked; apply(); });
    $('bg-dim').addEventListener('input', e => { draft.dim = Number(e.target.value); apply(); });
    $('bg-glass').addEventListener('input', e => { draft.glass = Number(e.target.value); apply(); });
    $('bg-pick').addEventListener('click', () => $('bg-input').click());
    $('bg-input').addEventListener('change', async e => {
      const file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      try { const blob = await shrink(file); if (!draft) return; draftImage = blob; draft.dominant = true; apply(); syncControls(); }
      catch { $('bg-status').textContent = 'Gambar tidak bisa dibaca. Coba file JPG, PNG, atau WebP.'; }
    });
    $('bg-remove').addEventListener('click', () => { draftImage = null; apply(); syncControls(); });
    $('appearance-cancel').addEventListener('click', () => dialog.close());
    $('appearance-x').addEventListener('click', () => dialog.close());
    $('appearance-save').addEventListener('click', async () => {
      try {
        await JournalDB.setSetting('appearance', draft); await JournalDB.setSetting('bgImage', draftImage);
        saved = draft; image = draftImage; dialog.close();
      } catch { $('bg-status').textContent = 'Gagal menyimpan. Penyimpanan browser mungkin penuh.'; }
    });
    dialog.addEventListener('close', () => { draft = null; draftImage = null; apply(); });
  }

  async function init() {
    saved = sanitize(await JournalDB.getSetting('appearance', null));
    image = await JournalDB.getSetting('bgImage', null);
    bind(); apply();
  }

  window.Appearance = {
    init, apply, open, sanitize, shrink,
    get settings() { return saved; },
    get image() { return image; },
    restore(look, pic) { saved = look; image = pic; apply(); }
  };
})();
