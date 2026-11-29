# Karashi Chronicles

Website tĩnh đọc light novel Uchiha Karashi UV. Mã nguồn HTML, CSS và JavaScript thuần phục vụ trực tiếp trên GitHub Pages. Marked.js, DOMPurify, font chữ và hình ảnh đi kèm trong dự án.

**GitHub Pages thông thường xuất bản công khai.** Người có đường dẫn có thể đọc Markdown, ảnh và JSON trong thư mục triển khai, kể cả tệp có trạng thái `draft` hay phần tóm tắt ARC. Giữ bản thảo riêng tư ngoài thư mục và nhánh xuất bản.

## Chạy trên máy

Giải nén, mở thư mục có `index.html` bằng VS Code và chạy lệnh trong Terminal.

```bash
python -m http.server 8000
```

Trên Windows, dùng `py -m http.server 8000` nếu lệnh `python` chưa có. Mở [http://localhost:8000/](http://localhost:8000/). Có thể dùng VS Code Live Server để thay cho Python. Cần mở qua HTTP vì trình duyệt thường chặn việc tải module và JSON khi mở HTML bằng `file://`.

Bản bàn giao có 3 phần, 60 ARC lấy từ dàn ý và 6 nhóm ngoại truyện. Tập `episode-001` là mẫu định dạng để thử trình đọc. Sửa tên tác giả, giới thiệu, ảnh bìa và thể loại trong `data/novel.json`.

## Đưa lên GitHub Pages

1. Tạo repository trên GitHub. Chọn repository công khai nếu dùng GitHub Free.
2. Đưa **nội dung bên trong thư mục giải nén** lên nhánh `main`. Kiểm tra `index.html` và `.nojekyll` nằm ở thư mục gốc của repository. Đưa đủ các thư mục con, đặc biệt là `assets/`, `data/` và `novels/`.
3. Vào **Settings → Pages**. Chọn **Deploy from a branch**, nhánh **main**, thư mục **/(root)**, rồi **Save**.
4. Sau khi GitHub cung cấp URL, mở trang chủ, mục lục và đường dẫn trực tiếp `https://TEN-TK.github.io/TEN-REPO/reader.html?id=episode-001`. Thay hai tên bằng thông tin của bạn.

Tham khảo [tài liệu GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Cấu trúc thư mục

| Đường dẫn | Nội dung |
|---|---|
| `index.html`, `catalog.html`, `reader.html`, `extras.html` | Trang chủ, mục lục, trình đọc, ngoại truyện |
| `author.html` | Soạn tập, xem trước Markdown, tải tệp |
| `404.html`, `.nojekyll` | Trang lỗi và cấu hình phục vụ tệp tĩnh |
| `data/novel.json` | Tên truyện, tác giả, banner, bìa, mô tả và thể loại |
| `data/chapters.json` | Phần, ARC, tập, ngoại truyện và mục mẫu |
| `novels/main/`, `novels/extras/` | Các tập truyện chính và ngoại truyện |
| `novels/examples/` | Tập mẫu kỹ thuật |
| `assets/illustrations/` | Ảnh bìa, banner và minh họa |
| `assets/css/`, `assets/js/`, `assets/fonts/`, `assets/vendor/` | Giao diện, chức năng, font và thư viện |
| `templates/` | Mẫu Markdown và cấu trúc JSON |

## Upload một nút

Dùng công cụ này trên Windows để đưa một tập và mục lục lên GitHub trong cùng một commit.

1. Cài Git for Windows và Python 3.10 trở lên. Thiết lập tên và email Git như khi bạn push lần đầu.
2. Trong bản clone hiện có của repository, chạy `git pull --ff-only origin main` một lần để lấy công cụ mới. Nếu chưa clone, chạy `git clone https://github.com/bichdaynekilo8n8/karashi-chronicles.git` rồi mở thư mục vừa tạo.
3. Bấm đúp `Start-Upload.cmd`. Công cụ sẽ lấy mục lục mới nhất và mở trang Soạn tập trên máy tại `http://127.0.0.1:8765/author.html`. Giữ cửa sổ lệnh mở trong lúc dùng. Nếu Git mở cửa sổ đăng nhập, chọn tài khoản có quyền push lên repo.
4. Chọn ARC hoặc nhóm ngoại truyện, nhập ID, số tập và tiêu đề, rồi dán nội dung hoặc mở một tệp Markdown.
5. Bấm **Upload lên GitHub**. Khi hiện **Đã tải lên GitHub**, bạn có thể mở commit hoặc đợi GitHub Pages triển khai rồi mở tập trên website.

Công cụ xử lý trong một bản clone tạm. Thư mục làm việc của bạn giữ nguyên, nên dùng `git pull --ff-only origin main` trước khi chỉnh tay hoặc push từ bản clone đó. Mỗi lần Upload đều đọc mục lục mới nhất và kiểm tra ID, số tập, đường dẫn để tránh ghi đè tập cũ. Nếu mất kết nối sau khi push, bạn có thể bấm lại với cùng nội dung và ID.

Trang Soạn tập trên GitHub Pages có lối mở công cụ trên máy và bộ nút tải tệp thủ công. Nút push chỉ xuất hiện khi chạy công cụ local. Công cụ dùng quyền Git trên máy của bạn và website công khai vẫn được phục vụ tĩnh. Để giữ bản thảo riêng, chọn **Bản nháp** rồi tải Markdown về thay vì xuất bản.

## Thêm tập qua trang Soạn tập

1. Mở **Soạn tập** ở cuối website. Nếu đã chỉnh mục lục ngoài website hoặc đang thêm nhiều tập, nhập bản `chapters.json` mới nhất để xuất trên đúng phiên bản.
2. Chọn truyện chính hay ngoại truyện và chọn ARC hoặc nhóm. Nhập ID toàn cục, số tập, tiêu đề, ngày cập nhật và Markdown. Dùng chữ thường, số và dấu gạch nối cho ID, ví dụ `arc-01-tap-01`.
3. Xem trước Markdown. Tải cả tệp **Markdown** và **chapters.json** qua hai nút riêng. Đặt Markdown tại đường dẫn hiện ở biểu mẫu và thay `data/chapters.json` bằng bản mới.
4. Trên GitHub, đưa hai tệp và ảnh liên quan lên nhánh triển khai. Có thể dùng một commit bằng Git để tệp và dữ liệu cùng có mặt. Nếu tải từng tệp trên web, đưa Markdown và ảnh lên trước khi thay JSON.
5. Khi soạn tập tiếp theo trước lúc website cập nhật, nhập lại bản JSON vừa tải xuống ở bước 1.

## Sửa mục lục bằng tay

Dùng `templates/episode.md` và `templates/chapters.json` làm mẫu. Mỗi tập nằm trong `episodes` của một ARC (truyện chính) hoặc một nhóm trong `extras` (ngoại truyện). Số tập là số nguyên dương và duy nhất trong cùng ARC hoặc nhóm. ID là duy nhất toàn bộ mục lục, kể cả ID của phần, ARC, nhóm và mục mẫu.

```json
{
  "id": "arc-01-tap-01",
  "number": 1,
  "title": "Tên tập do tác giả đặt",
  "updated": "2026-11-29",
  "status": "published",
  "file": "novels/main/arc-01-tap-01.md"
}
```

- **Sửa tập** bằng cách cập nhật Markdown và ngày `updated` theo dạng `YYYY-MM-DD`. Giữ nguyên ID để đường dẫn chia sẻ, bookmark và tiến độ ở trình duyệt còn dùng được.
- **Xóa tập** bằng cách xóa mục JSON và tệp Markdown trong cùng commit. Xóa ảnh cũ khi tập khác không còn tham chiếu đến ảnh đó.
- **Ẩn bản nháp** bằng trạng thái `draft`. Website ẩn mục đó và trình đọc từ chối mở ID đó. Thực hiện lưu ra ngoài nguồn triển khai nếu nội dung cần riêng tư.
- **Gỡ bản mẫu** sau khi đã có tập thật bằng cách đặt `"examples": []` trong `data/chapters.json` và xóa `novels/examples/episode-001.md`. Có thể giữ mục mẫu để thử giao diện.
- **Thứ tự đọc** dựa trên trường `number`. Truyện chính bỏ qua ARC trống khi tìm tập trước và sau. Ngoại truyện chuyển tập trong cùng nhóm. Số liệu tập và mục mới cập nhật trên trang chủ bao gồm truyện chính và ngoại truyện đã xuất bản.
- **Tìm kiếm** quét tiêu đề và tên nhóm từ JSON. Nhãn mới cập nhật hiển thị trong 14 ngày.

## Chèn ảnh

Lưu ảnh JPG, JPEG, PNG hoặc WebP trong `assets/illustrations/`. Ví dụ dưới đây dùng cho tệp nằm trực tiếp trong `novels/main/` hoặc `novels/extras/`.

```markdown
![Mô tả ảnh cho người đọc dùng trình đọc màn hình](../../assets/illustrations/ten-anh.webp "Chú thích dưới ảnh")
```

Đặt ảnh một mình trong đoạn để tạo chú thích dưới ảnh. Nếu chuyển Markdown vào thư mục sâu hơn, điều chỉnh số lần dùng `../`. Tên tệp nên dùng chữ không dấu và dấu gạch nối. Ảnh trong trình đọc tải trì hoãn và giữ tỷ lệ gốc. Có thể chọn ảnh để xem kích thước lớn.

## Sao lưu bằng Git

Sau khi tạo repository từ GitHub và clone về máy, chép/giải nén mã nguồn vào bản clone. Kiểm tra danh sách thay đổi trước khi lưu phiên bản và đẩy lên nhánh triển khai.

```bash
git status
git add .
git commit -m "Cap nhat tap Karashi"
git push origin main
git log --oneline
```

Giữ một bản riêng của bản thảo và ảnh gốc. Lịch sử Git của repository là bản sao cho các tệp đã commit. Nhớ đẩy commit lên remote để có bản sao ngoài máy.

## Vận hành

- Tiến độ, bookmark và cài đặt lưu trong trình duyệt hiện tại. Đổi thiết bị, đổi địa chỉ website hoặc xóa dữ liệu trang sẽ tạo trạng thái đọc mới. Khi dung lượng lưu trữ bị chặn, vẫn có thể đọc nhưng thay đổi sẽ không giữ lại.
- Số từ là ước tính theo cách tách từ của trình duyệt. Thời gian đọc tính theo 220 đơn vị từ/phút. Khi thay đổi lớn thứ tự đoạn, điểm đọc có thể cần chỉnh lại.
- Nội dung Markdown chính thức nằm trong tệp. Công cụ soạn tập giữ nội dung đang nhập trong trang cho đến khi tải xuống hoặc đóng trang. Không có dữ liệu tác giả nào cần điền vào mã nguồn ngoài thông tin truyện.
- Markdown HTML thô bị bỏ qua. HTML do Marked tạo được lọc bằng DOMPurify. Ảnh tập chỉ nhận đường dẫn JPG, PNG và WebP trong thư mục minh họa của website.
- Thư viện đi kèm gồm Marked 18.3.0, DOMPurify 3.4.11. Giấy phép thư viện và font nằm cạnh tệp phân phối.
- Banner và bìa tạo riêng cho giao diện. Có thể thay bằng ảnh của tác giả qua hai trường `banner` và `cover` trong JSON.

Xem `KIEM-THU.md` để biết các luồng đã kiểm tra.
