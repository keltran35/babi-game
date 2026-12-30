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

## M3
| Vấn đề | Xử lý |
|---|---|
| Save từ M2: lần mở thứ hai sàn bị hỏng hình | Sửa: ghi lại mọi bề mặt sau khi nâng cấp; schema 3 tự sửa save đã hỏng, có unit test và e2e |
| Thùng đồ mới của bản cập nhật nằm đè lên đồ đã xếp | Sửa: thùng tự né sang chỗ trống, có unit test |
| Về menu khi lưu thất bại thì mất tiến trình mà không báo | Sửa: hỏi trước khi rời phòng, có e2e |
| Lấy đồ treo tường từ Kho đồ có thể nằm ở bức tường đang bị ẩn | Sửa: chỉ treo lên tường đang thấy, có unit test |
| Sách ở mép kệ chui vào trong ván hông | Sửa, có unit test |
| Báo lát sàn xong khi vẫn còn vài ô cũ | Sửa: tự lát nốt, có e2e |
| Kéo trong bảng pha màu kêu lách tách liên tục | Sửa, có e2e |

## M4
| Vấn đề | Xử lý |
|---|---|
| Dán dải giấy cuối làm giấy lốm đốm lên phần tường đã sơn | Sửa, có unit test |
| Chơi lại phòng hoặc nhập save cũ thì mất tim, đồ hiếm khóa lại | Sửa: tim lưu riêng khỏi phòng, có e2e |
| Giấy dán tường bị lộn ngược | Sửa, xem bằng ảnh |
| Mép tường dán giấy có đường chấm màu giấy cũ | Sửa, xem bằng ảnh |
| Chấm một nét màu mới lên tường đã dán giấy bị tính là sơn xong | Sửa, có unit test |
| Phòng đang làm từ bản cũ tự nhiên có tường nứt | Sửa, có e2e |
| Đồ trên tầng cuối của kệ có nóc chui vào ván | Sửa, có unit test |
| Thông báo "chơi offline" đè lên lời nhắc của game | Sửa: chờ lời nhắc tắt mới hiện, có e2e |
| E2E có thể chạy trên bản build cũ mà không ai biết | Sửa: Playwright luôn build trước khi chạy |

## M4b
| Vấn đề | Xử lý |
|---|---|
| Mã đồ mới trùng mã đồ Bauhaus, làm đổi phòng cũ | Sửa trước khi commit; test cấm trùng mã và canh phòng cũ không đổi |
| Khoảng cách tới đồ treo tường tính sai chỗ | Sửa, có unit test cho cả 4 tường |
| Nguyện vọng "bày bàn thờ" được tính cả khi bày lên bàn trà | Sửa: kiểm đúng món đồ được nêu, có unit test |

## M5
| Vấn đề | Xử lý |
|---|---|
| Lần đầu đổi giờ bị đứng hình 1,5 giây | Sửa: dựng shader ngầm khi mở phòng, cho cả hai chiều sáng và tối; đo lại chiều sáng → tối, khung chậm nhất 56 ms |
| Tắt mở nhạc nhanh hoặc quay lại app thì hai đoạn nhạc đè nhau | Sửa, có unit test |
| Chụp ảnh khi đang chọn đồ thì nút xoay, cất vẫn hiện mà không chạy | Sửa, có e2e |
| Chụp ảnh lỗi giữa chừng làm phòng méo hình, không báo gì | Sửa, có e2e |
| Thông báo lưu ảnh lỗi nằm khuất sau khung ảnh | Sửa |

## M5.1: nhạc piano và tốc độ
| Vấn đề | Xử lý |
|---|---|
| Nhạc sinh ngẫu nhiên nghe lạc nốt | Bỏ; thay bằng 4 bản soạn sẵn, test cấm nốt ngân dài chỏi nhau |
| Mở phòng chậm (7,2 giây với CPU chậm 4 lần) | Sửa: vẽ hoa văn bỏ phần nằm ngoài ô (hình giống hệt từng byte), không mã hoá PNG, shader dựng ở luồng phụ; còn 3,5 đến 4,6 giây |
| Chạm lần đầu khựng 0,5 giây | Sửa: mở âm thanh ngay khi phòng vừa hiện |
| Tiếng bấm nút trước lần chạm đầu bị dồn lại kêu cùng lúc | Sửa |
| Một mẫu piano tải lỗi thì mất nhạc cả buổi | Sửa: lần chạm sau tự tải lại, có e2e |
| Tiếng vang lặp mỗi 0,24 giây vì hàm ngẫu nhiên tràn số | Sửa, tạo lại mẫu |
| Hai test e2e chỉ trượt trên máy CI | Sửa: so sánh số thực có sai số, bỏ ảnh chụp không dùng |

