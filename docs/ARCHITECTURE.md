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

## Thêm nội dung

- **Phòng:** một file `src/content/levels/*.json`, rồi thêm vào `levels/index.ts`.
- **Đồ:** một dòng trong `catalogPlus.json` và một mô hình trong `render/modelsHome.ts` hoặc `render/modelsPlay.ts`. Không thêm vào `catalog.json`: phòng và đơn được sinh từ file đó nên phải giữ nguyên. Giường phải có đầu giường ở phía sau (-z). `tops` là độ cao các mặt để được đồ; nhiều hơn một mặt là kệ mở phía trước.
- **Xếp đồ mới vào Kho đồ:** `content/shelves.ts` tự xếp theo `kind` và `tags`; món nào nó không đoán được thì thêm `id` vào `BY_HAND`. Rồi chạy `COLOURS=write npx vitest run shelves` để cập nhật `colours.json`. Quên bước nào thì `shelves.test.ts` báo. Không đổi `style` hay `tags` trong `catalog.json` để xếp lại đồ: nguyện vọng dựa vào chúng.
- **Mẫu sàn:** thêm vào **cuối** `FLOORS` trong `render/floors.ts`, vì save lưu theo số thứ tự.
- `tests/unit/content.test.ts` kiểm tra mọi món có mô hình đúng kích thước và mọi phòng xếp được hết đồ.
- Chỉ thêm vào cuối danh sách trong `boxes`: save nhận diện món đồ theo vị trí trong thùng.

- **Giấy dán:** thêm vào **cuối** `PAPERS` trong `render/papers.ts`. Số 0 là giấy cũ cần cạo.
- **Nguyện vọng:** thêm vào `core/wishes.ts` và cách đạt được nó vào `tests/unit/wishes.test.ts`. Không đổi `id` đã phát hành, vì save lưu theo `id`.
- **Đơn đặt hàng:** `makeOrder(n)` luôn sinh ra cùng một phòng cho cùng `n`; save chỉ giữ số `n`. Đổi hàm này, danh mục đồ hoặc phòng mẫu sau khi phát hành sẽ làm đổi phòng người chơi đang làm dở, nên khi đó phải giữ bản cũ của hàm.

Mask: R bẩn, G sơn, B ướt, A hư hỏng còn lại. Lớp `base` của tường: RGB màu nền, A số mẫu giấy dán (255 là không có). Trên đĩa, bề mặt được nén RLE.

Mỗi phòng là một lần tải trang (`?room=id`), nên bộ nhớ GPU luôn sạch khi đổi phòng. Sàn dùng lớp `base` của mask để lưu số thứ tự mẫu sàn, vẽ từ một texture array.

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

## Phòng và đơn cố định
Save chỉ ghi mã phòng, nên phòng sinh từ mã phải luôn giống hệt. `STYLES`, `SHOPS`, `STYLE_NAMES`, `SHOP_NAMES` không được thêm, bớt hay đổi thứ tự; nhóm phòng mới thì lập danh sách và chuỗi đơn mới, như `quan-<n>`. Test "never change" trong `content.test.ts` canh việc này cho 10 phong cách và 60 đơn đầu.

## Ánh sáng, hạt, nhạc, ảnh
- `render/daylight.ts` chứa toàn bộ thông số ánh sáng theo giờ; `Game` hoà giữa hai giờ rồi đưa cho `Stage`, `RoomView`, `ItemsView`.
- `render/lamps.ts`: 3 đèn thật đi theo 3 đèn đầu tiên trong phòng, đèn còn lại chỉ phát sáng. Ban ngày đèn rời khỏi cảnh nên không tốn gì. Đổi số đèn làm three.js phải dựng shader mới, nên shader được dựng ngầm khi mở phòng (`Stage.prepare`).
- `render/particles.ts`: một draw call, mọi hạt đều phải tắt trong vài giây, nếu không game sẽ vẽ mãi và tốn pin.
- `core/melody.ts` chứa bản nhạc đã soạn và cách đệm (hàm thuần, test cấm nốt chỏi); `audio/music.ts` tải mẫu piano khi cần rồi phát. Độ vang đã nằm sẵn trong mẫu nên máy người chơi không phải tính.
- `audio/sfx.ts`: mỗi loại tiếng (`VOICES`) có một `GainNode` riêng; mọi loại trừ nhạc đi qua bus `sfx` mà nút Âm thanh tắt. `core/ambience.ts` tạo tiếng nền 16 giây lặp không vết nối, làm từng đoạn ngắn để không khựng hình.
- Khung hình đầu chờ shader dựng xong ở luồng phụ; shader buổi tối dựng sau khi phòng đã hiện.
- Ảnh "trước" được dựng lại từ dữ liệu phòng, không lưu gì thêm.

