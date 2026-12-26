import { registerSW } from 'virtual:pwa-register';

/** Registers the offline cache. A new version waits until the player agrees to reload. */
export function registerPwa(toast: (text: string, action?: { label: string; run(): void }) => void): void {
  const apply = registerSW({
    onNeedRefresh: () => toast('Có bản mới', { label: 'Cập nhật', run: () => void apply(true) }),
    onOfflineReady: () => toast('Đã sẵn sàng chơi offline'),
  });
}
