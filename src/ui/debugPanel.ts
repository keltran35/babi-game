import type { Game } from '../game';
import { DEFAULT_TUNING, type BrushTuning } from '../core/brush';

/** ?debug: live brush tuning, raw pen data and frame cost, for judging feel on a real iPad. */
export function mountDebugPanel(root: HTMLElement, game: Game): void {
  const box = document.createElement('details');
  box.className = 'debug';
  box.open = true;
  box.innerHTML = '<summary>Tinh chỉnh</summary><pre></pre>';
  root.append(box);
  const out = box.querySelector('pre')!;

  const sliders: [keyof BrushTuning, string, number, number][] = [
    ['radius', 'Cỡ (m)', 0.06, 0.5],
    ['strength', 'Lực', 0.05, 1],
    ['softness', 'Độ mềm', 0.02, 1],
    ['pressureGamma', 'Cong lực nhấn', 0.2, 2],
  ];
  const refresh: (() => void)[] = [];
  for (const [key, label, min, max] of sliders) {
    const row = document.createElement('label');
    const name = document.createElement('span');
    const input = Object.assign(document.createElement('input'), { type: 'range', min, max, step: 0.01 });
    row.append(name, input);
    box.append(row);
    const show = () => {
      const v = game.brush.tuning[game.brush.tool][key];
      name.textContent = `${label}: ${v.toFixed(2)}`;
      if (document.activeElement !== input) input.value = String(v);
    };
    input.oninput = () => {
      game.brush.tuning[game.brush.tool][key] = Number(input.value);
      show();
    };
    input.onchange = () => input.blur();
    refresh.push(show);
  }
  const follow = document.createElement('label');
  const check = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true });
  check.onchange = () => (game.brush.followPen = check.checked);
  follow.append(check, 'Cọ xoay theo hướng bút');
  const reset = document.createElement('button');
  reset.textContent = 'Về mặc định';
  reset.onclick = () => Object.assign(game.brush.tuning[game.brush.tool], DEFAULT_TUNING[game.brush.tool]);
  box.append(follow, reset);

  setInterval(() => {
    const r = game.source.reading;
    const i = game.stage.renderer.info.render;
    out.textContent =
      `FPS ${game.stage.fps.toFixed(0)}  input ${game.inputMs.toFixed(1)} ms\n` +
      `draw ${i.calls}  tri ${i.triangles}  dpr ${game.stage.renderer.getPixelRatio()}\n` +
      `${r.type}  lực ${r.pressure.toFixed(2)}${r.pressureSupported ? '' : ' (không có)'}\n` +
      `nghiêng ${r.altitudeDeg.toFixed(0)}°  hướng ${r.azimuthDeg.toFixed(0)}°  gộp ${r.coalesced}`;
    refresh.forEach((f) => f());
  }, 200);
}
