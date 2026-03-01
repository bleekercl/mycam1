/**
 * Face overlay compositing pipeline.
 *
 * Technique borrowed from Deep-Live-Cam:
 *   1. Build a convex-hull face mask from silhouette landmarks + forehead estimate
 *   2. Feather the mask edges with a Gaussian blur
 *   3. Compute a similarity transform (rotation + uniform scale + translation)
 *      that maps 5 source key-points onto 5 target key-points
 *   4. Warp the source face image via ctx.setTransform()
 *   5. Alpha-blend using the feathered mask
 *   6. (Optional) preserve the target mouth by cutting it back in
 *
 * All operations use Canvas2D — no WebGL, no ONNX.
 */

// ---------------------------------------------------------------------------
// MediaPipe 478-landmark indices for the face silhouette (36 points, CCW)
// ---------------------------------------------------------------------------
export const SILHOUETTE_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
  378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
  162, 21, 54, 103, 67, 109
];

// 5-point key indices: left eye center, right eye center, nose tip,
// left mouth corner, right mouth corner
export const KEY5 = {
  leftEye: [33, 133],    // average these for center
  rightEye: [362, 263],
  nose: 1,
  mouthLeft: 61,
  mouthRight: 291
};

// Outer lip loop (for mouth preservation mask)
export const MOUTH_OUTER_INDICES = [
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0,
  37, 39, 40, 185
];

// Left + right eyebrow top points (for forehead estimation)
const EYEBROW_INDICES = [70, 63, 105, 66, 107, 336, 296, 334, 293, 300];

// Chin point
const CHIN_INDEX = 152;

// ~91 curated landmark indices covering face features for mesh triangulation
export const FACE_MESH_INDICES = [
  // Face silhouette (36)
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
  397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
  // Left eyebrow (5)
  70, 63, 105, 66, 107,
  // Right eyebrow (5)
  336, 296, 334, 293, 300,
  // Left eye (6)
  33, 160, 158, 133, 153, 144,
  // Right eye (6)
  362, 385, 387, 263, 373, 380,
  // Nose (9)
  168, 6, 197, 195, 5, 4, 1, 98, 327,
  // Outer lips (20)
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375,
  291, 409, 270, 269, 267, 0, 37, 39, 40, 185,
  // Cheek fill (4)
  116, 345, 123, 352
];

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/** Average of a set of landmark indices → {x, y} in pixel coords. */
function avgPoint(landmarks, indices, w, h) {
  let sx = 0, sy = 0, n = 0;
  for (const i of indices) {
    const lm = landmarks[i];
    if (!lm) continue;
    sx += lm.x * w;
    sy += lm.y * h;
    n++;
  }
  return n ? { x: sx / n, y: sy / n } : { x: w / 2, y: h / 2 };
}

/** Single landmark → pixel {x, y}. */
function pt(landmarks, idx, w, h) {
  const lm = landmarks[idx];
  return lm ? { x: lm.x * w, y: lm.y * h } : { x: w / 2, y: h / 2 };
}

/** Euclidean distance. */
function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Convex hull (Andrew's monotone chain, returns CCW polygon).
 * Input: array of {x, y}.
 */
function convexHull(points) {
  const pts = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length <= 1) return pts;

  const cross = (o, a, b) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0)
      lower.pop();
    lower.push(p);
  }

  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0)
      upper.pop();
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/** Test if point (px, py) lies inside the circumcircle of triangle tri. */
function circumcircleContains(pts, tri, px, py) {
  const ax = pts[tri[0]].x, ay = pts[tri[0]].y;
  const bx = pts[tri[1]].x, by = pts[tri[1]].y;
  const cx = pts[tri[2]].x, cy = pts[tri[2]].y;

  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-10) return false;

  const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
  const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;

  const rSq = (ax - ux) ** 2 + (ay - uy) ** 2;
  const dSq = (px - ux) ** 2 + (py - uy) ** 2;
  return dSq < rSq;
}

/**
 * Bowyer-Watson Delaunay triangulation.
 * @param {Array<{x:number, y:number}>} points
 * @returns {Array<[number, number, number]>} triangle index triplets
 */
