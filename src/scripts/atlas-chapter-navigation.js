// Discrete chapter navigation; never captures page scrolling outside the photos.
export function wheelPixels(event) {
  return event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1);
}
export function swipeDirection(dx, dy) {
  return Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5 ? (dx < 0 ? 1 : -1) : 0;
}
export function setupChapterNavigation(root, { current, select, reduced }) {
  let busy = false, wheelTotal = 0, lastWheel = 0, wheelUsed = false;
  const sync = () => {
    const state = current();
    root.querySelectorAll('[data-era]').forEach(panel => {
      const active = panel.dataset.era === state.era;
      panel.querySelectorAll('[data-step]').forEach(button => {
        button.disabled = !active || (Number(button.dataset.step) < 0 ? state.index === 0 : state.index === state.count - 1);
      });
      if (active) panel.querySelector('[data-chapter-count]').textContent = `${String(state.index + 1).padStart(2, '0')} / ${String(state.count).padStart(2, '0')}`;
    });
  };
  async function step(direction, horizontal = false) {
    const before = current(), next = before.index + direction;
    if (busy || next < 0 || next >= before.count) return;
    busy = true;
    const panel = root.querySelector('[data-era]:not([hidden])');
    const old = panel.querySelector('[data-photo]:not([hidden])');
    const shift = amount => horizontal ? `translateX(${amount}px)` : `translateY(${amount}px)`;
    const animate = async (element, frames, duration) => {
      if (reduced() || !element.animate) return;
      const animation = element.animate(frames, { duration, easing: 'ease-out' });
      try { await animation.finished; } catch { /* Interrupted navigation is harmless. */ }
    };
    try {
      await animate(old, [{opacity:1,transform:shift(0)},{opacity:0,transform:shift(-direction * 16)}], 140);
      // A country/year selection or globe drag takes priority over an in-flight transition.
      const now = current();
      if (now.era !== before.era || now.index !== before.index) return;
      select(next);
      await animate(panel.querySelector('[data-photo]:not([hidden])'), [{opacity:0,transform:shift(direction * 16)},{opacity:1,transform:shift(0)}], 160);
    } finally { busy = false; }
  }
  root.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => step(Number(button.dataset.step), matchMedia('(pointer:coarse)').matches)));
  root.querySelectorAll('.photo-space').forEach(space => {
    space.addEventListener('wheel', event => {
      if (!matchMedia('(hover:hover) and (pointer:fine) and (min-width:1000px)').matches || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const now = performance.now();
      if (now - lastWheel > 220) { wheelTotal = 0; wheelUsed = false; }
      lastWheel = now;
      const delta = wheelPixels(event), state = current(), direction = Math.sign(delta);
      if (!direction || state.count < 2) return;
      if (wheelUsed || busy) { event.preventDefault(); return; }
      if (state.index + direction < 0 || state.index + direction >= state.count) return;
      event.preventDefault();
      if (Math.sign(wheelTotal) !== direction) wheelTotal = 0;
      wheelTotal += delta;
      if (Math.abs(wheelTotal) >= 50) { wheelUsed = true; void step(direction); }
    }, { passive: false });
    let touch = null, suppressClickUntil = 0;
    space.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' || !event.isPrimary) { touch = null; return; }
      touch = { x:event.clientX, y:event.clientY, id:event.pointerId };
    });
    space.addEventListener('pointerup', event => {
      if (!touch || event.pointerId !== touch.id) return;
      const direction = swipeDirection(event.clientX - touch.x, event.clientY - touch.y);
      touch = null;
      if (direction) { suppressClickUntil = performance.now() + 500; void step(direction, true); }
    });
    space.addEventListener('pointercancel', () => { touch = null; });
    space.addEventListener('click', event => {
      if (performance.now() < suppressClickUntil) { event.preventDefault(); event.stopPropagation(); }
    }, true);
  });
  return sync;
}
