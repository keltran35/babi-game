import './ui/style.css';
import { levelById } from './content/levels';
import { CATALOG } from './content/catalog';
import type { LevelDef } from './core/room';
import type { Sized } from './core/brush';
import { SaveError, TIMES, type SaveData } from './core/save';
import { Game, STEP_TOOL, type Notice, type Step } from './game';
import { Hud, soundPrefs } from './ui/hud';
import { showPhoto } from './ui/photoBox';
import { Depot } from './ui/depot';
import { loadSizes } from './ui/sizer';
import { showHome } from './ui/home';
import { CHORES, isChore, skipped } from './ui/chores';
import { loadAmbience, loadVolumes } from './ui/mixer';
import { mountDebugPanel } from './ui/debugPanel';
import { registerPwa } from './pwa/update';
import { SaveSlot } from './save/saveSlot';
import { Hearts } from './save/hearts';
import { collection, favourites } from './save/collection';
import { VOICES, type Voice } from './audio/sfx';
import { streakShown, trackPlay } from './save/playTime';
import { dayPraise, roomPraise } from './ui/praise';
import { offerFile, packSave, pickFile, unpackSave } from './save/saveFile';

const NOTICES: Record<Notice, string> = {
  'floor-paint': 'Sàn thì dùng Lát sàn nhé',
  'not-floor': 'Lát sàn chỉ dùng cho sàn thôi',
  'floor-dirty': 'Lau sạch sàn trước đã',
  'glass-paint': 'Đừng sơn lên kính nhé',
  dirty: 'Lau sạch tường này trước đã',
  broken: 'Sửa tường này trước đã: cạo giấy cũ, trám vết nứt',
  sound: 'Chỗ này không cần sửa',
  'not-wall': 'Giấy dán chỉ dùng cho tường thôi',
  littered: 'Nhặt hết rác rồi hãy lau sàn',
  'no-room': 'Chật quá, không đặt vừa. Dời bớt đồ ra nhé',
  'tool-in-hand': 'Bạn đang cầm dụng cụ. Chọn Tay để lấy hoặc dời đồ',
  'floor-again': 'Sàn mới xong rồi! Giờ dùng Tay để xếp đồ tiếp',
  'pull-from-box': 'Kéo từ thùng ra để lấy đồ',
};

const STEP_TEXT: Record<Step, string> = {
  trash: 'Nhặt rác bỏ vào bao: chạm hoặc quét qua',
  repair: 'Hết rác! Cạo giấy dán cũ và trám vết nứt trên tường',
  clean: 'Giờ lau tường, sàn và cửa sổ',
  paint: 'Sạch bong! Sơn hoặc dán giấy cho các bức tường',
  floor: 'Tường đẹp rồi! Chọn mẫu và lát sàn mới',
  furnish: 'Đồ đã tới! Kéo từ thùng ra, hoặc lấy thêm trong Kho đồ',
  done: 'Phòng đã xong, đẹp quá! Mở Kho đồ để trang trí thêm',
};

const params = new URLSearchParams(location.search);
const debug = params.has('debug');

/** Rooms are separate page loads: each starts with clean GPU memory. */
function go(room: string | null): void {
  const q = [room && `room=${room}`, debug && 'debug'].filter(Boolean).join('&');
  location.assign(q ? `?${q}` : location.pathname);
}

async function openSave(level: LevelDef): Promise<{ slot: SaveSlot | null; saved: SaveData | null; problem: SaveError['reason'] | 'unavailable' | 'unreadable' | null }> {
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
  const root = document.querySelector<HTMLElement>('#hud')!;
  const level = levelById(params.get('room'));
  if (level) return play(root, level);
  document.querySelector<HTMLElement>('#scene')!.hidden = true;
  const saves = await SaveSlot.summaries().catch(() => new Map<string, never>());
  showHome(root, saves, new Hearts(saves), go);
  registerPwa(menuMessages(root));
}