function delaunayTriangulate(points) {
  const n = points.length;
  if (n < 3) return [];

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const dx = maxX - minX || 1;
  const dy = maxY - minY || 1;
  const dmax = Math.max(dx, dy);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  // Super-triangle vertices far outside the point set
  const allPts = points.concat([
    { x: midX - 20 * dmax, y: midY - dmax },
    { x: midX, y: midY + 20 * dmax },
    { x: midX + 20 * dmax, y: midY - dmax }
  ]);

  let triangles = [[n, n + 1, n + 2]];

  for (let i = 0; i < n; i++) {
    const px = points[i].x;
    const py = points[i].y;

    const bad = [];
    for (let t = 0; t < triangles.length; t++) {
      if (circumcircleContains(allPts, triangles[t], px, py)) {
        bad.push(t);
      }
    }

    // Collect edges from bad triangles
    const edges = [];
    for (const t of bad) {
      const tri = triangles[t];
      edges.push([tri[0], tri[1]]);
      edges.push([tri[1], tri[2]]);
      edges.push([tri[2], tri[0]]);
    }

    // Remove bad triangles (reverse order)
    for (let t = bad.length - 1; t >= 0; t--) {
      triangles.splice(bad[t], 1);
    }

    // Boundary edges (appear only once — not shared by two bad triangles)
    const boundary = [];
    for (let e = 0; e < edges.length; e++) {
      let shared = false;
      for (let f = 0; f < edges.length; f++) {
        if (e !== f && edges[e][0] === edges[f][1] && edges[e][1] === edges[f][0]) {
          shared = true;
          break;
        }
      }
      if (!shared) boundary.push(edges[e]);
    }

    // New triangles from boundary edges to the inserted point
    for (const edge of boundary) {
      triangles.push([edge[0], edge[1], i]);
    }
  }

  // Discard triangles that reference super-triangle vertices
  return triangles.filter((tri) => tri[0] < n && tri[1] < n && tri[2] < n);
}

/**
 * Compute 2×3 affine transform that maps 3 source points → 3 destination points.
 * Returns { a, b, c, d, tx, ty } for ctx.setTransform(a, b, c, d, tx, ty).
 */
function computeTriAffine(src, dst) {
  const x0 = src[0].x, y0 = src[0].y;
  const x1 = src[1].x, y1 = src[1].y;
  const x2 = src[2].x, y2 = src[2].y;

  const det = x0 * (y1 - y2) - y0 * (x1 - x2) + (x1 * y2 - x2 * y1);
  if (Math.abs(det) < 1e-8) return null;

  const inv = 1 / det;
  // Inverse of [[x0,y0,1],[x1,y1,1],[x2,y2,1]]
  const i00 = (y1 - y2) * inv;
  const i01 = (y2 - y0) * inv;
  const i02 = (y0 - y1) * inv;
  const i10 = (x2 - x1) * inv;
  const i11 = (x0 - x2) * inv;
  const i12 = (x1 - x0) * inv;
  const i20 = (x1 * y2 - x2 * y1) * inv;
  const i21 = (x2 * y0 - x0 * y2) * inv;
  const i22 = (x0 * y1 - x1 * y0) * inv;

  const dx0 = dst[0].x, dy0 = dst[0].y;
  const dx1 = dst[1].x, dy1 = dst[1].y;
  const dx2 = dst[2].x, dy2 = dst[2].y;

  return {
    a:  i00 * dx0 + i01 * dx1 + i02 * dx2,
    b:  i00 * dy0 + i01 * dy1 + i02 * dy2,
    c:  i10 * dx0 + i11 * dx1 + i12 * dx2,
    d:  i10 * dy0 + i11 * dy1 + i12 * dy2,
    tx: i20 * dx0 + i21 * dx1 + i22 * dx2,
    ty: i20 * dy0 + i21 * dy1 + i22 * dy2
  };
}

// Cached Delaunay triangulation (computed once from source landmarks)
let _cachedTriangles = null;
let _cachedSourceLandmarks = null;

/**
 * Draw the source face image mesh-warped onto ctx so it conforms to the
 * target face shape. Uses per-triangle affine warping over ~91 face landmarks.
 */
