import { registerSW } from 'virtual:pwa-register';

/** Registers the offline cache. A new version waits until the player agrees to reload. */
export function registerPwa(ui: { aside(text: string): void; prompt(text: string, label: string, run: () => void): void }): void {
  const apply = registerSW({
    onNeedRefresh: () => ui.prompt('Có bản mới', 'Cập nhật', () => void apply(true)),
    onOfflineReady: () => ui.aside('Đã sẵn sàng chơi offline'),
  });
}
