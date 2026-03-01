/**
 * WebSocket client for the Python face-swap sidecar (port 4001).
 *
 * Usage:
 *   const client = new FaceSwapClient();
 *   await client.connect();
 *   await client.uploadSource(file);
 *   const swappedBitmap = await client.sendFrame(canvas);
 */

const SIDECAR_HTTP = 'http://localhost:4001';
const SIDECAR_WS = 'ws://localhost:4001/ws/swap';
const RECONNECT_DELAY = 3000;

export class FaceSwapClient {
  constructor() {
    this.ws = null;
    this.connected = false;
    this._pendingResolve = null;
    this._reconnectTimer = null;
    this._disposed = false;
  }

  /** Open WebSocket connection with auto-reconnect. */
  connect() {
    if (this._disposed) return;
    this._clearReconnect();

    return new Promise((resolve) => {
      const ws = new WebSocket(SIDECAR_WS);
      ws.binaryType = 'arraybuffer';

      ws.onopen = () => {
        this.ws = ws;
        this.connected = true;
        console.log('[FaceSwap] WebSocket connected');
        resolve(true);
      };

      ws.onmessage = (event) => {
        if (this._pendingResolve && event.data instanceof ArrayBuffer) {
          const cb = this._pendingResolve;
          this._pendingResolve = null;
          const blob = new Blob([event.data], { type: 'image/jpeg' });
          createImageBitmap(blob).then((bitmap) => {
            cb(bitmap);
          });
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.ws = null;
        this._rejectPending();
        if (!this._disposed) {
          this._scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // onclose will fire after this
        resolve(false);
      };
    });
  }

  /** Send a canvas frame as JPEG, receive swapped ImageBitmap. */
  sendFrame(canvas) {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket not connected'));
        return;
      }
      // If there's already a pending frame, drop it (keep latest only)
      if (this._pendingResolve) {
        this._pendingResolve(null);
      }
      this._pendingResolve = resolve;

      // Downscale to max 640px wide before sending to reduce transfer + processing time
      let sendCanvas = canvas;
      if (canvas.width > 640) {
        if (!this._sendCanvas) {
          this._sendCanvas = document.createElement('canvas');
        }
        const scale = 640 / canvas.width;
        this._sendCanvas.width = 640;
        this._sendCanvas.height = Math.round(canvas.height * scale);
        const ctx = this._sendCanvas.getContext('2d');
        ctx.drawImage(canvas, 0, 0, this._sendCanvas.width, this._sendCanvas.height);
        sendCanvas = this._sendCanvas;
      }

      sendCanvas.toBlob(
        (blob) => {
          if (!blob) {
            this._pendingResolve = null;
            reject(new Error('Canvas toBlob failed'));
            return;
          }
          blob.arrayBuffer().then((buf) => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
              this.ws.send(buf);
            }
          });
        },
        'image/jpeg',
        0.7
      );
    });
  }

  /** Upload source face image to the sidecar. */
  async uploadSource(file) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${SIDECAR_HTTP}/api/set-source`, {
      method: 'POST',
      body: formData,
    });
    return res.json();
  }

  /** Check sidecar health. */
  async checkHealth() {
    try {
      const res = await fetch(`${SIDECAR_HTTP}/api/health`);
      return res.json();
    } catch {
      return { status: 'unreachable', source_ready: false };
    }
  }

  /** Tear down connection. */
  dispose() {
    this._disposed = true;
    this._clearReconnect();
    this._rejectPending();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }

  _rejectPending() {
    if (this._pendingResolve) {
      this._pendingResolve(null);
      this._pendingResolve = null;
    }
  }

  _scheduleReconnect() {
    this._clearReconnect();
    this._reconnectTimer = setTimeout(() => {
      console.log('[FaceSwap] Reconnecting...');
      this.connect();
    }, RECONNECT_DELAY);
  }

  _clearReconnect() {
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
  }
}