## Điện thoại
| Vấn đề | Xử lý |
|---|---|
| Trên iPhone, thanh công cụ che phòng, bảng tiến độ tràn và bị nút đè | Sửa: hai bố cục riêng cho máy dọc và máy ngang, có e2e ở 4 cỡ máy |
| Hộp xác nhận "Chơi lại" nằm dưới menu Cài đặt | Sửa, có e2e |
| Ảnh phòng ngoài menu bị cắt trên dưới khi chụp từ máy dọc | Sửa |
| Zoom sát sàn có thể đưa máy quay xuống dưới sàn | Sửa, có unit test |
| iPad chia đôi màn hình bị chuyển sang bố cục điện thoại | Sửa, có e2e |

## Tường nhiều màu
| Vấn đề | Xử lý |
|---|---|
| Đổi màu sơn giữa chừng thì phần đã sơn không được tính, tiến độ kẹt | Sửa: mọi màu đều tính; save cũ được nhận lại khi mở, có unit test |
| Tự hoàn tất phủ màu cuối lên màu khác | Sửa: chỗ sót lấy màu gần nhất, có unit test |
| Chỗ vá bị nhạt vì lấy màu ở mép nét sơn, kể cả với save cũ | Sửa: mép lem được đánh dấu riêng, không dùng để vá; có unit test |
| Đổi màu làm nét sơn mờ biến mất | Sửa, có unit test |
| Hoàn tác hoặc mở lại có thể tự hoàn tất tường | Sửa: chỉ làm một lần khi nâng cấp save cũ, có unit test |
| Tự hoàn tất chạy dần làm đổi nét sơn mới, nét nhạt khi hoàn tác hoặc đổi màu | Sửa: vá xong trong một bước, không đụng nét sau đó; có unit test |
| Dải giấy còn thiếu cạnh cửa sổ bị chia đôi hai mẫu; giấy lốm đốm trên phần sơn | Sửa, có unit test |
| Save cũ: sơn rất nhạt bị tính là xong, tường đang tự hoàn tất bị loang | Sửa, có unit test |
| Bản cũ hiểu nhầm tường nhiều màu là giấy dán | Sửa: save lên phiên bản 5, bản cũ báo save mới hơn |

## Cửa, vỉa hè và sân
| Vấn đề | Xử lý |
|---|---|
| Đồ trượt, bị bấm hoặc được đặt xuyên qua tường mặt tiền | Sửa; trượt và đặt có unit test |
| Đồ từ Kho đồ treo đúng chỗ cửa có thể mất khi mở save cũ | Sửa: không còn chỗ thì để nguyên, có unit test |
| Dán giấy tự hoàn tất khi còn thiếu dải trên cửa | Sửa: ngưỡng 98% cho giấy dán |

## Zoom sát
| Vấn đề | Xử lý |
|---|---|
| Zoom vào đồ thì camera bay xuyên qua món đồ | Sửa: nhắm vào món gần nhất, có e2e |
| Dời tay hoặc xoay rồi zoom vẫn về điểm cũ; chụm ngoài phòng thì nhìn xuống góc sàn | Sửa: nhắm lại khi tay dời quá 24 px |
| Ảnh ở menu thành ảnh cận cảnh | Sửa: chụp từ góc toàn phòng, có unit test |
| Đồ lấy từ Kho đồ treo lên tường sau lưng | Sửa: chỉ chọn tường phía trước |

