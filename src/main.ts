import './ui/style.css';
import level from './content/levels/attic.json';
import { Game } from './game';
import { Hud } from './ui/hud';
import { mountDebugPanel } from './ui/debugPanel';
import { registerPwa } from './pwa/update';

const REFUSALS = {
  'floor-paint': 'Sàn gạch bông đẹp rồi, chỉ cần lau thôi',
  'glass-paint': 'Đừng sơn lên kính nhé',
  dirty: 'Lau sạch tường này trước đã',
};

function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
  const root = document.querySelector<HTMLElement>('#hud')!;

  const hud = new Hud(root, {
    tool: (t) => game.setTool(t),
    color: (c) => game.setColor(c),
    hint: () => game.hint(),
    mute: (m) => (game.sfx.muted = m),
    fingers: (m) => (game.router.fingerMode = m),
  });
  const game = new Game(canvas, level, {
    progress: (c, p) => hud.progress(c, p),
    surfaceDone: (kind) => hud.toast(kind === 'clean' ? 'Sạch bong!' : 'Tường mới tinh!'),
    refused: (why) => hud.toast(REFUSALS[why]),
    penDetected: () => hud.toast('Đã nhận bút. Ngón tay giờ dùng để xoay phòng'),
  });

  if (new URLSearchParams(location.search).has('debug')) {
    mountDebugPanel(root, game);
    Object.assign(window, { __game: game });
  }
  registerPwa((text, action) => hud.toast(text, action));
}

try {
  boot();
} catch (error) {
  console.error(error);
  const box = document.createElement('div');
  box.id = 'fatal';
  box.textContent = 'Không mở được đồ họa 3D. Hãy cập nhật iPadOS hoặc trình duyệt rồi thử lại.';
  document.body.append(box);
}
