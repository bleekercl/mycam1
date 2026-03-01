const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const lerp = (current, target, alpha) => current + (target - current) * alpha;

export function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }

  return [h, s, l];
}

function hueToRgb(p, q, t) {
  if (t < 0) {
    t += 1;
  }
  if (t > 1) {
    t -= 1;
  }
  if (t < 1 / 6) {
    return p + (q - p) * 6 * t;
  }
  if (t < 1 / 2) {
    return q;
  }
  if (t < 2 / 3) {
    return p + (q - p) * (2 / 3 - t) * 6;
  }
  return p;
}

export function hslToRgb(h, s, l) {
  let r;
  let g;
  let b;

  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hueToRgb(p, q, h + 1 / 3);
    g = hueToRgb(p, q, h);
    b = hueToRgb(p, q, h - 1 / 3);
  }

  return [r, g, b];
}

export function applyAdvancedAdjustments(ctx, width, height, adjustments) {
  const {
    exposure,
    whiteBalance,
    brightness,
    hue,
    saturation,
    vibrance,
    contrast,
    gamma
  } = adjustments;

  const shouldProcess =
    (exposure.enabled && Math.abs(exposure.value) > 0.001) ||
    (whiteBalance.enabled && (Math.abs(whiteBalance.temperature) > 0.001 || Math.abs(whiteBalance.tint) > 0.001)) ||
    (brightness.enabled && Math.abs(brightness.value) > 0.001) ||
    (hue.enabled && Math.abs(hue.value) > 0.001) ||
    (saturation.enabled && Math.abs(saturation.value - 1) > 0.001) ||
    (vibrance.enabled && Math.abs(vibrance.value) > 0.001) ||
    (contrast.enabled && Math.abs(contrast.value - 1) > 0.001) ||
    (gamma.enabled && Math.abs(gamma.value - 1) > 0.001);

  if (!shouldProcess) {
    return;
  }

  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const exposureMul = exposure.enabled ? Math.pow(2, exposure.value) : 1;
  const brightOffset = brightness.enabled ? brightness.value : 0;
  const contrastFactor = contrast.enabled ? contrast.value : 1;
  const gammaPower = gamma.enabled ? 1 / clamp(gamma.value, 0.2, 3) : 1;
  const hueShift = hue.enabled ? hue.value / 360 : 0;
  const satFactor = saturation.enabled ? saturation.value : 1;
  const vibranceAmount = vibrance.enabled ? vibrance.value : 0;
  const tempShift = whiteBalance.enabled ? whiteBalance.temperature : 0;
  const tintShift = whiteBalance.enabled ? whiteBalance.tint : 0;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] / 255;
    let g = data[i + 1] / 255;
    let b = data[i + 2] / 255;

    r *= exposureMul;
    g *= exposureMul;
    b *= exposureMul;

    const tempNorm = tempShift / 100;
    r += tempNorm * 0.08;
    b -= tempNorm * 0.08;

    const tintNorm = tintShift / 100;
    g -= tintNorm * 0.06;
    r += tintNorm * 0.03;
    b += tintNorm * 0.03;

    r += brightOffset;
    g += brightOffset;
    b += brightOffset;

    r = (r - 0.5) * contrastFactor + 0.5;
    g = (g - 0.5) * contrastFactor + 0.5;
    b = (b - 0.5) * contrastFactor + 0.5;

    let [h, s, l] = rgbToHsl(clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1));
    h = (h + hueShift + 1) % 1;

    const adaptiveVibrance = 1 + vibranceAmount * (1 - s);
    s = clamp(s * satFactor * adaptiveVibrance, 0, 1);

    [r, g, b] = hslToRgb(h, s, l);

    r = clamp(Math.pow(clamp(r, 0, 1), gammaPower), 0, 1);
    g = clamp(Math.pow(clamp(g, 0, 1), gammaPower), 0, 1);
    b = clamp(Math.pow(clamp(b, 0, 1), gammaPower), 0, 1);

    data[i] = r * 255;
    data[i + 1] = g * 255;
    data[i + 2] = b * 255;
  }

  ctx.putImageData(image, 0, 0);
}

export function overlaySpotlight(ctx, width, height, center, intensity) {
  if (!intensity || intensity <= 0) {
    return;
  }

  const safeCenter = center || { x: width / 2, y: height / 2 };
  const radius = Math.max(width, height) * (0.55 - intensity * 0.18);
  const gradient = ctx.createRadialGradient(
    safeCenter.x,
    safeCenter.y,
    radius * 0.2,
    safeCenter.x,
    safeCenter.y,
    radius
  );

  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, `rgba(0,0,0,${0.25 + intensity * 0.35})`);

  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export function buildFilterString(adjustments) {
  const sharpness = adjustments.sharpness.enabled ? adjustments.sharpness.value : 0;
  const blurPx = sharpness < 0 ? Math.abs(sharpness) * 2 : 0;

  return [
    blurPx > 0 ? `blur(${blurPx.toFixed(2)}px)` : null,
    adjustments.brightness.enabled
      ? `brightness(${(1 + adjustments.brightness.value * 0.5).toFixed(3)})`
      : null,
    adjustments.contrast.enabled ? `contrast(${adjustments.contrast.value.toFixed(3)})` : null,
    adjustments.saturation.enabled
      ? `saturate(${adjustments.saturation.value.toFixed(3)})`
      : null,
    adjustments.hue.enabled ? `hue-rotate(${adjustments.hue.value.toFixed(2)}deg)` : null
  ]
    .filter(Boolean)
    .join(' ');
}
