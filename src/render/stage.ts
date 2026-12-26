import * as THREE from 'three';

const FOV = 30;
const MIN_ASPECT = 1.25;

/** Owns the WebGL renderer, lights and the draw-only-when-needed loop. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  private readonly sun = new THREE.DirectionalLight('#fff0dc', 2.7);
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

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.scene.background = new THREE.Color('#f3e4cf');

    this.sun.position.set(3.5, 7, 4.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.radius = 4;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.03;
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -5;
    c.right = c.top = 5;
    c.far = 20;
    this.scene.add(this.sun, new THREE.HemisphereLight('#ffffff', '#e2d3c4', 2.1));

    canvas.addEventListener('webglcontextrestored', () => this.invalidate(true));
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.applySize();
    this.renderer.setAnimationLoop((t) => this.tick(t));
  }

  invalidate(shadows = false): void {
    this.needsFrame = true;
    if (shadows) this.renderer.shadowMap.needsUpdate = true;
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
    this.camera.aspect = w / h;
    // Upright iPad or Split View: keep the horizontal view so the room still fits.
    const half = Math.tan((FOV / 2) * THREE.MathUtils.DEG2RAD) * Math.max(1, MIN_ASPECT / this.camera.aspect);
    this.camera.fov = 2 * Math.atan(half) * THREE.MathUtils.RAD2DEG;
    this.camera.updateProjectionMatrix();
    this.invalidate();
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
    this.needsFrame = false;
    this.renderer.render(this.scene, this.camera);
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
