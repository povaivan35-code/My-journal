/* My Journal - full-screen picture viewer with pan and zoom */
(() => {
  const $ = id => document.getElementById(id);
  const pointers = new Map();
  let urls = [], index = 0, scale = 1, x = 0, y = 0, handlers = {};
  const paint = () => { $('viewer-img').style.transform = `translate(${x}px,${y}px) scale(${scale})`; };
  const reset = () => { scale = 1; x = y = 0; paint(); };
  /* Zoom around a screen point so the spot under the finger or cursor stays put. */
  function zoom(factor, cx, cy) {
    const box = $('viewer-stage').getBoundingClientRect();
    const px = (cx ?? box.left + box.width / 2) - box.left - box.width / 2;
    const py = (cy ?? box.top + box.height / 2) - box.top - box.height / 2;
    const next = Math.min(8, Math.max(1, scale * factor)), ratio = next / scale;
    x = px - (px - x) * ratio; y = py - (py - y) * ratio; scale = next;
    if (scale === 1) x = y = 0;
    paint();
  }
  function show(i) {
    index = (i + urls.length) % urls.length; $('viewer-img').src = urls[index];
    $('viewer-count').textContent = `${index + 1} / ${urls.length}`;
    $('viewer-prev').hidden = $('viewer-next').hidden = urls.length < 2; reset();
  }
  function open(list, actions, start = 0) {
    urls = list; handlers = actions; pointers.clear();
    $('viewer-add').hidden = !actions.add;
    show(start); if (!$('viewer').open) $('viewer').showModal();
  }
  function bind() {
    const stage = $('viewer-stage');
    $('viewer-close').onclick = () => $('viewer').close();
    $('viewer-prev').onclick = () => show(index - 1); $('viewer-next').onclick = () => show(index + 1);
    $('viewer-in').onclick = () => zoom(1.4); $('viewer-out').onclick = () => zoom(1 / 1.4); $('viewer-fit').onclick = reset;
    $('viewer-add').onclick = () => handlers.add?.();
    $('viewer-remove').onclick = () => handlers.remove(index);
    stage.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
    stage.addEventListener('dblclick', e => scale > 1 ? reset() : zoom(2.5, e.clientX, e.clientY));
    stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    stage.addEventListener('pointermove', e => {
      const last = pointers.get(e.pointerId); if (!last) return;
      const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const before = Math.hypot(last.x - other.x, last.y - other.y), after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (before) zoom(after / before, (e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
      } else { x += e.clientX - last.x; y += e.clientY - last.y; paint(); }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    ['pointerup', 'pointercancel'].forEach(type => stage.addEventListener(type, e => pointers.delete(e.pointerId)));
    $('viewer').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(index - 1); if (e.key === 'ArrowRight') show(index + 1); });
  }
  bind();
  window.Viewer = { open, close: () => $('viewer').close() };
})();