## Nhiều đồ
- `render/crowd.ts`: mọi món đồ đứng yên nằm trong bốn `BatchedMesh` (đèn hay thường, có đổ bóng hay không), nên số draw call không tăng theo số đồ. Món đang cầm hoặc đang chọn là một mesh riêng.
- `RoomItems.addExtra` không giới hạn số món. Nó loại nhanh những chỗ chắc chắn vướng rồi mới gọi `fits`.
- Vỏ phòng (nẹp, khung cửa sổ, mái hiên) không đổ bóng, vì tường cũng không đổ. Đồ treo tường chỉ đổ bóng trên tường có nắng.
- `render/contact.ts`: vệt tối mềm dưới chân đồ, một draw call, bị cắt ở mép mặt đỡ.
- Mẫu giấy và gạch chỉ được vẽ khi phòng dùng tới (`PatternArray.need`).

## Chuỗi ngày
Luật ở `core/streak.ts` (hàm thuần), đồng hồ và lưu trữ ở `save/playTime.ts` (`localStorage`, khoá `babi.streak`), lời văn ở `ui/praise.ts`. Mỗi 5 giây đọc lại rồi mới cộng, nên hai tab không ghi đè nhau. Không nằm trong file save xuất ra.

## Làm giúp
`Game.assist(bước cuối)` làm mọi bước chưa xong tới bước đó trong một lần hoàn tác. `MetaSave.helped` ghi việc game đã làm (để không khen nhầm), `own` ghi việc người chơi đã lấy lại. Lựa chọn chung ở `ui/chores.ts` (khoá `babi.skip`); `helpOut` trong `main.ts` áp dụng nó khi mở phòng và khi tới bước mới. Món yêu thích và sổ sưu tầm ở `save/collection.ts`, lưu trên máy, không nằm trong file save xuất ra.

## Phòng riêng và Góc nghỉ
`content/levels/own.ts`. Id phòng riêng chứa mọi lựa chọn: `rieng-<số>-<cỡ><kiểu><cửa ra vào><cửa sổ bốn tường>`, nên không cần lưu thêm gì. Vì vậy cỡ phòng, thứ tự mười phong cách và cách chia cửa sổ trong `makeOwn` không được đổi: đổi là phòng người chơi đã làm bị đổi theo. `LevelDef.free` là phòng không có việc; `LevelDef.door` là cửa do người chơi chọn. `?make` tạo phòng mới; thiếu nó thì địa chỉ của phòng đã xóa dẫn về menu.
Góc nghỉ (`goc-nghi`) dựng từ `restSave()`, không mở và không ghi save. `Game.resting` biến mọi cú chạm thành xoay phòng.

## Điện thoại
- Hai bố cục trong `style.css`: máy dọc (`max-width: 500px`) và máy ngang (`max-height: 500px`). iPad không đổi, kể cả khi chia đôi màn hình; chỉ ô hẹp nhất (Slide Over) dùng bố cục máy dọc.
- `Hud.arrange()` đo phần màn hình còn trống mỗi khi khay mở, đóng hay đổi cỡ, rồi `Stage.aim()` dời và thu nhỏ phòng cho vừa. Không dời giữa lúc đang kéo nét.
- Chụm hai ngón thì phóng vào chỗ hai ngón; thu ra thì phòng tự về giữa.
