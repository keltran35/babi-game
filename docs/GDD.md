# Thiết kế game

**Ý tưởng:** về sửa lại căn gác tập thể của bà ở một thành phố Việt Nam. Không thua, không đếm giờ, không chấm điểm.

**Vòng chơi:** chọn phòng hoặc nhận đơn → dọn rác → sửa tường → lau → sơn hoặc dán giấy → lát sàn → mở thùng, xếp đồ → trang trí tự do bằng Kho đồ.

**Phòng:** mười phòng, mỗi phòng một style, mở sẵn tất cả. Thêm đơn đặt hàng tự sinh không giới hạn, khác nhau về kích thước, cửa sổ, hư hỏng và đồ.

**Nguyện vọng:** mỗi chủ nhà có 4-10 mong muốn về cách sắp xếp và màu sắc. Không bắt buộc, không trừ điểm. Làm được một điều nhận một tim, không bao giờ mất. Tim mở 10 món đồ hiếm (4 đến 150 tim).

**Luật cảm giác chơi**
- Nét cọ khóa vào bề mặt bắt đầu chạm, không lem sang chỗ khác.
- Đạt 95% thì phần còn lại tự hoàn tất. Nút Gợi ý làm sáng chỗ còn thiếu.
- Phải lau sạch tường trước khi sơn. Kính và sàn không sơn được.
- Nhặt hết rác mới lau được sàn. Lau và sơn xong thì thùng đồ mới tới.
- Đồ không chồng lên nhau: thả lệch một chút thì tự trượt vào chỗ trống gần nhất, không có chỗ thì về chỗ cũ.
- Mỗi hành động có chuyển động, hình ảnh và âm thanh.

**Điều khiển:** bút làm việc, tay di chuyển.

| | Bút + tay | Chỉ tay | Chuột |
|---|---|---|---|
| Công cụ | Bút | 1 ngón | Trái |
| Xoay | 1 ngón | 2 ngón | Phải |
| Zoom | Chụm | Chụm | Con lăn |
| Xoay đồ | Kéo vòng quanh đồ hoặc nút | Như bên trái | Như bên trái, hoặc `R` |
| Hoàn tác / làm lại | Chạm 2 / 3 ngón | Như bên trái | `Ctrl+Z` / `Ctrl+Y` |

Lực nhấn tăng độ rộng và độ mạnh. Nghiêng bút làm cọ rộng hơn và xoay cọ theo hướng bút.

**Ranh giới:** chỉ học thể loại từ Hozy. Không dùng tên, asset, cốt truyện, bố cục màn hay UI của game đó.

## Quán xá Việt Nam
Sáu phòng riêng: tạp hoá, tiệm phở, cà phê cóc, xe bánh mì, hớt tóc, nhà ngày Tết. Mỗi quán có bộ đồ riêng và 4 nguyện vọng gắn với nghề, luôn được chọn trước nguyện vọng chung:
- **Bày cùng chỗ**: "2 tô phở và đĩa quẩy trên cùng một bàn"
- **Kê quanh**: "4 ghế nhựa quanh một bàn cóc"
- **Treo cao**: biển hiệu, lồng chim

Đơn mở quán (`quan-<n>`) là chi nhánh nhỏ hơn của một trong sáu quán, vô tận như đơn sửa nhà. Biển hiệu, đồ đạc đều chung chung, không dùng nhãn hàng thật.

## Không khí
- **Giờ trong ngày:** một nút đổi Ban ngày → Hoàng hôn → Buổi tối, mỗi phòng nhớ giờ của mình. Đèn người chơi đặt vào phòng tự sáng khi trời tối.
- **Phản hồi:** bọt khi lau, vụn vữa khi trét, giọt sơn đúng màu đang lăn, bụi khi đồ chạm sàn, lấp lánh khi xong một mặt, tim khi đạt nguyện vọng, giấy màu khi xong phòng.
- **Âm thanh:** đồ gỗ, vải, kim loại, gốm, giấy, cây có tiếng đặt riêng. Nhạc và tiếng tắt riêng được; nhạc, tiếng cọ, tiếng đồ vật, tiếng báo và tiếng nền có âm lượng riêng.
- **Tiếng nền:** mưa, sóng biển, ồn trắng hoặc ồn nâu, phát đều, không có tiếng bất ngờ. Mặc định tắt.
- **Nhạc nền:** 4 bản piano chậm, êm, soạn riêng cho game, chơi bằng mẫu piano thật; mỗi phòng mở đầu bằng một bản khác nhau, phòng Việt mở đầu bằng "Bến sông" (ngũ cung). Buổi tối chơi chậm hơn. Giữa hai bản có quãng nghỉ.
- **Ảnh:** chụp căn phòng, đặt cạnh ảnh lúc mới nhận, lưu thành JPG.

