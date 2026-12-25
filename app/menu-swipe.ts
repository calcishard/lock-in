// Match the width at which the navigation becomes a drawer in globals.css.
export function listenForMenuSwipe(
  open: boolean,
  setOpen: (next: boolean) => void,
) {
  const mobile = window.matchMedia("(max-width: 1000px)");
  let start: { x: number; y: number; id: number; time: number } | null = null;

  function cancel() {
    start = null;
  }

  function begin(event: TouchEvent) {
    cancel();
    const target = event.target;
    if (
      !mobile.matches ||
      event.touches.length !== 1 ||
      !(target instanceof Element) ||
      !target.closest(open ? "aside, .veil" : "main") ||
      target.closest(
        "input, textarea, select, [contenteditable], [role=slider], .tablewrap, .results, dialog, [role=dialog]",
      ) ||
      (window.visualViewport && window.visualViewport.scale > 1)
    )
      return;
    const touch = event.touches[0];
    start = {
      x: touch.clientX,
      y: touch.clientY,
      id: touch.identifier,
      time: event.timeStamp,
    };
  }

  function move(event: TouchEvent) {
    if (!start) return;
    const t = event.touches[0];
    if (event.touches.length !== 1 || t.identifier !== start.id)
      return cancel();
    const dx = t.clientX - start.x;
    const dy = Math.abs(t.clientY - start.y);
    // scrolling diagonally shouldnt open the menu. pls.
    if ((dy > 12 && dy >= Math.abs(dx)) || (open ? dx : -dx) > 16) cancel();
  }

  function end(event: TouchEvent) {
    const origin = start;
    cancel();
    const t = event.changedTouches[0];
    if (
      !origin ||
      !t ||
      t.identifier !== origin.id ||
      event.touches.length ||
      !mobile.matches ||
      event.timeStamp - origin.time > 850
    )
      return;
    const travel = (t.clientX - origin.x) * (open ? -1 : 1);
    if (travel < 52 || travel < 1.75 * Math.abs(t.clientY - origin.y)) return;
    // Suppress a tap on the underlying row only when a swipe was recognized.
    if (event.cancelable) event.preventDefault();
    setOpen(!open);
  }

  function resize() {
    cancel();
    if (!mobile.matches && open) setOpen(false);
  }
  document.addEventListener("touchstart", begin, { passive: true });
  document.addEventListener("touchmove", move, { passive: true });
  document.addEventListener("touchcancel", cancel);
  document.addEventListener("touchend", end, { passive: false });
  mobile.addEventListener("change", resize);
  return () => {
    document.removeEventListener("touchstart", begin);
    document.removeEventListener("touchmove", move);
    document.removeEventListener("touchcancel", cancel);
    document.removeEventListener("touchend", end);
    mobile.removeEventListener("change", resize);
  };
}