## Thoả sức decor
| Vấn đề | Xử lý |
|---|---|
| Bóng sọc trên tường, cửa sổ đổ bóng: khung và nẹp đổ bóng trong khi tường thì không | Sửa: vỏ phòng không đổ bóng, thêm vệt tối dưới chân đồ |
| Hoàn tác việc dời tranh sang tường khác thì tranh vẫn hiện ở tường cũ | Sửa, có e2e |
| Lấy đồ từ kho mất khoảng 200 ms khi phòng có gần 600 món | Sửa: tối đa 13 ms với 1.383 món; có unit test là không bỏ sót chỗ trống |
| Vệt bóng lơ lửng ở mép bàn, mép kệ | Sửa: cắt theo mặt đỡ |
| Đồ cao để ở tầng giữa đảo bếp đâm vào ngăn kéo | Sửa mô hình, có unit test cho mọi kệ mới |
| Giường trẻ em kê đầu giường sát tường mà không được tính nguyện vọng | Sửa: đầu giường quay về phía sau, có unit test |
| Lều vải và dây cờ mất mặt khi nhìn từ phía trong | Sửa |
| Mở một thẻ trong Kho đồ làm khựng 0,7–1,6 giây trên CPU chậm 4 lần | Sửa: ảnh món đồ vẽ dần, mỗi khung hình một món |
| Bảng đổi màu trên điện thoại lệch hàng, chồng lên Kho đồ | Sửa |
| Hàm `still` trong e2e không hề chờ phòng đứng yên | Sửa; cả bộ e2e chạy lại |
| Một lần e2e báo shader lỗi | Tiến trình đồ hoạ của Chrome bị sập trên máy thử: làm sập cố ý ra đúng thông báo đó. Game tự hồi phục, có e2e với phòng đầy đồ |
| CI trượt 22 test sau khi `still` biết chờ thật | Sửa test: đếm khung hình thay vì giây, vì CI vẽ bằng CPU mất cả giây mỗi khung. `E2E_SOFT=1` tái hiện CI trên máy mình |
| Một lần phòng không vẽ khung đầu tiên sau khi nhập save, lúc chạy 4 trình duyệt vẽ bằng CPU | **Chưa rõ nguyên nhân**, không tái hiện được sau hơn 80 lượt mở. `ready` trong e2e sẽ ghi trạng thái nếu gặp lại |

## Chuỗi ngày và lời khen
| Vấn đề | Xử lý |
|---|---|
| Thẻ khen che lời báo nguyện vọng và lời báo đủ 15 phút | Sửa: các lời báo chờ thẻ đóng rồi mới hiện lần lượt, có e2e |
| Bộ nhớ trình duyệt đầy: thời gian không tăng, lời khen lặp mỗi 5 giây, không ẩn được chuỗi ngày | Sửa: giá trị không lưu được thì nhớ tạm đến khi đóng trang, có e2e |
| Bay về múi giờ phía tây thì một ngày được tính hai lần | Sửa, có unit test |
| Đủ 15 phút đúng lúc chuyển app thì không thấy lời khen | Sửa: đợi người chơi quay lại |
| Hoàn tác rồi đặt lại món cuối thì thẻ khen hiện lại | Sửa: mỗi lần mở phòng chỉ hiện một lần, có e2e |
| Menu mở qua đêm vẫn báo "hôm nay đủ 15 phút" | Sửa: vẽ lại khi quay về app |
| Chơi lại phòng thì thẻ khen kể tim đã có từ trước | Sửa câu chữ: "Phòng này đã có N ❤️" |
| Hai tin của app đến gần nhau thì tin trước bị mất | Sửa: xếp hàng |

