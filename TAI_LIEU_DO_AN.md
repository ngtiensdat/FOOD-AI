# Tài liệu đồ án FOOD AI

**Đề tài:** Xây dựng mạng xã hội ẩm thực tích hợp hệ thống gợi ý bằng trí tuệ nhân tạo
**Sinh viên:** Nguyễn Tiến Đạt – 22014059 – K16-CNTT_1

## Bấm để đọc

| Tài liệu | Nội dung |
|---|---|
| [Đặc tả yêu cầu phần mềm (SRS)](documents/01-requirements/srs.md) | Tác nhân, chức năng, quy tắc AI, yêu cầu phi chức năng |
| [Sơ đồ thực thể liên kết (ERD)](documents/03-database/erd.md) | 39 bảng PostgreSQL và 7 bảng SQLite |
| [Đặc tả API](documents/04-api/endpoints.md) | 181 endpoint, quyền truy cập và đầu vào |

## Đối chiếu với phiếu giao đề tài

| Yêu cầu | Tình trạng |
|---|---|
| Mạng xã hội ẩm thực cho người dùng, nhà hàng, quản trị viên; tìm món, voucher, đăng bài, quảng bá, quản lý nhà hàng | Có chức năng |
| Giao diện Web Client, Merchant Hub (Next.js, TypeScript), dùng được trên máy tính và di động | Có giao diện; chưa kiểm thử lại trên di động trong đợt rà soát này |
| API Backend có phân quyền vai trò và bảo mật | Có |
| CSDL hỗ trợ truy vấn vector | Có; chỉ mục HNSW cần được tạo trên database triển khai |
| Gợi ý theo vector và học ngầm từ hành vi | **Một phần:** thích, bình luận, yêu thích được ghi thành phản hồi và dùng khi xếp hạng; vector sở thích bị dựng lại thiếu dữ liệu hành vi sau các thao tác này |
| Gợi ý theo GPS, ngân sách, thời tiết | Có |
| Chatbot tư vấn bằng ngôn ngữ tự nhiên | Có |
| Độ chính xác phân tích ý định trên 85% | **Chưa có minh chứng trong mã nguồn** (chưa có bộ câu chuẩn và script đánh giá) |
| Phản hồi dưới 3 giây | **Chưa đạt theo số liệu hiện có:** báo cáo ghi trung bình 5,2 giây toàn trình khi không trúng cache; thời gian đến token đầu cần đo lại |
| Quyển báo cáo | Lưu ngoài mã nguồn |
| SRS, ERD, đặc tả API | Có (bảng trên) |
