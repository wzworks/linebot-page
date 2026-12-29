/* 拖拉景點。滑鼠直接拉；手指按住把手直接拉，按住卡片約 0.3 秒也可以拉。
   Drag(cols, drop, swap)：cols 是整排欄位，drop(景點, 第幾天, 第幾個)，swap(第幾天, 第幾天)。 */
const Drag = (function () {
  let now = null, hold = 0, skip = 0;
  const stopMove = e => { if (now && now.on && e.cancelable) e.preventDefault(); };
  document.addEventListener('touchmove', stopMove, { passive: false });
  document.addEventListener('click', e => { if (Date.now() < skip) { e.preventDefault(); e.stopPropagation(); } }, true); // 放開時不要當成點一下
  document.addEventListener('contextmenu', e => { if (now) e.preventDefault(); });
  document.addEventListener('keydown', e => { if (now && e.key === 'Escape') end(false); }, true);
  function begin() {
    const s = now, r = s.el.getBoundingClientRect(); s.on = true; s.dx = s.x - r.left; s.dy = s.y - r.top;
    s.ghost = s.el.cloneNode(true); s.ghost.className = (s.all ? 'colhead' : 'stop') + ' ghost'; s.ghost.style.width = r.width + 'px'; document.body.append(s.ghost);
    s.slot = document.createElement('div'); s.slot.className = 'slot'; s.el.classList.add('drag'); s.cols.classList.add('dragging');
    if (s.touch && navigator.vibrate) navigator.vibrate(12);
    place(); s.raf = requestAnimationFrame(roll);
  }
  function place() {
    const s = now; s.ghost.style.transform = `translate(${s.x - s.dx}px,${s.y - s.dy}px)`;
    const l = [...s.cols.querySelectorAll('.col')], gap = c => { const r = c.getBoundingClientRect(); return s.x < r.left ? r.left - s.x : s.x > r.right ? s.x - r.right : 0; };
    const col = l.reduce((a, b) => gap(b) < gap(a) ? b : a);
    if (s.all) { l.forEach(c => c.classList.toggle('drop', c === col)); s.day = l.indexOf(col); return; }
    const stops = [...col.querySelectorAll('.stop')], top = col.getBoundingClientRect().top;
    const at = stops.filter(b => { const r = b.getBoundingClientRect(); return s.y > r.top + r.height / 2; }).length, a = stops[at - 1], b = stops[at], line = col.querySelector('.line,.empty');
    const y = b ? (a ? (a.getBoundingClientRect().bottom + b.getBoundingClientRect().top) / 2 : b.getBoundingClientRect().top - 5) : a ? a.getBoundingClientRect().bottom + 6 : line ? line.getBoundingClientRect().top + 4 : top + 80;
    s.slot.style.top = (y - top - 2) + 'px'; if (s.slot.parentNode !== col) { col.append(s.slot); l.forEach(c => c.classList.toggle('drop', c === col)); }
    s.day = l.indexOf(col); s.at = at;
  }
  function roll() { // 拉到邊邊會自己捲動
    const s = now; if (!s || !s.on) return;
    const r = s.cols.getBoundingClientRect(), push = (p, a, z) => p < a + 54 ? -Math.min(14, (a + 54 - p) / 4) : p > z - 54 ? Math.min(14, (p - z + 54) / 4) : 0;
    const x = push(s.x, Math.max(0, r.left), Math.min(innerWidth, r.right)), board = s.cols.closest('.board'), own = board && getComputedStyle(board).overflowY === 'auto', y = push(s.y, 0, innerHeight);
    if (x) s.cols.scrollLeft += x; if (y) own ? board.scrollTop += y : scrollBy(0, y);
    if (x || y) place();
    s.raf = requestAnimationFrame(roll);
  }
  function end(ok) {
    const s = now; if (!s) return; now = null; clearTimeout(hold);
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel);
    if (!s.on) return;
    skip = Date.now() + 350; cancelAnimationFrame(s.raf); s.ghost.remove(); s.slot.remove(); s.el.classList.remove('drag'); s.cols.classList.remove('dragging'); s.cols.querySelectorAll('.drop').forEach(c => c.classList.remove('drop'));
    if (ok && s.all) s.swap(s.from, s.day); else if (ok) s.drop(s.el.dataset.id, s.day, s.at);
  }
  function move(e) {
    const s = now; if (!s || e.pointerId !== s.id) return; s.x = e.clientX; s.y = e.clientY;
    if (s.on) return place();
    if (Math.hypot(s.x - s.x0, s.y - s.y0) > (s.touch && !s.grip ? 9 : 5)) { if (s.touch && !s.grip) end(false); else begin(); }
  }
  const up = e => { if (now && e.pointerId === now.id) end(true); }, cancel = e => { if (now && e.pointerId === now.id) end(false); };
  return function (cols, drop, swap) {
    cols.addEventListener('dragstart', e => e.preventDefault());
    cols.addEventListener('pointerdown', e => {
      const all = !!e.target.closest('.grip.day') || (e.pointerType !== 'touch' && !e.target.closest('button') && !!e.target.closest('.colhead')), el = e.target.closest(all ? '.colhead' : '.stop'); if (!el || e.button || now) return;
      now = { all: all, swap: swap, from: all ? [...cols.querySelectorAll('.col')].indexOf(el.closest('.col')) : 0, el: el, cols: cols, drop: drop, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, touch: e.pointerType === 'touch', grip: !!e.target.closest('.grip'), on: false };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
      if (now.touch && !now.grip) hold = setTimeout(() => { if (now && !now.on) begin(); }, 300);
    });
  };
})();
