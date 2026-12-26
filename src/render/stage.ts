import * as THREE from 'three';
import type { LevelDef } from '../core/room';
import type { Light } from './daylight';

const FOV = 30;
const MIN_ASPECT = 1.25;

/** Owns the WebGL renderer, lights and the draw-only-when-needed loop. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  private readonly sun = new THREE.DirectionalLight();
  private readonly sky = new THREE.HemisphereLight();
  private needsFrame = true;
  private sizeDirty = true;
  private ratio = Math.min(window.devicePixelRatio || 1, 2);
  private slow = 0;
  /** Set while checking whether the last resolution cut actually helped. */
  private trial: { fps: number; ratio: number; frames: number } | null = null;
  private adaptive = true;
  private last = 0;
  fps = 0;
  onFrame: (dt: number) => void = () => {};
  /** The room has appeared; anything that can wait until then should. */
  onShown: () => void = () => {};
  private shown = false;

  constructor(canvas: HTMLCanvasElement, room: LevelDef['room']) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    // Asking for the build log waits for the shader compiler; only worth it when looking for trouble.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV || new URLSearchParams(location.search).has('debug');
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.scene.background = new THREE.Color();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.radius = 4;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.03;
    const c = this.sun.shadow.camera;
    const reach = Math.hypot(room.width, room.depth) / 2 + 1.4;
    c.left = c.bottom = -reach;
    c.right = c.top = reach;
    c.far = 20;
    this.scene.add(this.sun, this.sky);

    canvas.addEventListener('webglcontextrestored', () => this.invalidate(true));
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.applySize();
    this.renderer.setAnimationLoop((t) => this.tick(t));
  }

  setLight(l: Light): void {
    (this.scene.background as THREE.Color).copy(l.background);
    this.sun.color.copy(l.sun);
    this.sun.intensity = l.sunPower;
    this.sun.position.copy(l.sunAt);
    this.sky.color.copy(l.above);
    this.sky.groundColor.copy(l.below);
    this.sky.intensity = l.fill;
    this.invalidate(true);
  }

  /** Starts building the shaders the scene needs as it is lit now, without waiting for them. */
  prepare(): void {
    this.renderer.compile(this.scene, this.camera);
  }

  /** False while shaders are still being built; drawing with them would freeze the game. */
  get prepared(): boolean {
    return (this.renderer.info.programs as unknown as { isReady(): boolean }[]).every((p) => p.isReady());
  }

  /** Half the height of the picture in real pixels. */
  get halfHeight(): number {
    return this.renderer.domElement.height / 2;
  }

  invalidate(shadows = false): void {
    this.needsFrame = true;
    if (shadows) this.renderer.shadowMap.needsUpdate = true;
  }

  /** A small JPEG of the current view, for the room menu. */
  thumbnail(width = 360, height = 240): string {
    const src = this.renderer.domElement;
    this.renderer.render(this.scene, this.camera); // the buffer is only readable right after drawing
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const scale = Math.min(src.width / width, src.height / height);
    const [w, h] = [width * scale, height * scale];
    out.getContext('2d')!.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, 0, 0, width, height);
    return out.toDataURL('image/jpeg', 0.8);
  }

  /** A picture of the scene as it is now, at any size. Call restore() after the last one. */
  picture(width: number, height: number, zoom = 1): HTMLCanvasElement {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.zoom = zoom;
    this.frameCamera(width / height);
    this.camera.zoom = 1;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    out.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0);
    return out;
  }

  /** Back to the screen's own size, drawn at once so nothing flickers. */
  restore(): void {
    this.applySize();
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  /** Resizing clears the canvas, so it waits for the next tick and is followed by a render at once. */
  private resize(): void {
    this.sizeDirty = true;
    this.needsFrame = true;
  }

  private applySize(): void {
    this.sizeDirty = false;
    const el = this.renderer.domElement;
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.frameCamera(w / h);
    this.invalidate();
  }

  private frameCamera(aspect: number): void {
    this.camera.aspect = aspect;
    // Upright iPad or Split View: keep the horizontal view so the room still fits.
    const half = Math.tan((FOV / 2) * THREE.MathUtils.DEG2RAD) * Math.max(1, MIN_ASPECT / this.camera.aspect);
    this.camera.fov = 2 * Math.atan(half) * THREE.MathUtils.RAD2DEG;
    this.camera.updateProjectionMatrix();
  }

  private tick(time: number): void {
    const ms = time - this.last;
    this.last = time;
    if (this.sizeDirty) this.applySize();
    this.onFrame(Math.min(0.05, ms / 1000));
    if (!this.needsFrame) {
      this.slow = 0;
      return;
    }
    if (!this.shown && !this.prepared) return;
    this.needsFrame = false;
    this.renderer.render(this.scene, this.camera);
    if (!this.shown) {
      this.shown = true;
      this.onShown();
    }
    if (ms < 250) this.adapt(ms);
  }

  /**
   * Lowers resolution after about a second of sustained slow frames. If that does not raise the frame rate
   * the cap lies elsewhere (e.g. iPad Low Power Mode locks 30 fps), so sharpness is restored for good.
   */
  private adapt(ms: number): void {
    this.fps = this.fps ? this.fps * 0.9 + (1000 / Math.max(1, ms)) * 0.1 : 1000 / Math.max(1, ms);
    if (!this.adaptive) return;
    if (this.trial) {
      if (++this.trial.frames < 60) return;
      if (this.fps < this.trial.fps * 1.1) {
        this.adaptive = false;
        this.ratio = this.trial.ratio;
        this.resize();
      }
      this.trial = null;
      this.slow = 0;
      return;
    }
    this.slow = ms > 24 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 45 && this.ratio > 1) {
      this.trial = { fps: this.fps, ratio: this.ratio, frames: 0 };
      this.ratio = Math.max(1, this.ratio - 0.25);
      this.resize();
    }
  }
}
