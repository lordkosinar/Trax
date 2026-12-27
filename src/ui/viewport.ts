/** Some iOS versions never recover; then leave the page alone. */
const MAX_FAILURES = 9;

/**
 * An installed iOS app can stay shorter than the screen after the keyboard closes or the page
 * gets shorter, leaving a dark strip at the bottom. Laying the page out from scratch makes iOS
 * measure the screen again. Together with `min-height: 100vh` in styles.css.
 */
export function keepFullHeight() {
  if (!('standalone' in navigator && navigator.standalone === true)) return;

  const isTyping = () => document.activeElement?.matches('input, textarea') ?? false;
  const isShort = () =>
    matchMedia('(orientation: portrait)').matches && screen.height - innerHeight > 4;

  let failures = 0;
  const remeasure = () => {
    if (isTyping()) return;
    if (!isShort()) return void (failures = 0);
    // Wait for sheets to close, so their opening animation does not run twice.
    if (failures >= MAX_FAILURES || document.querySelector('[role="dialog"]')) return;
    failures++;
    const { documentElement: html, body } = document;
    const top = scrollY;
    html.classList.add('remeasuring');
    body.style.display = 'none';
    void body.offsetHeight;
    body.style.display = '';
    void body.offsetHeight;
    scrollTo(0, top);
    html.classList.remove('remeasuring');
  };

  let timers: number[] = [];
  // iOS needs a moment to put the keyboard away.
  const check = () => {
    timers.forEach(clearTimeout);
    timers = [150, 500, 1200].map((ms) => window.setTimeout(remeasure, ms));
  };
  for (const event of ['focusout', 'click', 'pageshow'] as const) addEventListener(event, check);
  document.addEventListener('visibilitychange', check);
  check();
}
