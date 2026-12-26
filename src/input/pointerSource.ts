import { PointerRouter, type PointerSample } from './router';

/** Latest raw pen reading, shown in the debug panel. */
export interface PenReading {
  type: string;
  pressure: number;
  altitudeDeg: number;
  azimuthDeg: number;
  coalesced: number;
  pressureSupported: boolean;
}

/** Translates DOM Pointer Events into router calls. */
export class PointerSource {
  readonly reading: PenReading = {
    type: '-', pressure: 0, altitudeDeg: 90, azimuthDeg: 0, coalesced: 0, pressureSupported: false,
  };

  constructor(canvas: HTMLCanvasElement, router: PointerRouter, onFirstTouch: () => void, onWheel: (zoom: number, x: number, y: number) => void) {
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onFirstTouch();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // The pointer may already be gone, or be synthetic; the gesture still works without capture.
      }
      router.down(this.sample(e, canvas), e.button);
    });
    canvas.addEventListener('pointermove', (e) => {
      const list = e.getCoalescedEvents?.() ?? [];
      this.reading.coalesced = list.length;
      if (list.length === 0) router.move(this.sample(e, canvas));
      else for (const c of list) router.move(this.sample(c, canvas));
    });
    canvas.addEventListener('pointerup', (e) => {
      router.up(this.sample(e, canvas));
      onFirstTouch(); // Safari unlocks audio on release, not on press
    });
    canvas.addEventListener('pointercancel', (e) => router.up(this.sample(e, canvas), true));
    canvas.addEventListener('pointerleave', () => router.leave());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      onWheel(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.002), e.offsetX, e.offsetY);
    }, { passive: false });
    // Stops iPadOS text selection, magnifier and double-tap zoom under the pen.
    canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) router.reset();
    });
  }

  private sample(e: PointerEvent, canvas: HTMLCanvasElement): PointerSample {
    const type = e.pointerType === 'pen' || e.pointerType === 'touch' ? e.pointerType : 'mouse';
    let altitude = e.altitudeAngle ?? NaN;
    let azimuth = e.azimuthAngle ?? NaN;
    if (Number.isNaN(altitude) || Number.isNaN(azimuth)) {
      const tx = Math.tan((e.tiltX * Math.PI) / 180);
      const ty = Math.tan((e.tiltY * Math.PI) / 180);
      altitude = Math.atan2(1, Math.hypot(tx, ty));
      azimuth = Math.atan2(ty, tx);
    }
    if (type !== 'pen') altitude = Math.PI / 2;
    const r = this.reading;
    // Only trust pressure once the pen reports something other than the spec's 0 / 0.5 placeholders.
    if (type === 'pen' && e.pressure > 0 && e.pressure !== 0.5) r.pressureSupported = true;
    if (type === 'pen' || r.type !== 'pen') {
      r.type = type;
      r.pressure = e.pressure;
      r.altitudeDeg = (altitude * 180) / Math.PI;
      r.azimuthDeg = (azimuth * 180) / Math.PI;
    }
    const box = canvas.getBoundingClientRect();
    return {
      id: e.pointerId, type, x: e.clientX - box.left, y: e.clientY - box.top,
      pressure: e.pressure, altitude, azimuth, size: Math.max(e.width, e.height), time: e.timeStamp,
    };
  }
}
