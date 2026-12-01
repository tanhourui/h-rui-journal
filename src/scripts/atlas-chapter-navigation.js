// Discrete chapter navigation; never captures page scrolling outside the photos.
export function wheelPixels(event) {
  return event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1);
}
export function swipeDirection(dx, dy) {
  return Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5 ? (dx < 0 ? 1 : -1) : 0;
}
export function setupChapterNavigation(root, { current, select }) {
  let wheelTotal = 0, lastWheel = 0, wheelUsed = false;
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
  function step(direction) {
    const state = current(), next = state.index + direction;
    if (next < 0 || next >= state.count) return;
    select(next);
  }
  root.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => step(Number(button.dataset.step))));
  root.querySelectorAll('.photo-space').forEach(space => {
    space.addEventListener('wheel', event => {
      if (!matchMedia('(hover:hover) and (pointer:fine) and (min-width:1000px)').matches || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const now = performance.now();
      if (now - lastWheel > 220) { wheelTotal = 0; wheelUsed = false; }
      lastWheel = now;
      const delta = wheelPixels(event), state = current(), direction = Math.sign(delta);
      if (!direction || state.count < 2) return;
      if (wheelUsed) { event.preventDefault(); return; }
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
      if (direction) { suppressClickUntil = performance.now() + 500; step(direction); }
    });
    space.addEventListener('pointercancel', () => { touch = null; });
    space.addEventListener('click', event => {
      if (performance.now() < suppressClickUntil) { event.preventDefault(); event.stopPropagation(); }
    }, true);
  });
  return sync;
}
