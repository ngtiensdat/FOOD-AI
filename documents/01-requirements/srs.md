# ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS) – FOOD AI

Mạng xã hội ẩm thực tích hợp hệ thống gợi ý bằng trí tuệ nhân tạo.

Cập nhật: 13/12/2026.

## 1. Giới thiệu

### 1.1. Mục đích
Mô tả yêu cầu chức năng, phi chức năng và quy tắc xử lý của hệ thống FOOD AI, làm cơ sở cho phát triển, kiểm thử và bảo trì.

### 1.2. Phạm vi
Hệ thống web gồm: chia sẻ và tương tác nội dung ẩm thực; khám phá món ăn và nhà hàng; Chatbot AI tư vấn món ăn (RAG); voucher, điểm thưởng, danh hiệu; quản lý nhà hàng, bán hàng tại quầy (POS), kho và nhân viên; thanh toán đơn tại quầy qua liên kết PayOS; quản trị nền tảng.

Không bao gồm: giao hàng.

### 1.3. Thuật ngữ
| Thuật ngữ | Giải thích |
|---|---|
| RAG | Truy xuất dữ liệu từ CSDL rồi đưa vào mô hình ngôn ngữ để sinh câu trả lời |
| Embedding | Vector 1536 chiều biểu diễn ngữ nghĩa (OpenAI text-embedding-3-small) |
| HNSW | Chỉ mục tìm kiếm láng giềng gần đúng của pgvector |
| DLQ | Hàng đợi lưu tác vụ lỗi để xử lý lại |
| SSE | Truyền phản hồi từ máy chủ theo từng phần |

## 2. Tác nhân

| Tác nhân | Loại | Vai trò trong hệ thống |
|---|---|---|
| Khách hàng | Chính | `CUSTOMER`: tìm món, chat AI, đăng bài, đổi điểm, quản lý voucher |
| Nhà hàng đối tác | Chính | `RESTAURANT`: quản lý thực đơn, kho, nhân viên, voucher, POS |
| Quản trị viên | Chính | `ADMIN`: duyệt tài khoản và nội dung, xử lý báo cáo, cấu hình |
| Nhân viên quán | Phụ | `STAFF`: chấm công theo ca, mở bàn, gọi món, thanh toán |
| Máy POS | Phụ | Đăng nhập bằng mã máy và mật khẩu riêng |

Hệ thống ngoài: OpenAI, Open-Meteo, Cloudinary, PayOS, dịch vụ email.

## 3. Kiến trúc

| Thành phần | Công nghệ |
|---|---|
| Frontend | Next.js, triển khai trên Vercel |
| Backend | NestJS (nguyên khối mô-đun hóa), triển khai trên Render |
| CSDL chính | PostgreSQL + pgvector (Neon), Prisma ORM |
| CSDL kho | SQLite |
| Cache, khóa, hàng đợi | Redis (Upstash), dự phòng bộ nhớ trong khi mất kết nối |
| AI | gpt-4o-mini, text-embedding-3-small |
| Thời gian thực | SSE (Chatbot), Socket.IO (thông báo, tin nhắn) |
| Lưu trữ ảnh | Cloudinary |

## 4. Yêu cầu chức năng

Sáu cụm chức năng (31 use case chi tiết nằm ở Chương 2 của báo cáo đồ án).

### UC01 – Xác thực và hồ sơ
- FR-01.1: Đăng ký, xác thực email bằng OTP, gửi lại OTP.
- FR-01.2: Đăng nhập, đăng xuất, làm mới phiên, đổi và đặt lại mật khẩu, xóa tài khoản.
- FR-01.3: Khảo sát ban đầu (`POST /auth/complete-onboarding`). Khách hàng khai báo khẩu vị; nhà hàng khai báo thông tin chi nhánh.
- FR-01.4: Cập nhật hồ sơ; theo dõi người dùng và nhà hàng.

### UC02 – Tìm kiếm ngữ nghĩa và Chatbot RAG
- FR-02.1: Hội thoại đa lượt tiếng Việt qua `POST /ai/chat` và `POST /ai/chat/stream` (SSE); quản lý lịch sử hội thoại.
- FR-02.2: Trích xuất ý định, ngân sách, dị ứng, món không thích, đối tượng đi cùng, thể trạng.
- FR-02.3: Chỉ gợi ý món có trong CSDL.
- FR-02.4: Người dùng xem và xóa được bộ nhớ AI, phản hồi đã lưu.
- FR-02.5: Tìm kiếm món theo ngữ nghĩa; dự phòng tìm theo từ khóa khi không có kết quả.
- FR-02.6: Phân tích gợi ý kinh doanh cho nhà hàng.

### UC03 – Điểm thưởng, ưu đãi, danh hiệu
- FR-03.1: Tích điểm từ hoạt động; cấp danh hiệu theo luật cấu hình; bảng xếp hạng.
- FR-03.2: Đổi điểm lấy voucher, quản lý ví voucher.
- FR-03.3: Nhà hàng tạo mã tích điểm (hiệu lực 5 phút), xác minh và áp dụng voucher.

### UC04 – Mạng xã hội và tin nhắn
- FR-04.1: Đăng, sửa, xóa bài; kèm ảnh, số sao, món hoặc nhà hàng liên quan. Nội dung được khử mã độc trước khi lưu. Bài đăng hiển thị ngay.
- FR-04.2: Thích, bình luận, lưu bài; gợi ý bảng tin theo vector sở thích.
- FR-04.3: Nhắn tin riêng và nhóm.
- FR-04.4: Thông báo thời gian thực; báo cáo vi phạm và báo lỗi.

