/**
 * Red dot fiducial tracker.
 *
 * Detects red-colored markers on the face from a video frame using
 * HSV color thresholding + connected-component blob detection.
 *
 * Returns an array of blob centroids sorted left-to-right, which can
 * be used as custom face outline landmarks (hairline, forehead, jaw, etc.)
 */

// ---------------------------------------------------------------------------
// Color conversion
// ---------------------------------------------------------------------------

/** RGB [0-255] → HSV where H=[0,360), S=[0,1], V=[0,1] */
function rgbToHsv(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }

  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

// ---------------------------------------------------------------------------
// Threshold check
// ---------------------------------------------------------------------------

/**
 * Check if a pixel is "red" based on HSV thresholds.
 *
 * Red wraps around 0°/360° in HSV, so we check both ends:
 *   hue < lowHueMax  OR  hue > highHueMin
 *   AND saturation >= minSat
 *   AND value >= minVal
 */
function isRedPixel(r, g, b, thresholds) {
  const { lowHueMax, highHueMin, minSat, minVal } = thresholds;
  const { h, s, v } = rgbToHsv(r, g, b);
  if (s < minSat || v < minVal) return false;
  return h <= lowHueMax || h >= highHueMin;
}

// ---------------------------------------------------------------------------
// Blob detection via flood-fill connected components
// ---------------------------------------------------------------------------

/**
 * Detect red blobs in an ImageData buffer.
 *
 * @param {ImageData} imageData  — from ctx.getImageData()
 * @param {Object} thresholds    — { lowHueMax, highHueMin, minSat, minVal }
 * @param {number} minBlobSize   — minimum pixel count to keep a blob
 * @param {number} [step=2]      — sample every Nth pixel (perf vs accuracy)
 * @returns {Array<{x, y, size}>} — blob centroids in pixel coords, sorted left-to-right
 */
export function detectRedDots(imageData, thresholds, minBlobSize, step = 2) {
  const { data, width, height } = imageData;

  // 1. Build a binary mask of red pixels (downsampled by step)
  const gridW = Math.ceil(width / step);
  const gridH = Math.ceil(height / step);
  const mask = new Uint8Array(gridW * gridH);

  for (let gy = 0; gy < gridH; gy++) {
    const py = gy * step;
    for (let gx = 0; gx < gridW; gx++) {
      const px = gx * step;
      const i = (py * width + px) * 4;
      if (isRedPixel(data[i], data[i + 1], data[i + 2], thresholds)) {
        mask[gy * gridW + gx] = 1;
      }
    }
  }

  // 2. Connected components via flood-fill
  const visited = new Uint8Array(gridW * gridH);
  const blobs = [];
  const queue = [];

  for (let gy = 0; gy < gridH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      const idx = gy * gridW + gx;
      if (!mask[idx] || visited[idx]) continue;

      // BFS flood fill
      let sumX = 0, sumY = 0, count = 0;
      queue.length = 0;
      queue.push(gx, gy);
      visited[idx] = 1;

      while (queue.length > 0) {
        const cy = queue.pop();
        const cx = queue.pop();
        sumX += cx * step;
        sumY += cy * step;
        count++;

        // 4-connected neighbors
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || nx >= gridW || ny < 0 || ny >= gridH) continue;
          const ni = ny * gridW + nx;
          if (mask[ni] && !visited[ni]) {
            visited[ni] = 1;
            queue.push(nx, ny);
          }
        }
      }

      // Scale count back to full-res equivalent
      const realSize = count * step * step;
      if (realSize >= minBlobSize) {
        blobs.push({
          x: sumX / count,
          y: sumY / count,
          size: realSize
        });
      }
    }
  }

  // 3. Sort by x position (left to right)
  blobs.sort((a, b) => a.x - b.x);

  return blobs;
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

/**
 * Draw detected red dots on the canvas with connecting outline.
 *
 * Shows: green circles at each detected centroid, a polyline connecting them
 * (approximating the face outline), and a count label.
 */
export function drawRedDotOverlay(ctx, dots, width, height) {
  if (!dots || dots.length === 0) return;

  const scale = Math.max(width, height) / 1000;
  const dotRadius = Math.max(5, 7 * scale);
  const lineWidth = Math.max(2, 3 * scale);
  const fontSize = Math.round(14 * scale);

  // Draw connecting polyline (the face outline)
  if (dots.length > 1) {
    ctx.strokeStyle = '#00ff66';
    ctx.lineWidth = lineWidth;
    ctx.globalAlpha = 0.6;
    ctx.setLineDash([6 * scale, 4 * scale]);
    ctx.beginPath();
    ctx.moveTo(dots[0].x, dots[0].y);
    for (let i = 1; i < dots.length; i++) {
      ctx.lineTo(dots[i].x, dots[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Draw circles at centroids
  ctx.globalAlpha = 0.9;
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];

    // Outer ring
    ctx.strokeStyle = '#00ff66';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.beginPath();
    ctx.arc(d.x, d.y, dotRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Filled center
    ctx.fillStyle = '#00ff66';
    ctx.beginPath();
    ctx.arc(d.x, d.y, dotRadius * 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Index label
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${fontSize}px "Avenir Next", monospace`;
    ctx.fillText(`${i + 1}`, d.x + dotRadius + 3, d.y + 4);
  }

  // Status label
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(10,15,22,0.7)';
  const labelW = 200 * scale;
  ctx.fillRect(width - labelW - 16, height - 40 * scale, labelW + 8, 32 * scale);
  ctx.fillStyle = '#00ff66';
  ctx.font = `bold ${fontSize}px "Avenir Next", monospace`;
  ctx.fillText(
    `Red dots: ${dots.length} detected`,
    width - labelW - 8,
    height - 18 * scale
  );
}

// ---------------------------------------------------------------------------
// Default thresholds (tuned for red marker pen / sticker dots)
// ---------------------------------------------------------------------------

export const DEFAULT_RED_THRESHOLDS = {
  lowHueMax: 15,      // 0-15° = red-orange
  highHueMin: 340,     // 340-360° = red-magenta
  minSat: 0.35,        // not too washed out
  minVal: 0.25         // not too dark
};

export const DEFAULT_MIN_BLOB_SIZE = 30; // minimum pixel area

// ---------------------------------------------------------------------------
// Shared latest dots (written by render loop, read by UI on capture)
// ---------------------------------------------------------------------------

let _latestDots = [];
let _latestCanvasSize = { w: 0, h: 0 };

export function setLatestDots(dots, w, h) {
  _latestDots = dots;
  _latestCanvasSize = { w, h };
}

export function getLatestDots() {
  return { dots: _latestDots, ..._latestCanvasSize };
}