function meshWarpFace(ctx, sourceImg, sourceLandmarks, targetLandmarks, w, h, mirror) {
  const srcW = sourceImg.naturalWidth || sourceImg.width || w;
  const srcH = sourceImg.naturalHeight || sourceImg.height || h;

  // Build parallel arrays of source and destination pixel positions
  const srcPoints = [];
  const dstPoints = [];

  for (const idx of FACE_MESH_INDICES) {
    const srcLm = sourceLandmarks[idx];
    const dstLm = targetLandmarks[idx];
    if (!srcLm || !dstLm) continue;
    srcPoints.push({ x: srcLm.x * srcW, y: srcLm.y * srcH });
    dstPoints.push({ x: mirror ? (1 - dstLm.x) * w : dstLm.x * w, y: dstLm.y * h });
  }

  if (srcPoints.length < 3) return;

  // Compute Delaunay triangulation once from source landmarks, then cache
  if (!_cachedTriangles || _cachedSourceLandmarks !== sourceLandmarks) {
    _cachedTriangles = delaunayTriangulate(srcPoints);
    _cachedSourceLandmarks = sourceLandmarks;
  }

  // Warp each triangle independently
  for (const [i0, i1, i2] of _cachedTriangles) {
    if (i0 >= srcPoints.length || i1 >= srcPoints.length || i2 >= srcPoints.length) continue;

    const srcTri = [srcPoints[i0], srcPoints[i1], srcPoints[i2]];
    const dstTri = [dstPoints[i0], dstPoints[i1], dstPoints[i2]];

    const xf = computeTriAffine(srcTri, dstTri);
    if (!xf) continue;

    // Expand clip triangle slightly outward from centroid to fill sub-pixel gaps
    const cx = (dstTri[0].x + dstTri[1].x + dstTri[2].x) / 3;
    const cy = (dstTri[0].y + dstTri[1].y + dstTri[2].y) / 3;
    const expand = 0.75;
    const expanded = dstTri.map((p) => {
      const d = Math.hypot(p.x - cx, p.y - cy) || 1;
      return {
        x: p.x + (p.x - cx) * expand / d,
        y: p.y + (p.y - cy) * expand / d
      };
    });

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(expanded[0].x, expanded[0].y);
    ctx.lineTo(expanded[1].x, expanded[1].y);
    ctx.lineTo(expanded[2].x, expanded[2].y);
    ctx.closePath();
    ctx.clip();
    ctx.setTransform(xf.a, xf.b, xf.c, xf.d, xf.tx, xf.ty);
    ctx.drawImage(sourceImg, 0, 0);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Color transfer (Reinhard-simplified for Canvas2D)
// ---------------------------------------------------------------------------

/**
 * Match the source face skin tone to the target face skin tone.
 * Uses mean-ratio per-channel color transfer inside the face mask region.
 *
 * @param {CanvasRenderingContext2D} tmpCtx — warped source face canvas context
 * @param {CanvasRenderingContext2D} outCtx — target frame canvas context
 * @param {HTMLCanvasElement} faceMask — face mask canvas (white = face)
 * @param {number} w — canvas width
 * @param {number} h — canvas height
 */
function applyColorTransfer(tmpCtx, outCtx, faceMask, w, h) {
  const maskCtx = faceMask.getContext('2d');
  const maskData = maskCtx.getImageData(0, 0, w, h).data;
  const srcData = tmpCtx.getImageData(0, 0, w, h);
  const tgtData = outCtx.getImageData(0, 0, w, h).data;
  const src = srcData.data;

  // Compute mean RGB for source and target inside the face mask
  let sR = 0, sG = 0, sB = 0, tR = 0, tG = 0, tB = 0, count = 0;
  for (let i = 0; i < maskData.length; i += 4) {
    if (maskData[i] < 128 || src[i + 3] < 10) continue;
    sR += src[i];
    sG += src[i + 1];
    sB += src[i + 2];
    tR += tgtData[i];
    tG += tgtData[i + 1];
    tB += tgtData[i + 2];
    count++;
  }

  if (count < 100) return; // Not enough face pixels to transfer

  const sMeanR = sR / count, sMeanG = sG / count, sMeanB = sB / count;
  const tMeanR = tR / count, tMeanG = tG / count, tMeanB = tB / count;

  // Scale factors clamped to avoid extreme shifts
  const clampScale = (s) => Math.max(0.5, Math.min(2.0, s));
  const scaleR = clampScale(tMeanR / Math.max(sMeanR, 1));
  const scaleG = clampScale(tMeanG / Math.max(sMeanG, 1));
  const scaleB = clampScale(tMeanB / Math.max(sMeanB, 1));

  // Apply per-pixel inside mask
  for (let i = 0; i < maskData.length; i += 4) {
    if (maskData[i] < 128 || src[i + 3] < 10) continue;
    src[i]     = Math.min(255, Math.round(src[i] * scaleR));
    src[i + 1] = Math.min(255, Math.round(src[i + 1] * scaleG));
    src[i + 2] = Math.min(255, Math.round(src[i + 2] * scaleB));
  }

  tmpCtx.putImageData(srcData, 0, 0);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Extract the 5 key points (pixel coords) from MediaPipe landmarks.
 * Accounts for horizontal mirror if needed.
 */
export function extractKey5(landmarks, w, h, mirror) {
  const mx = (p) => (mirror ? { x: w - p.x, y: p.y } : p);
  return {
    leftEye: mx(avgPoint(landmarks, KEY5.leftEye, w, h)),
    rightEye: mx(avgPoint(landmarks, KEY5.rightEye, w, h)),
    nose: mx(pt(landmarks, KEY5.nose, w, h)),
    mouthLeft: mx(pt(landmarks, KEY5.mouthLeft, w, h)),
    mouthRight: mx(pt(landmarks, KEY5.mouthRight, w, h))
  };
}

/**
 * Compute a similarity transform (a, b, tx, ty) that maps srcPts → dstPts.
 *
 * Uses least-squares on 5 point pairs.
 * Transform: [a -b tx] [x]     a = s·cos(θ), b = s·sin(θ)
 *            [b  a ty] [y]
 *                      [1]
 *
 * Returns { a, b, tx, ty } for use with ctx.setTransform(a, b, -b, a, tx, ty).
 * Note: canvas setTransform args are (a, b, c, d, e, f) =
 *       (a, b, -b, a, tx, ty) for a similarity transform.
 * BUT canvas uses column convention differently, so we use:
 *       ctx.setTransform(a, -b, b, a, tx, ty)  — see MDN docs.
 * Actually the correct mapping for canvas is:
 *       ctx.setTransform(a, b, -b, a, tx, ty)
 */
export function computeSimilarityTransform(srcPts, dstPts) {
  // srcPts and dstPts are arrays of {x, y}, same length
  const n = srcPts.length;
  let sxSrc = 0, sySrc = 0, sxDst = 0, syDst = 0;
  for (let i = 0; i < n; i++) {
    sxSrc += srcPts[i].x;
    sySrc += srcPts[i].y;
    sxDst += dstPts[i].x;
    syDst += dstPts[i].y;
  }
  const cxS = sxSrc / n, cyS = sySrc / n;
  const cxD = sxDst / n, cyD = syDst / n;

  let num1 = 0, num2 = 0, den = 0;
  for (let i = 0; i < n; i++) {
    const dx = srcPts[i].x - cxS;
    const dy = srcPts[i].y - cyS;
    const ex = dstPts[i].x - cxD;
    const ey = dstPts[i].y - cyD;
    num1 += dx * ex + dy * ey;
    num2 += dx * ey - dy * ex;
    den += dx * dx + dy * dy;
  }

  if (den < 1e-8) return { a: 1, b: 0, tx: cxD - cxS, ty: cyD - cyS };

  const a = num1 / den;
  const b = num2 / den;
  const tx = cxD - (a * cxS - b * cyS);
  const ty = cyD - (b * cxS + a * cyS);

  return { a, b, tx, ty };
}

/**
 * Build a feathered face mask on an offscreen canvas.
 *
 * Steps (matching Deep-Live-Cam):
 *   1. Collect face silhouette points from landmarks
 *   2. Estimate forehead points by projecting above eyebrows
 *   3. Compute convex hull of all outline + forehead points
 *   4. Fill the hull as a white polygon on a black canvas
 *   5. Shrink (erode) by drawing a slightly smaller version
 *   6. Gaussian-blur for feathered edges
 *
 * Returns an offscreen canvas (same size as w×h) with the alpha mask.
 */
export function buildFaceMask(landmarks, w, h, mirror, featherPx) {
  const feather = featherPx ?? Math.round(Math.max(w, h) * 0.02);

  // Collect silhouette points in pixel coords
  const outline = SILHOUETTE_INDICES.map((idx) => {
    const lm = landmarks[idx];
    if (!lm) return null;
    const px = mirror ? (1 - lm.x) * w : lm.x * w;
    return { x: px, y: lm.y * h };
  }).filter(Boolean);

  // Estimate forehead: project above eyebrow midline
  const browPts = EYEBROW_INDICES.map((idx) => {
    const lm = landmarks[idx];
    if (!lm) return null;
    const px = mirror ? (1 - lm.x) * w : lm.x * w;
    return { x: px, y: lm.y * h };
  }).filter(Boolean);

  const chin = (() => {
    const lm = landmarks[CHIN_INDEX];
    if (!lm) return { x: w / 2, y: h * 0.85 };
    return { x: mirror ? (1 - lm.x) * w : lm.x * w, y: lm.y * h };
  })();

  if (browPts.length > 0) {
    const browCenter = {
      x: browPts.reduce((s, p) => s + p.x, 0) / browPts.length,
      y: browPts.reduce((s, p) => s + p.y, 0) / browPts.length
    };
    const upX = browCenter.x - chin.x;
    const upY = browCenter.y - chin.y;
    const upLen = Math.hypot(upX, upY) || 1;
    const nux = upX / upLen;
    const nuy = upY / upLen;
    const projDist = dist(browCenter, chin) * 0.55;

    for (const bp of browPts) {
      outline.push({
        x: bp.x + nux * projDist,
        y: bp.y + nuy * projDist
      });
    }
  }

  const hull = convexHull(outline);
  if (hull.length < 3) return null;

  // Draw mask
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Shrink hull inward by ~4% of face size for erode effect
  const hullCenter = {
    x: hull.reduce((s, p) => s + p.x, 0) / hull.length,
    y: hull.reduce((s, p) => s + p.y, 0) / hull.length
  };
  const erode = 0.96;

  ctx.fillStyle = '#fff';
  ctx.beginPath();
  for (let i = 0; i < hull.length; i++) {
    const p = {
      x: hullCenter.x + (hull[i].x - hullCenter.x) * erode,
      y: hullCenter.y + (hull[i].y - hullCenter.y) * erode
    };
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fill();

  // Edge-aware feathering: heavy blur for wide soft edge, then restore interior
  if (feather > 0) {
    const blurred = document.createElement('canvas');
    blurred.width = w;
    blurred.height = h;
    const bCtx = blurred.getContext('2d');
    // Pass 1: heavy blur for wide soft edge
    bCtx.filter = `blur(${Math.round(feather * 1.5)}px)`;
    bCtx.drawImage(canvas, 0, 0);
    // Pass 2: restore interior to full white (keeps soft outer edge)
    bCtx.globalCompositeOperation = 'lighten';
    bCtx.filter = 'none';
    bCtx.drawImage(canvas, 0, 0);
    bCtx.globalCompositeOperation = 'source-over';
    return blurred;
  }

  return canvas;
}

/**
 * Build a mouth-region mask for mouth preservation.
 * Returns an offscreen canvas with the mouth area in white, feathered.
 */
export function buildMouthMask(landmarks, w, h, mirror, expandFactor) {
  const expand = expandFactor ?? 1.15;

  const mouthPts = MOUTH_OUTER_INDICES.map((idx) => {
    const lm = landmarks[idx];
    if (!lm) return null;
    const px = mirror ? (1 - lm.x) * w : lm.x * w;
    return { x: px, y: lm.y * h };
  }).filter(Boolean);

  if (mouthPts.length < 4) return null;

  // Expand outward from centroid
  const cx = mouthPts.reduce((s, p) => s + p.x, 0) / mouthPts.length;
  const cy = mouthPts.reduce((s, p) => s + p.y, 0) / mouthPts.length;
  const expanded = mouthPts.map((p) => ({
    x: cx + (p.x - cx) * expand,
    y: cy + (p.y - cy) * expand
  }));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fff';
  ctx.beginPath();
  for (let i = 0; i < expanded.length; i++) {
    if (i === 0) ctx.moveTo(expanded[i].x, expanded[i].y);
    else ctx.lineTo(expanded[i].x, expanded[i].y);
  }
  ctx.closePath();
  ctx.fill();

  // Feather
  const blurSize = Math.round(dist(mouthPts[0], mouthPts[Math.floor(mouthPts.length / 2)]) * 0.15);
  if (blurSize > 0) {
    const blurred = document.createElement('canvas');
    blurred.width = w;
    blurred.height = h;
    const bCtx = blurred.getContext('2d');
    bCtx.filter = `blur(${blurSize}px)`;
    bCtx.drawImage(canvas, 0, 0);
    return blurred;
  }

  return canvas;
}

/**
 * Composite a source face image onto the target frame using per-triangle
 * mesh warping so the overlay conforms to the target face shape.
 *
 * @param {CanvasRenderingContext2D} outCtx   — the output canvas context
 * @param {HTMLCanvasElement|HTMLImageElement} sourceImg — the source face image
 * @param {Object[]} sourceLandmarks — 478 landmarks of the source image (normalized)
 * @param {Object[]} targetLandmarks — 478 live landmarks (normalized)
 * @param {number} w — canvas width
 * @param {number} h — canvas height
 * @param {boolean} mirror — whether the target is mirrored
 * @param {Object} opts — { feather, preserveMouth, opacity }
 */
export function compositeFaceOverlay(
  outCtx,
  sourceImg,
  sourceLandmarks,
  targetLandmarks,
  w,
  h,
  mirror,
  opts = {}
) {
  const { feather, preserveMouth = false, opacity = 1 } = opts;

  // 1. Build feathered face mask from target landmarks
  const faceMask = buildFaceMask(targetLandmarks, w, h, mirror, feather);
  if (!faceMask) return;

  // 2. Mesh-warp source face onto a temp canvas (per-triangle affine)
  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = w;
  tmpCanvas.height = h;
  const tmpCtx = tmpCanvas.getContext('2d');

  meshWarpFace(tmpCtx, sourceImg, sourceLandmarks, targetLandmarks, w, h, mirror);

  // 2b. Post-warp seam softening: very light blur to blend triangle edges
  const softened = document.createElement('canvas');
  softened.width = w;
  softened.height = h;
  const softCtx = softened.getContext('2d');
  softCtx.filter = 'blur(0.5px)';
  softCtx.drawImage(tmpCanvas, 0, 0);
  softCtx.filter = 'none';
  // Replace tmpCanvas contents with softened version
  tmpCtx.clearRect(0, 0, w, h);
  tmpCtx.drawImage(softened, 0, 0);

  // 2c. Color transfer: match source skin tone to target
  applyColorTransfer(tmpCtx, outCtx, faceMask, w, h);

  // 3. Mask: keep only pixels inside the face hull
  tmpCtx.globalCompositeOperation = 'destination-in';
  tmpCtx.drawImage(faceMask, 0, 0);
  tmpCtx.globalCompositeOperation = 'source-over';

  // 4. If preserving mouth, cut out the mouth region so the original shows through
  if (preserveMouth) {
    const mouthMask = buildMouthMask(targetLandmarks, w, h, mirror);
    if (mouthMask) {
      tmpCtx.globalCompositeOperation = 'destination-out';
      tmpCtx.drawImage(mouthMask, 0, 0);
      tmpCtx.globalCompositeOperation = 'source-over';
    }
  }

  // 5. Alpha-blend onto the output
  outCtx.save();
  outCtx.globalAlpha = opacity;
  outCtx.drawImage(tmpCanvas, 0, 0);
  outCtx.restore();
}