## Tự chọn: âm thanh, việc muốn làm, kho đồ
| Vấn đề | Xử lý |
|---|---|
| Nhờ làm giúp khi đang dán giấy dở thì phần còn lại bị sơn màu lạ | Sửa: phần còn lại theo giấy hoặc sơn của người chơi, có e2e |
| Hoàn tác để tự làm, mở lại phòng thì game lại làm hộ | Sửa: nhớ việc đã lấy lại theo từng phòng, có e2e |
| Trình duyệt chặn lưu thì lựa chọn "Chỉ trang trí" không có tác dụng | Sửa, có e2e |
| Hoàn tác về trước lúc giao đồ thì mất nút Làm giúp | Sửa, có e2e ở ba cỡ màn hình |
| Một phòng có save hỏng làm cả menu báo "Chưa bắt đầu" | Sửa: bỏ qua dữ liệu hỏng, có e2e |
| Đánh dấu yêu thích ở hai tab thì mất bớt | Sửa: đọc lại trước khi ghi, có unit test |
| Kho đồ che thanh công cụ trên iPad | Sửa: nằm giữa hai cột nút |
| "Vào thẳng trang trí" khựng khoảng 0,6 giây trên CPU chậm 4 lần | Giảm còn khoảng 0,4 giây: dựng sẵn mô hình thùng, bỏ bước dò mép trên tường trống. Chỉ xảy ra một lần sau cú chạm, **để lại** |
| Mở Kho đồ lần đầu khựng khoảng 0,3 giây trên CPU chậm 4 lần (bản trước 0,2) | **Để lại**: chỉ lần đầu, chuyển mục không chậm hơn bản trước |
| Lấy lại hai việc liên tiếp thì game quên việc lấy lại trước | Sửa: mỗi lần hoàn tác chỉ đổi việc của chính nó, có e2e |
| Nhờ làm giúp khi đang lát sàn dở thì phần còn lại có thể ra mẫu khác | Sửa: lát tiếp mẫu người chơi đang dùng, có e2e |

## Tối ưu tốc độ
Đo trên CPU chậm 4 lần. "Tổng khựng" là tổng thời gian game không phản hồi.

| Việc | Trước | Sau |
|---|---|---|
| Kho đồ, lần mở đầu: tổng khựng | 3,1 giây | 0,8–0,9 giây |
| Sổ sưu tầm, lần mở đầu: tổng khựng | 2,3 giây | 0,4–0,7 giây |
| Kho đồ, chuyển mục: tổng khựng | 0,6 giây | 0,2–0,3 giây |
| Vào thẳng trang trí: tổng khựng | 0,55 giây | 0,45 giây |
| Mở phòng: tới hình đầu tiên (trung vị 8 lần đo xen kẽ) | 2,30 giây | 2,21 giây |
| Lau, sơn, xoay phòng có 150 món | 60 khung hình/giây | không đổi |

- Khối bo góc dựng từ mẫu tính sẵn (`roundedBox` trong `kit.ts`), ảnh Kho đồ mã hoá ngoài luồng chính, vết bẩn tính nhanh hơn mà giống từng byte, không tạo lại khung vẽ khi kích thước không đổi. `speed.test.ts` so kết quả với bản chậm.
- **Để lại:** mở phòng vẫn chủ yếu là dịch shader (three.js) và dàn trang lần đầu. Cần đo trên iPad thật trước khi sửa tiếp.

## Phản hồi khi chơi thử
| Vấn đề | Xử lý |
|---|---|
| Đang dỡ đồ mà lát lại sàn thì kéo thùng không được nữa, như bị đứng: bút vẫn cầm "Lát sàn" mà game không nói gì | Sửa: lát kín lại thì tự về Tay; chạm thùng hay đồ khi cầm dụng cụ thì có lời nhắc; Gợi ý đưa về Tay. Có e2e |

## Phòng riêng và Góc nghỉ
| Vấn đề | Xử lý |
|---|---|
| Nút đã ẩn ở góc nghỉ vẫn bấm trúng | Sửa, có e2e |
| Save hỏng ở phòng riêng: "Chơi lại từ đầu" lại xóa mất phòng | Sửa: dựng lại phòng trống cùng lựa chọn |
| Tắt "Âm thanh" mà còn nhạc thì nút ghi "Bật tiếng" | Sửa: nút theo cả hai |
| Phòng đã xóa hiện lại khi bấm Back | Sửa: chỉ tạo phòng từ màn Tạo phòng, có e2e |
| File xuất của phòng riêng không nhập lại được sau khi xóa | Sửa: nhập từ phòng nào cũng được, trùng số thì đổi số, có e2e |
| Lời khen, lời báo đến lúc ngồi ngắm bị mất | Sửa: để dành tới lúc trở lại, có e2e |
| Thẻ "Tạo phòng trống" bị đếm như một phòng | Sửa: lớp CSS riêng |
| Nút số cửa sổ hẹp hơn 40 px | Sửa, có e2e ở ba cỡ màn hình |
