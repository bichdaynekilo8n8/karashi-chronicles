# Kết quả kiểm thử Karashi Chronicles

Đã chạy 12 nhóm kiểm thử trong Chrome qua HTTP. Kết quả cuối là 12 nhóm đạt. Website được thử ở cả gốc máy chủ và một thư mục con mô phỏng URL repository của GitHub Pages.

| Nhóm | Điều đã xác nhận |
|---|---|
| Trang chủ | Đọc dữ liệu JSON, hiển thị 3 phần và 60 ARC, tải ảnh bìa, mở được bản mẫu. |
| Tìm kiếm | Gõ tên ARC tiếng Việt không dấu và chuyển đến đúng ARC. |
| Mục lục lớn | Dùng dữ liệu giả lập gồm 1.103 tập chính, trong đó có một bản nháp. Tìm thấy 1.100 tập theo bộ lọc thử nghiệm, hiển thị theo từng nhóm 40, sắp xếp theo ngày và ẩn bản nháp. |
| Trình đọc | Chỉ gửi một yêu cầu tải Markdown cho tập đang mở. Hiển thị chữ đậm, chữ nghiêng và chú thích. Ảnh dùng đường dẫn tương đối, lazy loading và có chế độ xem lớn. HTML thô bị loại bỏ. |
| Tiến độ và bookmark | Lưu đoạn đọc, khôi phục sau khi mở lại, đổi Sepia, cuộn về đầu và nhảy đến bookmark. |
| Tùy chỉnh đọc | Đổi kiểu và cỡ chữ, bật đọc tập trung, thoát bằng Escape, đánh dấu đã đọc và chuyển tập bằng phím mũi tên. |
| Trạng thái đọc | Mở đúng tập từ Tiếp tục đọc. Mục lục lọc được bookmark và hiển thị trạng thái đã đọc. |
| Ngoại truyện | Lọc theo nhóm gia đình, mở bằng cùng trình đọc và quay lại đúng nhóm. |
| Xử lý lỗi | Hiển thị lỗi cho ID sai, tập không tồn tại, bản nháp và Markdown trả HTTP 404. |
| Soạn tập | Xem trước, đếm từ, kiểm tra tên và nội dung hai tệp xuất, nhập lại JSON, từ chối ID trùng. |
| Giao diện sáng và 404 | Đổi giao diện sáng. Trang 404 xác định đúng trang chủ dưới đường dẫn repository. |
| Di động | Trang chủ, mục lục, ngoại truyện, trình đọc và trang soạn tập không tràn ngang ở 360 px. |

Kiểm tra tĩnh gồm cú pháp các tệp JavaScript, cấu trúc JSON, các đường dẫn cục bộ và tính toàn vẹn của ZIP. Dữ liệu giả lập chỉ dùng trong môi trường kiểm thử.

Bản bàn giao chưa được xuất bản lên một repository GitHub Pages thật. Kiểm thử trình duyệt thực hiện trên Chrome. Tập mẫu là nội dung hướng dẫn định dạng, còn các ARC chờ tác giả bổ sung Markdown chính thức.
