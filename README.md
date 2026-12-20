# Trắc nghiệm + Ôn lý thuyết (bản tách module)

Web tĩnh, chạy trên GitHub Pages. Không cần build.

## Chạy thử trên máy
Dùng ES modules nên **không mở bằng double-click** (`file://`). Chạy một server cục bộ trong thư mục này:

    python -m http.server 8000      # rồi mở http://localhost:8000
    (hoặc dùng Live Server trong VS Code)

Đẩy lên GitHub Pages: push nguyên thư mục này. File `.nojekyll` báo GitHub không xử lý Jekyll.

## Muốn sửa gì thì mở file nào
| Việc | File |
|---|---|
| Màu, 3 theme (Monokai / Arctic / Paper), font, motion | `css/tokens.css`, `js/core/theme.js` |
| Nút, panel, top bar, hộp thoại, chuyển theme | `css/base.css` |
| Giao diện bắt đầu / làm bài / kết quả / câu nhiều đáp án | `css/quiz.css` |
| Ôn lý thuyết: cây thư mục, mục lục, đọc/soạn | `css/notes.css` |
| Sơ đồ tư duy | `css/mindmap.css` |
| Thanh tìm kiếm, kết quả, tô sáng | `css/search.css` |
| Định dạng file đề (JSON) | `js/quiz/parser.js` |
| Cách chấm, mở phiên, nộp bài | `js/quiz/engine.js` |
| Lưu phiên / bộ đề / tùy chọn | `js/quiz/state.js` |
| Màn hình bắt đầu / làm bài / kết quả | `js/quiz/views/{start,test,result}.js` |
| Xuất/nhập tiến độ | `js/quiz/progress.js` |
| Markdown | `js/notes/markdown.js` (sơ đồ tư duy: `outline.js`, `mindmap.js`) |
| Tìm kiếm trong tài liệu | `js/notes/search.js` |
| Thư mục, kéo thả, nhập file | `js/notes/folders.js` |
| Màn Ôn lý thuyết | `js/notes/views.js` (nút bấm và soạn thảo: `actions.js`) |
| Nơi lưu dữ liệu (localStorage) | `js/core/storage.js` |

## Quy ước
- **Thứ tự nạp CSS trong `index.html` quan trọng**: rule sau ghi đè rule trước. Đừng đổi thứ tự `<link>`.
- **Trạng thái dùng chung**: phần trắc nghiệm nằm trong `quizState` (`js/quiz/state.js`), phần ôn lý thuyết nằm trong `N` và `NU` (`js/notes/state.js`).
- **Chuyển màn hình**: gọi `showStart / showTest / showResult / showNotes` từ `js/core/router.js`. Các view đăng ký với router trong `js/main.js`, nên view không cần import nhau.
- **Listener toàn cục** (phím tắt, scroll, pagehide) nằm trong `initTest`, `initSearch`, `initNotes` và được `main.js` gọi lúc khởi động.
- Sau khi push, nếu thấy bản cũ thì nhấn Ctrl+Shift+R (GitHub Pages có cache vài phút).
