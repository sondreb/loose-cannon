/** Log-scale delta. A trackpad can send dozens of fractional deltas per
 * notch, and browsers report trackpad pinches as small ctrl-wheel events. */
export function wheelZoom(event: WheelEvent): number {
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 32
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 160 : 1;
  const amount = -event.deltaY * unit * (event.ctrlKey ? .009 : .0012);
  return Math.max(-.2, Math.min(.2, amount));
}

/** Apply the same relative change in the same elapsed time at any refresh rate. */
export function easeZoom(value: number, target: number, dt: number): number {
  const delta = Math.log(target / value);
  return Math.abs(delta) < .0001 ? target : value * Math.exp(delta * (1 - Math.exp(-20 * dt)));
}
