# Thư viện Truyện UV

Website tĩnh để đăng và đọc nhiều bộ truyện UV. Mã nguồn HTML, CSS và JavaScript thuần phục vụ trực tiếp trên GitHub Pages. Marked.js, DOMPurify, font chữ và hình ảnh đi kèm trong dự án.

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
| `index.html`, `library.html`, `series.html` | Thư viện chung, tủ truyện và trang riêng của mỗi bộ |
| `catalog.html`, `reader.html`, `extras.html` | Mục lục, trình đọc và ngoại truyện |
| `author.html` | Quản lý truyện, đăng và sửa tập, xem trước Markdown, tải tệp |
| `404.html`, `.nojekyll` | Trang lỗi và cấu hình phục vụ tệp tĩnh |
| `data/novel.json` | Tên truyện, tác giả, banner, bìa, mô tả và thể loại |
| `data/chapters.json` | Phần, ARC, tập, ngoại truyện và mục mẫu |
| `novels/main/`, `novels/extras/` | Các tập truyện chính và ngoại truyện |
| `novels/examples/` | Tập mẫu kỹ thuật |
| `assets/illustrations/` | Ảnh bìa, banner và minh họa |
| `assets/css/`, `assets/js/`, `assets/fonts/`, `assets/vendor/` | Giao diện, chức năng, font và thư viện |
| `templates/` | Mẫu Markdown và cấu trúc JSON |

## Thư viện nhiều truyện UV

Mở **Thư viện** để tìm theo truyện, anime hoặc thể loại. Có thể lưu truyện vào tủ, mở mục **Đọc tiếp** theo tiến độ và xem **Tập mới cập nhật** của toàn thư viện. Trình đọc có nút **Chọn tập** để nhảy sang ARC khác. Trên trang đọc, nút **In tập hoặc lưu PDF** mở hộp thoại in của trình duyệt.

Vào **Quản lý truyện**, chọn bộ cần chỉnh sửa và kết nối GitHub. Có thể sửa thông tin và ảnh truyện, đổi tên phần, ARC hoặc nhóm ngoại truyện, sửa tiêu đề và Markdown của tập đã đăng, chuyển tập sang ARC hoặc nhóm cùng loại, hoặc ẩn và hiện lại tập. Tập đã sửa giữ nguyên ID và đường dẫn Markdown. Các thay đổi sẽ xuất hiện trên trang công khai sau khi GitHub Pages triển khai.

Chọn **Tạo truyện UV** để thêm bộ mới với thông tin, ảnh bìa, ảnh nền, phần và ARC đầu tiên. Trong từng bộ, có thể tạo phần, ARC, nhóm ngoại truyện và đăng thêm tập.

Karashi Chronicles dùng nguyên các tệp hiện có trong `data/` và `novels/`. Trang giới thiệu Karashi nằm tại `series.html`. Các đường dẫn mục lục, ngoại truyện và tập đã chia sẻ tiếp tục dùng được. Danh sách bộ truyện nằm trong `data/series.json`. Metadata và mục lục của mỗi bộ mới nằm ở `data/series/<id>/`, còn Markdown ở `novels/series/<id>/`. Tham số `series` giúp phân biệt các bộ trên cùng một website.

## Upload trực tiếp trên web

1. Mở [Quản lý truyện](https://bichdaynekilo8n8.github.io/karashi-chronicles/author.html) và chọn bộ truyện. Trong **Kết nối GitHub**, mở **Tạo mã GitHub**.
2. Ở GitHub, chọn **Only select repositories**, đánh dấu **karashi-chronicles**, xác nhận quyền **Contents → Read and write**, rồi tạo mã.
3. Dán mã vào ô **Mã truy cập GitHub** trong trang quản lý và bấm **Kết nối**. Mã được giữ trong tab hiện tại, có thể xóa bằng **Ngắt kết nối**. Không đưa mã vào tệp hay commit.
4. Chọn ARC hoặc nhóm, nhập tiêu đề và dán nội dung hoặc mở tệp Markdown. Trang tự điền số tập, ID và ngày.
5. Bấm **Upload lên GitHub**. Tập và mục lục được cập nhật trong cùng một commit. Trang báo khi cả hai tệp đã có trên GitHub Pages và hiện **Mở tập truyện**.

Trong **Chi tiết tập**, bạn có thể sửa số tập, ID và ngày, hoặc tải riêng tệp Markdown để lưu bản nháp. Mã truy cập cấp quyền ghi vào repo công khai. Các lần đăng thành công đều đưa nội dung lên nhánh `main`.

Để đăng một loạt tập, mở **Đăng nhiều tập** trong trang quản lý, chọn ARC hoặc nhóm ngoại truyện rồi chọn các tệp Markdown. Trang sắp tệp theo tên, gợi ý tiêu đề và số tập. Kiểm tra danh sách, sửa các mục cần thiết rồi bấm **Đăng tất cả tập**. Một lượt hỗ trợ tối đa 20 tệp, tổng cộng 6 MB và dưới 2 MB mỗi tập. Markdown và mục lục được lưu trong cùng một commit.

Tập mới đăng ghi thời điểm xuất bản vào `publishedAt`. Tập cũ dùng ngày hiện có làm mốc cho tới lần sửa đầu tiên. Bảng tập mới dựa vào mốc xuất bản để chỉnh sửa nội dung không làm thay đổi thứ tự cập nhật.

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
