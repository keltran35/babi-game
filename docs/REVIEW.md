# Nhật ký review

## M1
| Vấn đề | Xử lý |
|---|---|
| Đổi màu khi tường đang tự hoàn tất thì màu mới tự phủ kín | Sửa, có e2e |
| Kéo bút tới đường chân trời của sàn sinh hàng triệu nét, đứng hình | Sửa: chỉ rải nét trong phạm vi bề mặt, có unit test |
| Tiếng cọ kêu mãi khi chuyển app giữa nét | Sửa: tạm dừng âm thanh khi ẩn |
| Màn hình chớp khi đổi độ phân giải | Sửa: đổi cỡ và vẽ trong cùng một frame |
| Thông báo khác đè mất nút Cập nhật | Sửa: hộp riêng |
| Trình duyệt chặn lưu trữ thì game không mở | Sửa |
| Đổi công cụ giữa nét gây trạng thái lẫn lộn | Sửa: khóa công cụ và màu theo nét, có e2e |
| Trỏ chuột đứng yên vẫn render liên tục | Sửa, có e2e |
| Chạm khe giữa các nút lại vẽ vào phòng | Sửa, có e2e |
| Phòng bị cắt khi iPad dựng đứng hoặc Split View | Sửa, có e2e |
| iPad chế độ nguồn thấp (khóa 30 FPS) bị hạ độ nét vô ích | Sửa: đo lại sau khi hạ, không lợi thì trả về |

## M2
| Vấn đề | Xử lý |
|---|---|
| Quét nhanh bỏ sót rác | Sửa: xét cả đoạn di chuyển, có unit test |
| Safari ngắt kết nối IndexedDB khi chạy nền thì không lưu được nữa | Sửa: tự mở lại, có e2e |
| Nhập save hoặc chơi lại bị lỗi thì autosave tắt luôn | Sửa, có e2e |
| Lỗi đọc tạm thời bị báo là save hỏng và mời người chơi xóa | Sửa: mời thử lại, không xóa |
| Lưu đúng lúc xong bức tường cuối thì thùng đồ không bao giờ tới | Sửa, có e2e |
| Chọn đồ xong màn hình không vẽ lại | Sửa, có e2e |
| Kéo đồ đang chọn lại thành xoay | Sửa: vật dưới bút được ưu tiên hơn vòng xoay, có e2e |
| Xoay đồ sát tường bị nhảy góc | Sửa, có e2e |
| Bấm Gợi ý hai lần làm rác lơ lửng | Sửa, có e2e |
