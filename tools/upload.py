"""Run the author page locally and publish one new episode per Git commit."""

import json
import re
import secrets
import subprocess
import tempfile
import threading
import webbrowser
from datetime import date
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

PROJECT = Path(__file__).resolve().parents[1]
CATALOG = Path("data/chapters.json")
ID = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
GITHUB = re.compile(
    r"(?:https://github\.com/|git@github\.com:|ssh://git@github\.com/)"
    r"(?P<owner>[a-zA-Z0-9-]+)/(?P<repo>[a-zA-Z0-9_.-]+?)(?:\.git)?/?"
)
MAX_UPLOAD = 2 * 1024 * 1024


class PublishError(Exception):
    pass


def git(folder, *args, check=True):
    try:
        result = subprocess.run(
            ["git", "-C", str(folder), *args],
            capture_output=True, encoding="utf-8", errors="replace", timeout=150,
        )
    except FileNotFoundError as error:
        raise PublishError("Chưa tìm thấy Git. Hãy cài Git for Windows và mở lại.") from error
    except subprocess.TimeoutExpired as error:
        raise PublishError("Git phản hồi quá chậm. Kiểm tra mạng hoặc cửa sổ đăng nhập rồi thử lại.") from error
    if check and result.returncode:
        print(result.stderr.strip() or result.stdout.strip(), flush=True)
        raise PublishError("Git không hoàn tất lệnh " + args[0] + ". Xem chi tiết trong cửa sổ Upload.")
    return result


def checked_episode(body):
    if not isinstance(body, dict):
        raise PublishError("Dữ liệu tải lên không hợp lệ.")
    kind, group, episode_id, number, title, updated, status, markdown = (
        body.get(key) for key in ("kind", "group", "id", "number", "title", "updated", "status", "markdown")
    )
    if kind not in ("main", "extra") or not all(
        isinstance(value, str) and len(value) <= 100 and ID.fullmatch(value)
        for value in (group, episode_id)
    ):
        raise PublishError("Loại tập, ID tập hoặc ARC / nhóm không hợp lệ.")
    if not isinstance(title, str) or not title.strip() or len(title.strip()) > 200 or "\n" in title or "\r" in title:
        raise PublishError("Tiêu đề cần từ 1 đến 200 ký tự trên một dòng.")
    if type(number) is not int or not 1 <= number <= 9007199254740991:
        raise PublishError("Số tập phải là số nguyên dương.")
    try:
        if date.fromisoformat(updated).isoformat() != updated:
            raise ValueError()
    except (ValueError, TypeError):
        raise PublishError("Ngày cập nhật phải có định dạng YYYY-MM-DD.") from None
    if status != "published":
        raise PublishError("Upload chỉ dành cho tập đã sẵn sàng xuất bản.")
    if not isinstance(markdown, str) or not markdown.strip() or "\x00" in markdown:
        raise PublishError("Nội dung Markdown trống hoặc không hợp lệ.")
    if not markdown.endswith("\n"):
        markdown += "\n"
    directory = "main" if kind == "main" else "extras"
    episode = {
        "id": episode_id, "number": number, "title": title.strip(),
        "updated": updated, "status": status, "file": f"novels/{directory}/{episode_id}.md",
    }
    return kind, group, episode, markdown


