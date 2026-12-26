# Kiến trúc

```
Pointer Events → input/pointerSource → input/router → tools/strokeTool → core/surfaceMask
                                            ↓ camera                          ↓ version đổi
                                     render/cameraRig                render/surfaceView → GPU
```

- `core/` và `input/router.ts` không import three.js hay DOM (ESLint chặn), nên test được bằng Node.
- `SurfaceMask` là nguồn sự thật duy nhất: 256×256 RGBA8 mỗi bề mặt (R bẩn, G sơn, B ướt) cùng một ảnh màu nền. GPU chỉ nhận bản sao; mất context WebGL thì dựng lại từ đây.
- Đổi màu sơn: lớp cũ được gộp vào ảnh màu nền (`bakePaint`), lớp mới bắt đầu từ 0.
- `Stage` chỉ render khi có `invalidate()`. Bóng đổ chỉ tính lại khi yêu cầu.
- Độ phân giải tự hạ nếu FPS thấp kéo dài, và trả lại nếu việc hạ không giúp gì.

- `RoomItems` giữ rác, thùng và đồ đạc. Đồ nhỏ lưu vị trí theo món đỡ nó, nên dời bàn thì quạt trên bàn đi theo. Đồ đang cầm nằm luôn trong state; thả sai chỗ thì khôi phục bản chụp trước đó.
- `History`: mỗi mục là một hàm `swap` đổi state hiện tại với state đã giữ, dùng chung cho undo và redo. Tối đa 30 bước, khoảng 10 MB.

## Save

IndexedDB `babi`: `meta` (đồ đạc, bước) và `surfaces` (mỗi bề mặt một bản ghi). Mỗi lần lưu là một transaction, chỉ ghi bề mặt đã đổi. Đổi cấu trúc thì tăng `SCHEMA_VERSION` và thêm hàm vào `migrations` trong `core/save.ts`. Save hỏng hoặc từ bản mới hơn không bao giờ bị tự ghi đè. File `.babi` là cùng dữ liệu, nén gzip.

## Ngân sách

| Chỉ số | Ngưỡng | Kiểm ở |
|---|---|---|
| JS | 300 KB gzip | `scripts/check-budget.mjs` |
| Tổng tải | 15 MB | `scripts/check-budget.mjs` |
| Draw call / tam giác | 150 / 200k | e2e |
| FPS | 60 trên iPad A14, tối thiểu 30 | `?debug` trên máy thật |
| Input + mask | 4 ms mỗi frame | `?debug` trên máy thật |

## Checklist review

`core/` không phụ thuộc engine · không cấp phát lớn trong vòng lặp frame · tài nguyên GPU có dispose · đổi schema save có migration · asset có giấy phép · không vượt ngân sách.