/** The menu has no HUD; it only needs to offer updates. */
function menuMessages(root: HTMLElement) {
  return {
    aside: () => {},
    prompt: (text: string, label: string, run: () => void) => {
      const box = document.createElement('div');
      box.className = 'prompts';
      box.innerHTML = '<div class="prompt"><span></span><button></button></div>';
      box.querySelector('span')!.textContent = text;
      const button = box.querySelector('button')!;
      button.textContent = label;
      button.onclick = run;
      root.append(box);
    },
  };
}

async function play(root: HTMLElement, level: LevelDef): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
  const { slot, saved, problem } = await openSave(level);
  const saves = await SaveSlot.summaries().catch(() => new Map<string, never>());
  const hearts = new Hearts(saves);
  const owned = collection(saves);

  const restart = async () => {
    try {
      await slot?.erase();
      location.reload();
    } catch (e) {
      console.warn('save', e);
      hud.toast('Chưa xóa được bản lưu, thử lại nhé');
    }
  };
  const hud = new Hud(root, level, {
    tool: (t) => game.setTool(t),
    color: (c, live) => game.setColor(c, live),
    pattern: (mode, i) => game.setPattern(mode, i),
    size: (tool, v) => game.setSize(tool, v),
    dye: (hex) => game.dye(hex),
    store: () => game.hand.store(),
    depot: () => {
      depot.toggle();
      if (!depot.root.hidden) hud.closeDye();
    },
    help: () => {
      const step = game.currentStepName;
      if (!isChore(step)) return;
      const only = game.choresUntil('floor').length === 1;
      hud.ask('Để game làm giúp nhé?', 'Phần bạn đã làm vẫn giữ nguyên. Muốn tự làm lại thì bấm Hoàn tác.', [
        ...(only ? [] : [[`Làm giúp bước này: ${CHORES[step].toLowerCase()}`, () => game.assist(step)] as const]),
        ['Vào thẳng trang trí', () => game.assist('floor')],
        ['Để tôi tự làm', () => {}],
      ]);
    },
    dyeing: () => (depot.root.hidden = true),
    home: () => void leave(),
    hint: () => game.hint(),
    mute: (m) => (game.sfx.muted = m),
    music: (on) => (game.sfx.musicOn = on),
    volume: (voice, v) => game.sfx.setVolume(voice, v),
    sample: (voice) => game.sfx.sample(voice),
    ambience: (kind) => (game.sfx.ambience = kind),
    light: () => {
      const next = TIMES[(TIMES.indexOf(game.time) + 1) % TIMES.length]!;
      game.setTime(next);
      hud.time(next);
      if (next === 'night' && !game.hasLamp) hud.toast('Đặt vài chiếc đèn vào phòng để thắp sáng buổi tối');
    },
    photo: () => {
      if (game.busy) return;
      const failed = () => hud.toast('Không lưu được ảnh');
      try {
        showPhoto(root, level, game.takePhoto(), failed);
      } catch {
        failed(); // out of canvas memory
      }
    },
    fingers: (m) => (game.router.fingerMode = m),
    undo: () => game.undo(),
    redo: () => game.redo(),
    rotate: () => game.rotate(),
    exportSave: () => void packSave(game.captureAll()).then((b) => offerFile(b, `${level.id}.babi`)).catch(() => hud.toast('Không xuất được file')),
    importSave: () => void importSave(),
    restart: () => hud.prompt('Xóa phòng này và chơi lại từ đầu?', 'Chơi lại', () => void restart()),
  });
  const depot = new Depot(CATALOG, level.style, (id) => {
    hud.setTool('hand');
    game.setTool('hand');
    game.fetch(id);
  }, () => hearts.total, favourites());
  root.append(depot.root);
  hud.watch(depot.root);
  const leave = async () => {
    game.takeThumb();
    await slot?.flush();
    if (slot?.failing) hud.prompt('Chưa lưu được. Về bây giờ sẽ mất phần vừa làm.', 'Vẫn về', () => go(null));
    else go(null);
  };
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
      if (data.meta.levelId !== level.id) {
        const other = levelById(data.meta.levelId);
        hud.toast(other ? `File này là của phòng "${other.name}"` : 'File này không phải save của game');
        return;
      }
    } catch (e) {
      hud.toast(e instanceof SaveError && e.reason === 'newer' ? 'File này từ bản game mới hơn' : 'File này không phải save của game');
      return;
    }
    hud.prompt('Thay phòng hiện tại bằng file này?', 'Thay', () => void slot.replace(data).then(() => location.reload(), () => hud.toast('Không lưu được file này')));
  };

  /** Does the steps the player chose not to do, once they are reached. */
  const helpOut = () => {
    if (!isChore(game.currentStepName)) return;
    const skip = skipped();
    const todo = game.choresUntil('floor');
    const mine = todo.findIndex((c) => !skip.has(c) || game.own.has(c));
    const done = mine < 0 ? todo : todo.slice(0, mine);
    if (!done.length) return;
    game.assist(done.at(-1)!);
    hud.aside(`Game đã làm giúp: ${done.map((c) => CHORES[c].toLowerCase()).join(', ')}`);
  };

  let saveTrouble = false;
  let praised = false;
  const game = new Game(canvas, level, CATALOG, saved, hearts.of(level.id), {
    progress: (p) => hud.progress(p),
    surfaceDone: (kind) => hud.toast(kind === 'clean' ? 'Sạch bong!' : kind === 'repair' ? 'Tường lành lặn rồi!' : 'Tường mới tinh!'),
    tool: (id) => hud.setTool(id),
    step: (step) => {
      hud.toast((step === 'done' && level.done) || STEP_TEXT[step]);
      if (step === 'done' && !praised) {
        praised = true; // taking the last piece back and placing it again is not finishing again
        // The last piece may also grant wishes, which are looked at right after this.
        queueMicrotask(() => {
          const { title, text } = roomPraise(level, game.surfaces.filter((s) => s.kind === 'wall').length, game.granted.size, game.helped);
          hud.finished(title, text);
        });
      }
      hud.setTool(STEP_TOOL[step]);
      game.setTool(STEP_TOOL[step]);
      queueMicrotask(helpOut); // when the stroke that got here is over
    },
    notice: (what) => hud.toast(NOTICES[what]),
    unpacked: (name) => hud.toast(name),
    wish: (w) => {
      hearts.add(level.id, w.id);
      hud.celebrate(`❤️ ${w.text}`);
      hud.wishes(game.wishes, game.granted);
    },
    penDetected: () => hud.toast('Đã nhận bút. Ngón tay giờ dùng để xoay phòng'),
    actions: (a) => {
      hud.actions(a);
      if (!a.depot) depot.root.hidden = true;
    },
    dirty: (id) => {
      slot?.mark(id);
      if (!id) owned.add(game.items.placed.map((p) => p.item));
    },
  });
  hud.onRoom = (...free) => game.stage.aim(...free);
  hud.arrange();
  hud.setTool(game.tool);
  for (const [tool, v] of Object.entries(loadSizes())) game.setSize(tool as Sized, v);
  hud.time(game.time);
  root.addEventListener('click', () => game.sfx.unlock(), true); // buttons may be touched before the room is
  const prefs = soundPrefs();
  game.sfx.muted = prefs.muted;
  game.sfx.musicOn = prefs.music;
  const volumes = loadVolumes();
  for (const voice of Object.keys(VOICES) as Voice[]) game.sfx.setVolume(voice, volumes[voice]);
  game.sfx.ambience = loadAmbience();
  hud.wishes(game.wishes, game.granted);

  trackPlay((v) => streakShown() && hud.celebrate(dayPraise(v)));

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
  if (!problem || problem === 'unavailable') helpOut();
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

  if (debug) {
    mountDebugPanel(root, game);
    Object.assign(window, { __game: game, __save: slot, __hud: hud });
  }
  registerPwa(hud);
}

boot().catch((error: unknown) => {
  console.error(error);
  const box = document.createElement('div');
  box.id = 'fatal';
  box.textContent = 'Không mở được đồ họa 3D. Hãy cập nhật máy hoặc trình duyệt rồi thử lại.';
  document.body.append(box);
});