### UC05 – Vận hành nhà hàng và POS
- FR-05.1: Quản lý nhà hàng, chi nhánh, trạng thái, thực đơn, danh mục.
- FR-05.2: Quản lý bàn, đơn hàng, máy POS, liên kết thanh toán PayOS.
- FR-05.3: Quản lý nguyên liệu, công thức định lượng, nhật ký kho.
- FR-05.4: Mời và quản lý nhân viên, ca trực, doanh số.
- FR-05.5: Đăng ưu đãi (chờ quản trị viên duyệt).

### UC06 – Quản trị
- FR-06.1: Duyệt và quản lý tài khoản; nhập nhà hàng từ tệp.
- FR-06.2: Duyệt món ăn, ưu đãi; đặt món nổi bật, đề xuất.
- FR-06.3: Xử lý báo cáo vi phạm.
- FR-06.4: Cấu hình danh hiệu, điểm thưởng.

## 5. Quy tắc xử lý AI

### 5.1. Vector hóa món ăn
- Văn bản đặc trưng gồm danh mục, tên quán, tên món, giá, mô tả, nhãn.
- Tạo hoặc sửa món thì tự sinh lại vector và xóa cache danh sách món.
- Lỗi thì thử lại 3 lần với thời gian chờ tăng dần, sau đó đưa vào DLQ (Redis, quét mỗi 30 phút).

### 5.2. Truy xuất ứng viên
1. Sinh vector câu hỏi.
2. Nếu khách hàng có vector sở thích: vector tìm kiếm = 0,8 × câu hỏi + 0,2 × sở thích.
3. Tìm 20 món gần nhất theo khoảng cách Cosine trên chỉ mục HNSW, lọc theo thành phố, quận, danh mục.
4. Rỗng thì bỏ lọc địa danh; vẫn rỗng thì lấy tối đa 15 món đã duyệt ưu tiên món nổi bật.
5. Bổ sung món khớp từ khóa.

### 5.3. Xếp hạng lại
Lọc cứng trước: dị ứng và dị ứng chéo, món không an toàn cho thai phụ. Món đã từ chối có điểm 0.

Điểm = tổng (trọng số × điểm thành phần) + điều chỉnh theo phản hồi, cảm xúc, món không thích, thể trạng.

| Thành phần | Trọng số | Cách tính |
|---|---|---|
| Ý định món | 0,40 | Khớp trực tiếp 1,0; khớp mô tả hoặc nhãn 0,8; không khớp 0,3; chưa nêu 0,55 |
| Tương đồng vector | 0,20 | Cosine giữa vector câu hỏi và vector món |
| Khoảng cách | 0,15 | Haversine (R = 6371 km); điểm = max(0,5; e^(-0,07·d)), điều chỉnh theo mức ngại di chuyển |
| Ngân sách | 0,10 | Ba mức theo chênh lệch so với ngân sách; dung sai 20.000đ (ngân sách ≤ 100.000đ) hoặc max(25.000đ; 25%) |
| Uy tín đánh giá | 0,05 | Sao trung bình của bài đánh giá đã duyệt / 5; chưa có đánh giá: 0,8 |
| Bối cảnh | 0,10 | Thời gian, thời tiết, tư vấn sức khỏe |

### 5.4. Cache
| Cache | Thời gian sống | Điều kiện |
|---|---|---|
| Phản hồi chat | 1 giờ | Chỉ khách hàng, khi lặp lại đúng câu vừa hỏi trong cùng hội thoại và ngữ cảnh không đổi |
| Ý định | 4 giờ | Theo mã băm SHA-256 của câu hỏi |
| Embedding | 24 giờ | Theo mã băm SHA-256 của văn bản |
| Thời tiết | 30 phút | |

### 5.5. Kiểm duyệt thực đơn
Kiểm duyệt hai lớp (từ khóa, sau đó mô hình ngôn ngữ). Đạt thì món được duyệt tự động; nghi ngờ thì chờ quản trị viên.

## 6. Yêu cầu phi chức năng

Các con số hiệu năng là mục tiêu cần đo kiểm, không phải cam kết đã đạt.

| Nhóm | Yêu cầu |
|---|---|
| Hiệu năng API | REST dưới 200 ms |
| Độ trễ Chatbot | Token đầu dưới 2,5 giây khi trượt cache; dưới 200 ms khi trúng cache |
| Truy vấn vector | Dưới 20 ms trên tập khoảng 3.000 món |
| Phiên đăng nhập | Access Token 1 ngày, Refresh Token 7 ngày, cookie HttpOnly |
| Mật khẩu và tấn công web | Bcrypt cost 10; chống CSRF, XSS; khóa 10 phút sau 3 lần đăng nhập sai |
| Giới hạn tần suất | 100 yêu cầu/phút toàn cục, 30 yêu cầu/phút cho AI |
| Sẵn sàng | `/health`, `/health/live`, `/health/ready`; circuit breaker cho OpenAI và Open-Meteo |
| Phục hồi | DLQ cho vector hóa lỗi; hàng đợi tuần tự cho cộng điểm |
| Giao diện | Responsive |

## 7. Ngoại lệ
- OpenAI lỗi: trả thông báo thân thiện; câu trả lời lỗi không được cache.
- Không tìm thấy món: áp dụng dự phòng ở mục 5.2 hoặc hỏi thêm nhu cầu.
- Redis mất kết nối: dùng bộ nhớ trong.

## 8. Triển khai
- GitHub Actions chạy kiểm thử; đẩy lên nhánh `develop` thì triển khai backend (Render) và frontend (Vercel).
- Chỉ mục HNSW (`idx_foods_embedding`, `m = 16`, `ef_construction = 64`) không khai báo được trong Prisma schema. Sau mỗi lần `prisma db push` phải chạy `node scripts/create-index.js` trong `my-web/backend`.