class Publisher:
    def __init__(self, source, checkout, remote):
        self.checkout = checkout
        self.lock = threading.Lock()
        match = GITHUB.fullmatch(remote)
        if not match:
            raise PublishError("Hãy mở công cụ trong bản clone GitHub có remote origin.")
        owner, repo = match.group("owner", "repo")
        self.repository = f"https://github.com/{owner}/{repo}"
        self.site = f"https://{owner.lower()}.github.io/{repo}/"
        git(source, "clone", "--quiet", "--depth", "1", "--single-branch", "--branch", "main", "--", remote, str(checkout))
        for setting in ("user.name", "user.email"):
            value = git(source, "config", "--get", setting, check=False).stdout.strip()
            if value:
                git(checkout, "config", setting, value)
        self.latest = self.read_catalog()

    def read_catalog(self):
        try:
            data = json.loads((self.checkout / CATALOG).read_text(encoding="utf-8"))
            if data["version"] != 1:
                raise ValueError("Phiên bản dữ liệu không được hỗ trợ")
            return data
        except (OSError, KeyError, TypeError, ValueError) as error:
            raise PublishError("Không đọc được data/chapters.json trên nhánh main.") from error

    def save_episode(self, data, kind, group_id, episode, markdown):
        output = self.checkout / episode["file"]
        try:
            parts = data["parts"]
            arcs = [arc for part in parts for arc in part["arcs"]]
            extras = data["extras"]
            groups = arcs if kind == "main" else extras
            group = next((item for item in groups if item["id"] == group_id), None)
            if group is None:
                raise PublishError("ARC / nhóm không còn tồn tại trên GitHub.")
            entries = group["episodes"]
            episodes = [item for parent in [*arcs, *extras] for item in parent["episodes"]]
            episodes.extend(data.get("examples", []))
            existing = next((item for item in episodes if item["id"] == episode["id"]), None)
            if existing:
                if (existing in entries and existing == episode and output.is_file() and
                        output.read_bytes() == markdown.encode("utf-8")):
                    return False
                raise PublishError(f'ID {episode["id"]} đã có trên GitHub. Hãy dùng ID khác.')
            if any(item["id"] == episode["id"] for item in [*parts, *arcs, *extras]):
                raise PublishError("ID này đã được dùng cho phần, ARC hoặc nhóm.")
            if any(item["number"] == episode["number"] for item in entries):
                raise PublishError("Số tập đã có trong ARC / nhóm. Hãy đổi số tập rồi thử lại.")
            if output.exists() or any(item["file"] == episode["file"] for item in episodes):
                raise PublishError("Đường dẫn Markdown đã có trên GitHub.")
            if not output.resolve().is_relative_to(self.checkout) or not (self.checkout / CATALOG).resolve().is_relative_to(self.checkout):
                raise PublishError("Đường dẫn tập hoặc mục lục trỏ ra ngoài repository.")
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_bytes(markdown.encode("utf-8"))
            entries.append(episode)
            (self.checkout / CATALOG).write_bytes((json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
            return True
        except (KeyError, TypeError) as error:
            raise PublishError("Cấu trúc mục lục trên GitHub không hợp lệ.") from error

    def publish(self, body):
        kind, group, episode, markdown = checked_episode(body)
        with self.lock:
            for _ in range(3):
                git(self.checkout, "fetch", "--quiet", "origin", "refs/heads/main")
                base = git(self.checkout, "rev-parse", "FETCH_HEAD").stdout.strip()
                git(self.checkout, "reset", "--quiet", "--hard", base)
                git(self.checkout, "clean", "--quiet", "-fd")
                data = self.read_catalog()
                if not self.save_episode(data, kind, group, episode, markdown):
                    self.latest = data
                    return self.result(data, episode, base)
                git(self.checkout, "add", "--", CATALOG.as_posix(), episode["file"])
                git(self.checkout, "commit", "-m", "Publish " + episode["id"])
                pushed = git(self.checkout, "push", "origin", "HEAD:refs/heads/main", check=False)
                if not pushed.returncode:
                    self.latest = data
                    commit = git(self.checkout, "rev-parse", "HEAD").stdout.strip()
                    return self.result(data, episode, commit)
                head = git(self.checkout, "ls-remote", "origin", "refs/heads/main", check=False)
                remote_head = head.stdout.split()
                if remote_head and remote_head[0] != base:
                    continue
                print(pushed.stderr.strip(), flush=True)
                raise PublishError("GitHub từ chối push. Kiểm tra đăng nhập và quyền ghi vào nhánh main trong cửa sổ Upload.")
        raise PublishError("Nhánh main vừa thay đổi nhiều lần. Hãy bấm Upload lại để dùng mục lục mới nhất.")

    def result(self, catalog, episode, commit):
        return {
            "catalog": catalog,
            "commit": f"{self.repository}/commit/{commit}",
            "reader": f'{self.site}reader.html?id={episode["id"]}',
        }


class UploadHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".css": "text/css"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PROJECT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
        )
        super().end_headers()

    def respond(self, status, value):
        body = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def valid_host(self):
        return self.headers.get("Host") == self.server.host_header

    def do_HEAD(self):
        self.send_error(405)

    def do_GET(self):
        if not self.valid_host():
            self.send_error(403)
            return
        path = unquote(urlsplit(self.path).path)
        if path == "/__karashi/session":
            self.respond(200, {"nonce": self.server.nonce})
        elif path == "/" + CATALOG.as_posix():
            self.respond(200, self.server.publisher.latest)
        elif path == "/" or path == "/author.html" or path.startswith("/assets/"):
            file = PROJECT / path.lstrip("/") if path != "/" else PROJECT / "author.html"
            asset = path.startswith("/assets/")
            if (asset and not file.resolve().is_relative_to(PROJECT / "assets")) or not file.is_file():
                self.send_error(404)
                return
            self.path = "/author.html" if path == "/" else self.path
            super().do_GET()
        else:
            self.send_error(404)

    def do_POST(self):
        if self.path != "/__karashi/upload":
            self.send_error(404)
            return
        if (not self.valid_host() or self.headers.get("Origin") != self.server.origin or
                not secrets.compare_digest(self.headers.get("X-Karashi-Upload", ""), self.server.nonce)):
            self.respond(403, {"error": "Hãy mở trang Soạn tập từ công cụ Upload trên máy."})
            return
        if self.headers.get_content_type() != "application/json":
            self.respond(415, {"error": "Định dạng dữ liệu tải lên không hợp lệ."})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_UPLOAD:
                self.respond(413, {"error": "Dữ liệu tải lên cần nhỏ hơn 2 MB."})
                return
            body = json.loads(self.rfile.read(size))
            self.respond(200, self.server.publisher.publish(body))
        except PublishError as error:
            self.respond(409, {"error": str(error)})
        except (UnicodeError, ValueError, TypeError, RecursionError):
            self.respond(400, {"error": "Không đọc được JSON tải lên."})
        except OSError as error:
            print(error, flush=True)
            self.respond(500, {"error": "Không thể ghi tệp. Kiểm tra cửa sổ Upload rồi thử lại."})

    def setup(self):
        self.request.settimeout(30)
        super().setup()


def main():
    remote = git(PROJECT, "remote", "get-url", "origin").stdout.strip()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8765), UploadHandler)
    except OSError as error:
        raise PublishError("Cổng 8765 đang được dùng. Hãy đóng cửa sổ Upload cũ rồi thử lại.") from error
    with server, tempfile.TemporaryDirectory(prefix="karashi-upload-") as temporary:
        server.host_header = "127.0.0.1:8765"
        server.origin = "http://" + server.host_header
        server.nonce = secrets.token_urlsafe(32)
        print("Đang tải mục lục mới nhất từ GitHub…", flush=True)
        server.publisher = Publisher(PROJECT, Path(temporary) / "repo", remote)
        address = server.origin + "/author.html"
        print("Mở trang Soạn tập tại " + address, flush=True)
        print("Giữ cửa sổ này mở trong lúc soạn và upload. Nhấn Ctrl+C để dừng.", flush=True)
        webbrowser.open(address)
        server.serve_forever()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    except PublishError as error:
        raise SystemExit(str(error)) from error
