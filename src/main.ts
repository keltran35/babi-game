import './ui/style.css';
import level from './content/levels/attic.json';
import catalog from './content/catalog.json';
import type { ItemDef } from './core/items';
import { SaveError, type SaveData } from './core/save';
import { Game, STEP_TOOL, type Notice, type Step } from './game';
import { Hud } from './ui/hud';
import { mountDebugPanel } from './ui/debugPanel';
import { registerPwa } from './pwa/update';
import { SaveSlot } from './save/saveSlot';
import { offerFile, packSave, pickFile, unpackSave } from './save/saveFile';

const NOTICES: Record<Notice, string> = {
  'floor-paint': 'Sàn gạch bông đẹp rồi, chỉ cần lau thôi',
  'glass-paint': 'Đừng sơn lên kính nhé',
  dirty: 'Lau sạch tường này trước đã',
  littered: 'Nhặt hết rác rồi hãy lau sàn',
  'no-room': 'Chỗ này chật quá',
  'pull-from-box': 'Kéo từ thùng ra để lấy đồ',
};

const STEP_TEXT: Record<Step, string> = {
  trash: 'Nhặt rác bỏ vào bao: chạm hoặc quét qua',
  clean: 'Hết rác! Giờ lau tường, sàn và cửa sổ',
  paint: 'Sạch bong! Chọn màu rồi sơn các bức tường',
  furnish: 'Đồ đã tới! Kéo từ thùng ra rồi đặt vào phòng',
  done: 'Căn gác đã xong. Đẹp quá!',
};

async function openSave(): Promise<{ slot: SaveSlot | null; saved: SaveData | null; problem: SaveError['reason'] | 'unavailable' | 'unreadable' | null }> {
  let slot: SaveSlot | null = null;
  try {
    slot = await SaveSlot.open(level.id);
    return { slot, saved: await slot.load(), problem: null };
  } catch (e) {
    console.warn('save', e);
    return { slot, saved: null, problem: !slot ? 'unavailable' : e instanceof SaveError ? e.reason : 'unreadable' };
  }
}

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
  const root = document.querySelector<HTMLElement>('#hud')!;
  const { slot, saved, problem } = await openSave();

  const restart = async () => {
    try {
      await slot?.erase();
      location.reload();
    } catch (e) {
      console.warn('save', e);
      hud.toast('Chưa xóa được bản lưu, thử lại nhé');
    }
  };
  const hud = new Hud(root, {
    tool: (t) => game.setTool(t),
    color: (c) => game.setColor(c),
    hint: () => game.hint(),
    mute: (m) => (game.sfx.muted = m),
    fingers: (m) => (game.router.fingerMode = m),
    undo: () => game.undo(),
    redo: () => game.redo(),
    rotate: () => game.rotate(),
    exportSave: () => void packSave(game.captureAll()).then((b) => offerFile(b, 'can-gac.babi')).catch(() => hud.toast('Không xuất được file')),
    importSave: () => void importSave(),
    restart: () => hud.prompt('Xóa phòng này và chơi lại từ đầu?', 'Chơi lại', () => void restart()),
  });
  const importSave = async () => {
    const file = await pickFile();
    if (!file) return;
    if (!slot) {
      hud.toast('Trình duyệt đang chặn lưu dữ liệu');
      return;
    }
    let data: SaveData;
    try {
      data = await unpackSave(file);
      if (data.meta.levelId !== level.id) throw new Error('other level');
    } catch (e) {
      hud.toast(e instanceof SaveError && e.reason === 'newer' ? 'File này từ bản game mới hơn' : 'File này không phải save của game');
      return;
    }
    hud.prompt('Thay phòng hiện tại bằng file này?', 'Thay', () => void slot.replace(data).then(() => location.reload(), () => hud.toast('Không lưu được file này')));
  };

  let saveTrouble = false;
  const game = new Game(canvas, level, catalog as ItemDef[], saved, {
    progress: (p) => hud.progress(p),
    surfaceDone: (kind) => hud.toast(kind === 'clean' ? 'Sạch bong!' : 'Tường mới tinh!'),
    step: (step) => {
      hud.toast(STEP_TEXT[step]);
      hud.setTool(STEP_TOOL[step]);
      game.setTool(STEP_TOOL[step]);
    },
    notice: (what) => hud.toast(NOTICES[what]),
    unpacked: (name) => hud.toast(name),
    penDetected: () => hud.toast('Đã nhận bút. Ngón tay giờ dùng để xoay phòng'),
    actions: (a) => hud.actions(a),
    dirty: (id) => slot?.mark(id),
  });
  hud.setTool(game.tool);

  if (slot && !problem) {
    slot.onError = (e) => {
      console.warn('save', e);
      const full = (e as DOMException).name === 'QuotaExceededError';
      if (!saveTrouble) hud.toast(full ? 'Máy hết chỗ, chưa lưu được' : 'Chưa lưu được tiến trình');
      saveTrouble = true;
    };
    slot.attach({ meta: () => game.captureMeta(), surface: (id) => game.captureSurface(id) });
    void navigator.storage?.persist?.().catch(() => false);
  }
  // A save we cannot read is never overwritten on its own; the player decides.
  if (problem === 'unavailable') hud.toast('Trình duyệt đang chặn lưu dữ liệu, tiến trình sẽ không được giữ');
  else if (problem === 'newer') hud.toast('Bản lưu này từ bản game mới hơn. Hãy đóng rồi mở lại game để cập nhật');
  else if (problem === 'unreadable') hud.prompt('Chưa đọc được bản lưu.', 'Thử lại', () => location.reload());
  else if (problem === 'damaged') hud.prompt('Bản lưu bị hỏng.', 'Chơi lại từ đầu', () => void restart());
  else hud.toast(saved ? 'Chào bạn quay lại' : STEP_TEXT[game.currentStepName]);

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (key === 'y' || (key === 'z' && e.shiftKey)) game.redo();
      else if (key === 'z') game.undo();
      else return;
      e.preventDefault();
    } else if (key === 'r' && !e.repeat) game.rotate();
  });

  if (new URLSearchParams(location.search).has('debug')) {
    mountDebugPanel(root, game);
    Object.assign(window, { __game: game, __save: slot });
  }
  registerPwa(hud);
}

boot().catch((error: unknown) => {
  console.error(error);
  const box = document.createElement('div');
  box.id = 'fatal';
  box.textContent = 'Không mở được đồ họa 3D. Hãy cập nhật iPadOS hoặc trình duyệt rồi thử lại.';
  document.body.append(box);
});
