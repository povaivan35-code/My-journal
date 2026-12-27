/* My Journal - calendar, PnL, screenshots and compounding equity */
(() => {
  const $ = id => document.getElementById(id);
  const state = { month: new Date(), selectedDate: toISODate(new Date()), entries: [], settings: { startingBalance: 100, currency: 'USD', theme: 'dark' }, pendingImages: [], existingImages: [] };
  const currencyLocales = { USD: 'en-US', IDR: 'id-ID', EUR: 'de-DE' };

  function toISODate(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
  function parseISODate(value) { const [y, m, d] = value.split('-').map(Number); return new Date(y, m - 1, d); }
  function formatMoney(value, compact = false) {
    const currency = state.settings.currency || 'USD';
    try { return new Intl.NumberFormat(currencyLocales[currency] || 'en-US', { style: 'currency', currency, minimumFractionDigits: currency === 'IDR' ? 0 : 2, maximumFractionDigits: currency === 'IDR' ? 0 : 2, notation: compact ? 'compact' : 'standard' }).format(value); }
    catch { return `${currency} ${Number(value || 0).toFixed(2)}`; }
  }
  function formatDate(value, options = { year: 'numeric', month: 'long', day: 'numeric' }) { return parseISODate(value).toLocaleDateString('en-US', options); }
  function monthKey(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; }
  function escapeHTML(value = '') { return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function showToast(message) { const toast = $('toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove('show'), 2600); }
  function findEntry(date) { return state.entries.find(entry => entry.date === date); }
  function entryPnL(entry) { return Number(entry?.pnl || 0); }
  function monthlyEntries() { const key = monthKey(state.month); return state.entries.filter(entry => entry.date.startsWith(key)); }
  function monthStats() {
    const entries = monthlyEntries();
    const pnl = entries.reduce((sum, entry) => sum + entryPnL(entry), 0);
    const wins = entries.filter(entry => entryPnL(entry) > 0).length;
    const losses = entries.filter(entry => entryPnL(entry) < 0).length;
    const trades = wins + losses;
    return { pnl, wins, losses, trades, rate: trades ? wins / trades * 100 : 0 };
  }
  function currentEquity() { return Number(state.settings.startingBalance || 0) + state.entries.reduce((sum, entry) => sum + entryPnL(entry), 0); }
  function signedMoney(value) { return `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatMoney(Math.abs(value))}`; }

  function renderSummary() {
    const stats = monthStats();
    $('monthly-pnl').textContent = signedMoney(stats.pnl);
    $('monthly-pnl').className = `summary-value ${stats.pnl > 0 ? 'positive' : stats.pnl < 0 ? 'negative' : ''}`;
    $('monthly-pnl-caption').textContent = state.month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    $('total-equity').textContent = formatMoney(currentEquity());
    $('equity-caption').textContent = `Starting ${formatMoney(Number(state.settings.startingBalance || 0))} + all-time PnL`;
    $('win-rate').textContent = stats.trades ? `${stats.rate.toFixed(1)}%` : '—';
    $('win-progress').style.width = `${stats.rate}%`;
    $('win-caption').textContent = `${stats.wins} Wins / ${stats.losses} Losses`;
    $('total-trades').textContent = stats.trades.toLocaleString();
  }

  function renderCalendar() {
    const grid = $('calendar-grid');
    grid.querySelectorAll('.day-cell').forEach(node => node.remove());
    $('month-title').textContent = state.month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const year = state.month.getFullYear(), month = state.month.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const previousDays = new Date(year, month, 0).getDate();
    const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    for (let i = 0; i < totalCells; i++) {
      let date, inMonth = true;
      if (i < firstDay) { date = new Date(year, month - 1, previousDays - firstDay + i + 1); inMonth = false; }
      else if (i >= firstDay + daysInMonth) { date = new Date(year, month + 1, i - firstDay - daysInMonth + 1); inMonth = false; }
      else date = new Date(year, month, i - firstDay + 1);
      const iso = toISODate(date), entry = findEntry(iso), pnl = entryPnL(entry);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `day-cell${inMonth ? '' : ' outside-month'}${iso === state.selectedDate ? ' selected' : ''}${entry && pnl > 0 ? ' has-profit' : entry && pnl < 0 ? ' has-loss' : ''}`;
      cell.setAttribute('aria-label', `${formatDate(iso)}${entry ? `, ${signedMoney(pnl)}` : ''}`);
      cell.innerHTML = `<span class="day-number">${date.getDate()}</span>${entry ? `<span class="day-pnl ${pnl > 0 ? 'positive' : pnl < 0 ? 'negative' : ''}">${escapeHTML(signedMoney(pnl))}</span><span class="day-meta">${entry.images?.length ? `${entry.images.length} img` : ''}</span>` : '<span class="day-empty"></span>'}`;
      if (coverURL(iso)) { cell.classList.add('has-cover'); cell.style.backgroundImage = `url("${coverURL(iso)}")`; }
      cell.addEventListener('click', () => selectDate(iso));
      grid.appendChild(cell);
    }
  }

  const covers = { files: {}, urls: {} };
  function coverURL(date) { if (!covers.files[date]) return null; return covers.urls[date] ||= URL.createObjectURL(covers.files[date]); }
  function renderCover() {
    const url = coverURL(state.selectedDate);
    $('cover-preview').hidden = !url;
    if (url) $('cover-preview').querySelector('img').src = url;
  }
  async function setCover(date, blob) {
    const next = { ...covers.files };
    if (blob) next[date] = blob; else delete next[date];
    await JournalDB.setSetting('covers', next);
    if (covers.urls[date]) URL.revokeObjectURL(covers.urls[date]);
    delete covers.urls[date]; covers.files = next; renderCover(); renderCalendar();
  }
  function loadCovers(files) { Object.values(covers.urls).forEach(url => URL.revokeObjectURL(url)); covers.urls = {}; covers.files = files || {}; }

  function renderImages() {
    const list = $('image-list');
    const images = [...state.existingImages.map((image, index) => ({ ...image, source: 'saved', index })), ...state.pendingImages.map((image, index) => ({ name: image.name, type: image.type, blob: image, source: 'pending', index }))];
    $('screenshot-count').textContent = `${images.length} attached`;
    if (!images.length) { list.innerHTML = '<div class="empty-images">No screenshots yet</div>'; return; }
    list.innerHTML = '';
    images.forEach(image => {
      const url = image.source === 'pending' ? URL.createObjectURL(image.blob) : URL.createObjectURL(image.blob);
      const item = document.createElement('div'); item.className = 'image-thumb';
      const img = document.createElement('img'); img.src = url; img.alt = image.name || 'Trading screenshot';
      img.addEventListener('click', () => openImagePreview(url));
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'remove-image'; remove.textContent = '×'; remove.setAttribute('aria-label', 'Remove screenshot');
      remove.addEventListener('click', () => { if (image.source === 'saved') state.existingImages.splice(image.index, 1); else state.pendingImages.splice(image.index, 1); URL.revokeObjectURL(url); renderImages(); });
      item.append(img, remove); list.append(item);
    });
  }

  function openImagePreview(url) {
    const dialog = document.createElement('dialog'); dialog.className = 'image-dialog';
    dialog.innerHTML = '<button class="image-dialog-close" aria-label="Close">×</button><img alt="Trading screenshot preview">';
    dialog.querySelector('img').src = url;
    dialog.querySelector('button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog); dialog.showModal();
  }

  async function selectDate(date) {
    state.selectedDate = date; state.pendingImages = [];
    const entry = findEntry(date);
    state.existingImages = entry?.images ? [...entry.images] : [];
    $('selected-date-title').textContent = formatDate(date);
    $('result-input').value = entry ? entry.pnl : '';
    $('notes-input').value = entry?.notes || '';
    updateEntryPreview(); renderCalendar(); renderImages(); renderCover();
  }

  /* "150" = profit, "-150" = loss. Returns null when empty, NaN when unreadable. */
  function parseAmount(text) {
    let s = String(text).replace(/\s/g, '').replace(/−/g, '-');
    if (!s) return null;
    const dotDecimal = state.settings.currency === 'USD';
    const thousands = dotDecimal ? ',' : '.', decimal = dotDecimal ? '.' : ',';
    const grouped = new RegExp(`^[+-]?\\d{1,3}(\\${thousands}\\d{3})+(\\${decimal}\\d*)?$`);
    if (grouped.test(s)) s = s.split(thousands).join('').replace(decimal, '.');
    else s = s.replace(',', '.');
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  }

  function updateEntryPreview() {
    const parsed = parseAmount($('result-input').value), raw = parsed || 0, hasValue = Number.isFinite(parsed);
    $('currency-suffix').textContent = state.settings.currency; $('currency-prefix').textContent = { USD: '$', IDR: 'Rp', EUR: '€' }[state.settings.currency];
    const preview = $('entry-preview'); preview.textContent = `${raw > 0 ? '+' : raw < 0 ? '−' : ''}${formatMoney(Math.abs(raw))}`;
    preview.className = raw > 0 ? 'positive' : raw < 0 ? 'negative' : '';
    const status = $('entry-status'); status.textContent = !hasValue ? 'No entry' : raw > 0 ? 'Profit' : raw < 0 ? 'Loss' : 'Break-even';
    status.className = `status-pill ${raw > 0 ? 'profit' : raw < 0 ? 'loss' : 'neutral'}`;
  }

  async function saveCurrentEntry(event) {
    event.preventDefault();
    const pnlText = $('result-input').value.trim();
    const amount = parseAmount(pnlText);
    if (Number.isNaN(amount)) { showToast('Angka profit/loss tidak terbaca. Contoh: 150 atau -75.'); return; }
    const hasContent = pnlText !== '' || $('notes-input').value.trim() || state.existingImages.length || state.pendingImages.length;
    if (!hasContent) { showToast('Add a PnL result, trade count, note or screenshot first.'); return; }
    const images = [...state.existingImages, ...await Promise.all(state.pendingImages.map(async file => ({ name: file.name, type: file.type, blob: file })) )];
    const entry = { date: state.selectedDate, pnl: amount ?? 0, notes: $('notes-input').value.trim(), images, updatedAt: new Date().toISOString() };
    try {
      await JournalDB.saveEntry(entry);
      state.entries = await JournalDB.getAllEntries(); state.pendingImages = []; state.existingImages = [...images];
      renderAll(); renderImages(); updateEntryPreview(); showToast('Daily entry saved. Equity recalculated.');
    } catch (error) { console.error(error); showToast('Could not save. Your browser storage may be full.'); }
  }

  async function clearCurrentEntry() {
    if (findEntry(state.selectedDate) && !confirm('Delete this entire day entry, including its screenshots?')) return;
    try {
      await JournalDB.deleteEntry(state.selectedDate);
      state.entries = await JournalDB.getAllEntries(); state.pendingImages = []; state.existingImages = [];
      $('result-input').value = ''; $('notes-input').value = '';
      renderAll(); renderImages(); updateEntryPreview(); showToast('Daily entry cleared. Equity recalculated.');
    } catch (error) { console.error(error); showToast('Could not clear this entry.'); }
  }

  function renderAll() { renderSummary(); renderCalendar(); }

  function openMenu() { $('side-menu').classList.add('open'); $('menu-backdrop').classList.add('visible'); $('side-menu').setAttribute('aria-hidden', 'false'); $('menu-toggle').setAttribute('aria-expanded', 'true'); }
  function closeMenu() { $('side-menu').classList.remove('open'); $('menu-backdrop').classList.remove('visible'); $('side-menu').setAttribute('aria-hidden', 'true'); $('menu-toggle').setAttribute('aria-expanded', 'false'); }
  function openInfo(title, content, eyebrow = 'MY JOURNAL') { $('info-title').textContent = title; $('info-content').innerHTML = content; $('info-eyebrow').textContent = eyebrow; $('info-dialog').showModal(); }

  async function exportBackup() {
    try {
      const entries = await JournalDB.getAllEntries();
      const payload = { app: 'My Journal', version: 2, exportedAt: new Date().toISOString(), settings: state.settings, covers: Object.fromEntries(await Promise.all(Object.entries(covers.files).map(async ([date, blob]) => [date, await blobToDataURL(blob)]))), appearance: Appearance.settings, background: Appearance.image ? await blobToDataURL(Appearance.image) : null, entries: await Promise.all(entries.map(async entry => ({ ...entry, images: await Promise.all((entry.images || []).map(async image => ({ name: image.name, type: image.type, data: await blobToDataURL(image.blob) }))) }))) };
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      downloadBlob(blob, `my-journal-backup-${toISODate(new Date())}.json`); showToast('Backup exported.');
    } catch (error) { console.error(error); showToast('Backup failed.'); }
  }
  function blobToDataURL(blob) { return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); }); }
  function dataURLToBlob(dataURL) { const [header, data] = dataURL.split(','); const mime = header.match(/:(.*?);/)[1]; const binary = atob(data); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i); return new Blob([bytes], { type: mime }); }
  function downloadBlob(blob, filename) { const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }

  async function restoreBackup(file) {
    try {
      const payload = JSON.parse(await file.text());
      if (payload.app !== 'My Journal' || !Array.isArray(payload.entries) || !payload.settings) throw new Error('This file is not a valid My Journal backup.');
      if (!confirm(`Restore ${payload.entries.length} daily entries? This will replace the journal currently stored on this device.`)) return;
      const entries = payload.entries.map(entry => ({ ...entry, images: (entry.images || []).map(image => ({ name: image.name, type: image.type, blob: dataURLToBlob(image.data) })) }));
      const settings = { startingBalance: Number(payload.settings.startingBalance || 0), currency: payload.settings.currency || 'USD', theme: payload.settings.theme || 'dark' };
      const look = 'appearance' in payload ? Appearance.sanitize(payload.appearance) : Appearance.settings;
      const picture = 'background' in payload ? (payload.background ? dataURLToBlob(payload.background) : null) : Appearance.image;
      const dateImages = payload.covers ? Object.fromEntries(Object.entries(payload.covers).map(([date, data]) => [date, dataURLToBlob(data)])) : covers.files;
      await JournalDB.replaceAll(entries, { ...settings, covers: dateImages, appearance: look, bgImage: picture }); state.entries = await JournalDB.getAllEntries(); state.settings = settings; Appearance.restore(look, picture); loadCovers(dateImages); applyTheme(settings.theme); await selectDate(state.selectedDate); renderAll(); showToast('Backup restored successfully.');
    } catch (error) { console.error(error); showToast(error.message || 'Could not restore this backup.'); }
    finally { $('restore-input').value = ''; }
  }

  function applyTheme(theme) { state.settings.theme = theme; document.documentElement.dataset.theme = theme; $('dark-theme').classList.toggle('active', theme === 'dark'); $('light-theme').classList.toggle('active', theme === 'light'); Appearance.apply(); }
  async function changeTheme(theme) { applyTheme(theme); await JournalDB.setSetting('theme', theme); }

  function bindEvents() {
    $('previous-month').addEventListener('click', () => { state.month = new Date(state.month.getFullYear(), state.month.getMonth() - 1, 1); renderAll(); });
    $('next-month').addEventListener('click', () => { state.month = new Date(state.month.getFullYear(), state.month.getMonth() + 1, 1); renderAll(); });
    $('entry-form').addEventListener('submit', saveCurrentEntry);
    $('clear-entry').addEventListener('click', clearCurrentEntry);
    $('result-input').addEventListener('input', updateEntryPreview);
    $('sign-toggle').addEventListener('click', () => { const input = $('result-input'), v = input.value.trim(); input.value = /^[-−]/.test(v) ? v.slice(1) : `-${v.replace(/^\+/, '')}`; input.focus(); updateEntryPreview(); });
    $('add-cover').addEventListener('click', () => $('cover-input').click());
    $('cover-input').addEventListener('change', async event => {
      const file = event.target.files[0], date = state.selectedDate; event.target.value = '';
      if (!file) return;
      try { await setCover(date, await Appearance.shrink(file, 700)); showToast('Gambar tanggal tersimpan.'); }
      catch { showToast('Gambar tidak bisa disimpan. Coba file lain.'); }
    });
    $('remove-cover').addEventListener('click', () => setCover(state.selectedDate, null).catch(() => showToast('Gambar tidak bisa dihapus.')));
    $('add-images').addEventListener('click', () => $('image-input').click());
    $('image-input').addEventListener('change', event => {
      const files = [...event.target.files].filter(file => file.type.startsWith('image/'));
      const currentCount = state.existingImages.length + state.pendingImages.length;
      const accepted = files.slice(0, Math.max(0, 20 - currentCount));
      state.pendingImages.push(...accepted); renderImages(); event.target.value = '';
      if (files.length > accepted.length) showToast('A maximum of 20 screenshots can be attached to one day.');
    });
    $('menu-toggle').addEventListener('click', openMenu); $('close-menu').addEventListener('click', closeMenu); $('menu-backdrop').addEventListener('click', closeMenu);
    $('light-theme').addEventListener('click', () => changeTheme('light')); $('dark-theme').addEventListener('click', () => changeTheme('dark'));
    $('side-menu').addEventListener('click', async event => {
      const button = event.target.closest('[data-menu-action]'); if (!button) return;
      const action = button.dataset.menuAction; closeMenu();
      if (action === 'dashboard') { window.scrollTo({ top: 0, behavior: 'smooth' }); }
      if (action === 'settings') {
        $('starting-balance').value = state.settings.startingBalance; $('currency-select').value = state.settings.currency; $('settings-dialog').showModal();
      }
      if (action === 'equity') openInfo('Equity Overview', `<div class="info-stat"><span>Current equity</span><strong>${escapeHTML(formatMoney(currentEquity()))}</strong></div><p>Starting balance: <strong>${escapeHTML(formatMoney(Number(state.settings.startingBalance || 0)))}</strong></p><p>All-time recorded PnL: <strong>${escapeHTML(formatMoney(currentEquity() - Number(state.settings.startingBalance || 0)))}</strong></p><p>Equity is recalculated from the starting balance and every saved daily PnL entry, regardless of the month currently displayed.</p>`);
      if (action === 'backup') await exportBackup();
      if (action === 'restore') $('restore-input').click();
      if (action === 'appearance') Appearance.open();
      if (action === 'about') openInfo('About My Journal', '<p>A private, local-first trading PnL calendar. Your journal entries and screenshots stay in this browser on this device unless you export a backup.</p><p><strong>Version 2.3</strong></p>');
    });
    $('settings-form').addEventListener('submit', async event => {
      event.preventDefault(); state.settings.startingBalance = Number($('starting-balance').value || 0); state.settings.currency = $('currency-select').value;
      await JournalDB.setSetting('startingBalance', state.settings.startingBalance); await JournalDB.setSetting('currency', state.settings.currency); $('settings-dialog').close(); renderAll(); updateEntryPreview(); showToast('Account settings saved.');
    });
    $('restore-input').addEventListener('change', event => { if (event.target.files[0]) restoreBackup(event.target.files[0]); });
    document.querySelectorAll('[data-close-dialog]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
  }

  async function init() {
    try {
      await JournalDB.openDatabase();
      state.entries = await JournalDB.getAllEntries();
      state.settings.startingBalance = Number(await JournalDB.getSetting('startingBalance', 100));
      state.settings.currency = await JournalDB.getSetting('currency', 'USD');
      state.settings.theme = await JournalDB.getSetting('theme', 'dark');
      applyTheme(state.settings.theme); await Appearance.init(); loadCovers(await JournalDB.getSetting('covers', {})); bindEvents(); renderAll(); await selectDate(state.selectedDate);
      if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Service worker registration failed:', error));
    } catch (error) { console.error(error); showToast('Could not open local database. Try a current browser.'); }
  }
  init();
})();