## Phối màu trên tường
Một bức tường có thể sơn bao nhiêu màu tuỳ thích, hoặc phối sơn với giấy dán. Tường xong khi 95% đã có màu nào đó; chỗ sót tự lấy màu của phần sơn gần nhất. Đổi ý sơn lại một tường đã xong không làm mất tiến độ.

## Kho đồ và dụng cụ
- Kho đồ mở ngay khi thùng đồ tới, lấy bao nhiêu món cũng được, miễn còn chỗ đặt. Đồ xếp theo loại (ghế, bàn, giường, đèn, cây cối…), mỗi món chỉ nằm ở đúng một mục: cây nào cũng ở "Cây cối & hoa", dù thuộc bộ nào.
- Lọc được theo phong cách, vì nguyện vọng có lúc xin "đồ phong cách X". Sắp được theo bộ, màu, kích cỡ hoặc tên.
- Chạm ☆ để đánh dấu món yêu thích; mục "Yêu thích" chỉ là lối tắt, món đồ vẫn nằm ở mục của nó.
- **Sổ sưu tầm** ở menu ghi lại những món đã từng dùng. Không có phần thưởng khi đủ bộ, không món nào hết hạn.
- Giẻ lau, dao cạo và con lăn chỉnh được từ 40% đến 250%. Gạch lát 1×1 đến 4×4 ô, giấy dán 1 đến 4 dải mỗi lần. Cỡ được nhớ cho lần sau.
- Mọi mẫu giấy và gạch dùng được ở mọi phòng; mẫu hợp với phòng xếp trước.

## Người chơi và lời động viên
Game làm cho người đa dạng thần kinh, nhất là người tự kỷ: dễ đoán, nói thẳng nghĩa, không thúc ép, không trách.
- **Xong phòng:** một thẻ khen nêu đúng việc người chơi đã làm (nhặt bao nhiêu rác, xếp bao nhiêu món). Thẻ không tự biến mất; bấm nút nào cũng đóng được. Cùng một phòng luôn khen cùng một câu.
- **Chuỗi ngày:** đủ 15 phút trong phòng là được một ngày, cộng dồn nhiều lần chơi. Ngồi ngắm vẫn tính, bỏ máy đó quá 2 phút thì không. Ngày đổi lúc nửa đêm giờ địa phương.
- **Chọn việc để làm:** nút "Làm giúp" trong phòng làm hộ bước đang dở hoặc đưa thẳng tới phần trang trí. Ở menu, "Cách chơi" tắt được từng việc cho mọi phòng. Phần người chơi đã làm luôn được giữ, và Hoàn tác trả lại việc để tự làm; việc đã lấy lại thì game không tự làm nữa. Lời khen chỉ kể việc người chơi tự làm.
- **Lỡ một ngày:** menu nói "không sao cả, mình cùng chơi lại nhé". Tổng số ngày đã chơi không bao giờ giảm. Không có thông báo nhắc, không đếm ngược trong phòng, không phần thưởng nào bị mất.
- Ai thấy chuỗi ngày gây áp lực thì ẩn được; ẩn rồi thì trong phòng cũng không nhắc.

## Phòng riêng và Góc nghỉ
- **Phòng riêng:** người chơi chọn cỡ (nhỏ, vừa, lớn), kiểu tường và cửa (mười phong cách), tường có cửa ra vào, và 0 đến 2 cửa sổ mỗi tường, xem trước trên sơ đồ. Phòng sạch sẵn, không rác, không thùng, không nguyện vọng, không thanh tiến độ. Sơn, giấy dán, lát sàn và Kho đồ dùng như mọi phòng. Tạo bao nhiêu phòng cũng được, xóa thì hỏi lại.
- **Góc nghỉ:** một phòng bày sẵn lúc chiều tối, có tiếng mưa. Không chỉnh hay làm hỏng được gì. Hai nút (về, tắt tiếng) tự ẩn, chạm màn hình là hiện. Camera không tự chuyển động.
- **Ngồi ngắm** (Cài đặt) cho bất kỳ phòng nào: ẩn hết nút, bật tiếng mưa nếu chưa có tiếng nền. Trở lại thì âm thanh như cũ, lời nhắn đến trong lúc ngắm được để dành.

## Lối ra vào
- Nhà ở và phòng theo phong cách: một cửa đi hợp phong cách, đặt ở đoạn tường trống, ưu tiên tường nhìn thấy ngay.
- Hàng quán: mặt tiền mở, phía trước là vỉa hè, bó vỉa và một dải đường. Nhà ngày Tết mở ra sân gạch có tường lửng. Bày đồ ra ngoài được, và tính vào nguyện vọng như trong nhà.
- Khi nhìn từ phía trước, tường mặt tiền được cắt bỏ, chỉ còn chân tường để thấy lối vào.
- Cửa tính từ dữ liệu phòng (`src/core/openings.ts`), không ghi vào phòng, nên phòng đang chơi không đổi. Tranh treo đúng chỗ cửa trong save cũ được dời sang bên.
