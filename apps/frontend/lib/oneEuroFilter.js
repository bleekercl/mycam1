/**
 * One-Euro Filter — adaptive low-pass filter for noisy signals.
 *
 * Smooth when the signal is still, responsive when it moves fast.
 * Reference: Casiez, Roussel & Vogel, CHI 2012.
 *
 * @param {number} minCutoff  — minimum cutoff frequency (lower = smoother)
 * @param {number} beta       — speed coefficient (higher = more responsive to fast moves)
 * @param {number} dCutoff    — cutoff for derivative smoothing
 */
export class OneEuroFilter {
  constructor(initialValue = 0, { minCutoff = 1.0, beta = 0.007, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = initialValue;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  _alpha(cutoff, dt) {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dt);
  }

  filter(x, timestamp) {
    if (this.tPrev === null) {
      this.xPrev = x;
      this.tPrev = timestamp;
      return x;
    }

    // dt in seconds (timestamp is in ms from performance.now())
    const dt = Math.max((timestamp - this.tPrev) / 1000, 1e-6);
    this.tPrev = timestamp;

    // Estimate derivative (speed)
    const dx = (x - this.xPrev) / dt;
    const alphaDx = this._alpha(this.dCutoff, dt);
    const dxSmoothed = alphaDx * dx + (1 - alphaDx) * this.dxPrev;
    this.dxPrev = dxSmoothed;

    // Adaptive cutoff based on speed
    const cutoff = this.minCutoff + this.beta * Math.abs(dxSmoothed);
    const alphaX = this._alpha(cutoff, dt);
    const xSmoothed = alphaX * x + (1 - alphaX) * this.xPrev;
    this.xPrev = xSmoothed;

    return xSmoothed;
  }
}
