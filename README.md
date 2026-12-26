# babi-game

Game cozy: lau dọn, sơn sửa và trang trí lại căn gác cũ. three.js + TypeScript, chạy offline dạng PWA.
Thiết kế cho iPad và bút cảm ứng; chơi được bằng chuột.

```
npm install
npm run dev -- --host   # mở địa chỉ "Network" trên iPad cùng Wi-Fi, thêm ?debug để tinh chỉnh cọ
npm test                # unit test
npm run build           # typecheck, build, kiểm tra ngân sách dung lượng
npm run e2e             # cần build trước; E2E_CHANNEL=chrome để dùng Chrome có sẵn
```

Bản dev không có service worker. Thử cài đặt/offline bằng `npm run build && npm run preview` (trên iPad cần HTTPS).

- [Thiết kế game](docs/GDD.md)
- [Kiến trúc và ngân sách](docs/ARCHITECTURE.md)
- [Tiến độ và backlog](docs/BACKLOG.md)
- [Nhật ký review](docs/REVIEW.md)
