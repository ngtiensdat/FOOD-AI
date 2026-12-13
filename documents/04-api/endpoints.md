# Đặc tả API – FOOD AI

180 endpoint, trích từ các controller của backend ngày 13/12/2026.

## Quy ước

- Không có tiền tố chung: đường dẫn bên dưới là đường dẫn thật.
- Xác thực bằng JWT. Cột **Quyền** ghi vai trò được phép; "Đã đăng nhập" là mọi vai trò; "Tùy chọn" là đăng nhập hay không đều gọi được.
- Yêu cầu ghi dữ liệu (POST, PUT, PATCH, DELETE) phải gửi header `X-XSRF-TOKEN` khớp cookie `XSRF-TOKEN` (trừ `/auth/refresh`).
- Phản hồi thành công có dạng `{ "success": true, "data": ..., "meta": ... }`.
- Giới hạn chung 100 yêu cầu/phút.
- Cột **Đầu vào**: trường trong body hoặc query; dấu `?` là không bắt buộc.


## Hệ thống

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/` | Trang chào | Công khai |  |
| GET | `/health` | Kiểm tra sức khỏe (PostgreSQL, Redis) | Công khai |  |
| GET | `/health/live` | Kiểm tra tiến trình còn sống | Công khai |  |
| GET | `/health/ready` | Kiểm tra sẵn sàng nhận yêu cầu | Công khai |  |

## Quản trị

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/admin/pending-users` | Danh sách tài khoản chờ duyệt | ADMIN |  |
| PATCH | `/admin/update-status/:id` | Duyệt hoặc từ chối tài khoản | ADMIN | body: status |
| GET | `/admin/all-foods` | Danh sách toàn bộ món | ADMIN | query: page; query: pageSize |
| PATCH | `/admin/update-food/:id` | Đổi trạng thái hoặc thông tin món | ADMIN | body: isActive?, isFeaturedToday?, isAdminRecommended? |
| GET | `/admin/users` | Danh sách người dùng | ADMIN | query: role |
| DELETE | `/admin/user/:id` | Xóa người dùng | ADMIN |  |
| POST | `/admin/import-merchants` | Nhập nhà hàng từ tệp | ADMIN |  |
| DELETE | `/admin/food/:id` | Xóa món | ADMIN |  |
| PATCH | `/admin/food/:id/weekly-featured` | Bật/tắt món nổi bật tuần | ADMIN | body: value |
| PATCH | `/admin/batch-update-foods` | Cập nhật nhiều món cùng lúc | ADMIN | body: updates |

## AI và Chatbot

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/ai/weather` | Thời tiết theo vị trí | Đã đăng nhập | query: lat; query: lng |
| GET | `/ai/feedback` | Phản hồi AI đã lưu | Đã đăng nhập |  |
| GET | `/ai/memory` | Bộ nhớ AI của khách hàng | CUSTOMER |  |
| DELETE | `/ai/memory/item` | Xóa một mục trong bộ nhớ AI | CUSTOMER | body: type, value? |
| DELETE | `/ai/memory` | Xóa toàn bộ bộ nhớ AI | CUSTOMER |  |
| DELETE | `/ai/feedback` | Xóa toàn bộ phản hồi | Đã đăng nhập |  |
| POST | `/ai/feedback` | Gửi thích/không thích món | Đã đăng nhập | body: conversationId?, foodId, feedbackType |
| GET | `/ai/analytics` | Thống kê phản hồi AI | ADMIN |  |
| POST | `/ai/chat` | Chat với AI (trả một lần) | Đã đăng nhập | body: message, lat?, lng?, city?, district?, temperature?, isRaining?, conversationId?, offset?, currentHour? |
| POST | `/ai/chat/stream` | Chat với AI (SSE: status, token, done) | Đã đăng nhập | body: message, lat?, lng?, city?, district?, temperature?, isRaining?, conversationId?, offset?, currentHour? |
| GET | `/ai/conversations` | Danh sách hội thoại AI | Đã đăng nhập |  |
| POST | `/ai/conversations` | Tạo hội thoại AI | Đã đăng nhập |  |
| GET | `/ai/conversations/:id` | Chi tiết hội thoại AI | Đã đăng nhập |  |
| DELETE | `/ai/conversations/:id` | Xóa hội thoại AI | Đã đăng nhập |  |
| GET | `/ai/context` | Ngữ cảnh hội thoại hiện tại | Đã đăng nhập |  |
| DELETE | `/ai/context` | Xóa ngữ cảnh hội thoại | Đã đăng nhập |  |

## Xác thực

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| POST | `/auth/register` | Đăng ký | Công khai (giới hạn tần suất) | body: email, password, name, role?, legalDocuments? |
| POST | `/auth/verify-email` | Xác thực email bằng OTP | Công khai | body: email, otp |
| POST | `/auth/resend-otp` | Gửi lại OTP | Công khai (giới hạn tần suất) | body: email |
| POST | `/auth/forgot-password` | Yêu cầu đặt lại mật khẩu | Công khai (giới hạn tần suất) | body: email |
| POST | `/auth/reset-password` | Đặt lại mật khẩu | Công khai | body: email, otp, newPassword |
| DELETE | `/auth/delete-account` | Xóa tài khoản | Đã đăng nhập | body: password? |
| POST | `/auth/login` | Đăng nhập | Công khai (giới hạn tần suất) | body: email, password |
| POST | `/auth/logout` | Đăng xuất | Tùy chọn |  |
| POST | `/auth/change-password` | Đổi mật khẩu | Đã đăng nhập | body: oldPassword, newPassword |
| POST | `/auth/complete-onboarding` | Hoàn tất khảo sát ban đầu | Đã đăng nhập | body: preferences?, branches? |
| POST | `/auth/refresh` | Làm mới phiên đăng nhập | Công khai |  |
| GET | `/auth/check-auth` | Lấy thông tin phiên hiện tại | Đã đăng nhập |  |
| GET | `/auth/socket-token` | Lấy token kết nối Socket.IO | Đã đăng nhập |  |

## Danh hiệu

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/badges` | Danh sách danh hiệu | Công khai |  |
| GET | `/badges/rules` | Luật cấp danh hiệu | Công khai |  |
| POST | `/badges` | Tạo danh hiệu | ADMIN |  |
| DELETE | `/badges/:id` | Xóa danh hiệu | ADMIN |  |

## Cấu hình điểm thưởng

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/admin/gamification-config` | Xem cấu hình điểm thưởng | ADMIN |  |
| PUT | `/admin/gamification-config` | Sửa cấu hình điểm thưởng | ADMIN | body: pointsPerLevel?, postReviewPoints?, commentPoints?, likePoints?, deductionMultiplier?, dailyCommentLimit? |

## Báo lỗi

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| POST | `/bug-reports` | Gửi báo lỗi | Đã đăng nhập |  |
| GET | `/bug-reports` | Danh sách báo lỗi | ADMIN |  |

## Nhóm danh mục

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| POST | `/merchant/category-groups` | Tạo nhóm danh mục | RESTAURANT | body: name, order? |
| GET | `/merchant/category-groups` | Danh sách nhóm danh mục | RESTAURANT |  |
| PUT | `/merchant/category-groups/:id` | Sửa nhóm danh mục | RESTAURANT | body: name?, order? |
| DELETE | `/merchant/category-groups/:id` | Xóa nhóm danh mục | RESTAURANT |  |

## Danh mục

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| POST | `/merchant/categories` | Tạo danh mục | RESTAURANT | body: name, order?, groupId, parentId?, depth? |
| GET | `/merchant/categories` | Danh sách danh mục | RESTAURANT | query: groupId |
| PUT | `/merchant/categories/:id` | Sửa danh mục | RESTAURANT | body: name?, order?, parentId?, depth? |
| DELETE | `/merchant/categories/:id` | Xóa danh mục | RESTAURANT |  |

## Danh mục công khai

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/public/restaurants/:id/categories/hierarchy` | Cây danh mục của một quán | Công khai |  |

## Tin nhắn

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/chat/conversations` | Danh sách cuộc trò chuyện | Đã đăng nhập |  |
| GET | `/chat/conversations/:id/messages` | Tin nhắn của cuộc trò chuyện | Đã đăng nhập |  |
| POST | `/chat/conversations` | Tạo trò chuyện riêng | Đã đăng nhập | body: recipientId |
| POST | `/chat/conversations/group` | Tạo nhóm chat | Đã đăng nhập | body: name, participantIds |
| POST | `/chat/conversations/:id/messages` | Gửi tin nhắn | Đã đăng nhập | body: content |
| PATCH | `/chat/conversations/:id/accept` | Chấp nhận yêu cầu nhắn tin | Đã đăng nhập |  |
| GET | `/chat/users/search` | Tìm người để nhắn tin | Đã đăng nhập | query: q |

## Món ăn

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/foods` | Danh sách món | Công khai | query: tag?, search?, limit?, lat?, lng?, radius?, city?, district?, hasImage?, curated?, diet?, spice?, cuisine?, allergies? |
| GET | `/foods/featured-today` | Món nổi bật hôm nay | Công khai |  |
| GET | `/foods/featured-weekly` | Món nổi bật tuần | Công khai |  |
| GET | `/foods/recommended` | Món đề xuất | Công khai |  |
| GET | `/foods/nearby` | Món gần đây theo GPS | Công khai | query: tag?, search?, limit?, lat?, lng?, radius?, city?, district?, hasImage?, curated?, diet?, spice?, cuisine?, allergies? |
| GET | `/foods/my-foods` | Món của cửa hàng mình | RESTAURANT, STAFF, ADMIN | query: page; query: pageSize |
| GET | `/foods/search` | Tìm món (ngữ nghĩa, dự phòng từ khóa) | Công khai | query: q |
| POST | `/foods/:id/view` | Ghi nhận lượt xem | Đã đăng nhập |  |
| POST | `/foods/:id/favorite` | Thêm/bỏ yêu thích | Đã đăng nhập |  |
| GET | `/foods/recent-views` | Món vừa xem | Đã đăng nhập | query: limit |
| POST | `/foods` | Tạo món | RESTAURANT, ADMIN | body: name, price, description?, image?, tags?, restaurantId, lat?, lng?, address?, mapUrl?, categoryId?, calories?, carbs?, protein?, fat? |
| POST | `/foods/bulk` | Tạo nhiều món | RESTAURANT, ADMIN | body: bulkDto |
| PATCH | `/foods/:id` | Sửa món | RESTAURANT, ADMIN | body: updateFoodDto |
| DELETE | `/foods/:id` | Xóa món | RESTAURANT, ADMIN |  |
| PATCH | `/foods/:id/recommend` | Bật/tắt đề xuất của quản trị | ADMIN |  |
| PATCH | `/foods/:id/status` | Duyệt món | ADMIN | body: status |

## Nhà hàng

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/restaurants` | Danh sách quán công khai | Công khai | query: search; query: city; query: district; query: tag; query: page; query: pageSize |
| GET | `/restaurants/nearby` | Quán gần đây | Tùy chọn | query: lat?, lng?, radius? |
| GET | `/restaurants/:id/public` | Trang công khai của quán | Tùy chọn |  |
| GET | `/restaurants/:id/foods` | Món của quán | Tùy chọn | query: categoryId; query: page; query: pageSize |
| GET | `/restaurants/:id/followers` | Người theo dõi quán | Tùy chọn |  |
| GET | `/restaurants/:id/following` | Tài khoản quán đang theo dõi | Tùy chọn |  |
| POST | `/restaurants/:id/follow` | Theo dõi/bỏ theo dõi quán | Đã đăng nhập |  |
| GET | `/restaurants/user/job-invitations` | Lời mời làm việc của tôi | Đã đăng nhập |  |
| POST | `/restaurants/user/job-invitations/:id/respond` | Trả lời lời mời làm việc | Đã đăng nhập | body: accept |
| POST | `/restaurants/user/resign` | Nghỉ việc | Đã đăng nhập |  |
| GET | `/restaurants/my-restaurant` | Quán của tôi | RESTAURANT |  |
| GET | `/restaurants/my-branches` | Các chi nhánh của tôi | RESTAURANT |  |
| PATCH | `/restaurants/my-restaurant/status` | Đổi trạng thái quán | RESTAURANT | body: isActive |
| PATCH | `/restaurants/my-restaurant/profile` | Sửa hồ sơ quán | RESTAURANT | body: name?, address?, city?, district?, description?, mapUrl?, logo?, coverImage?, bio?, contactEmail?, contactPhone?, openingHours?, syncWithPersonalAvatar?, syncWithPersonalCover? |
| GET | `/restaurants/my-analytics` | Thống kê quán | RESTAURANT | query: startDate; query: endDate |
| GET | `/restaurants/my-restaurant/staffs` | Danh sách nhân viên | RESTAURANT |  |
| POST | `/restaurants/my-restaurant/staffs/invite` | Mời nhân viên | RESTAURANT | body: email, restaurantId |
| PATCH | `/restaurants/my-restaurant/staffs/:id` | Sửa nhân viên | RESTAURANT | body: name?, restaurantId?, status? |
| DELETE | `/restaurants/my-restaurant/staffs/:id` | Xóa nhân viên | RESTAURANT |  |
| GET | `/restaurants/my-restaurant/staff-invitations` | Lời mời đã gửi | RESTAURANT |  |
| DELETE | `/restaurants/my-restaurant/staff-invitations/:id` | Thu hồi lời mời | RESTAURANT |  |
| GET | `/restaurants/my-restaurant/staff-histories` | Lịch sử nhân sự | RESTAURANT |  |
| GET | `/restaurants/my-restaurant/staff-reviews` | Đánh giá nhân viên | RESTAURANT |  |
| POST | `/restaurants/my-restaurant/staffs/:id/reviews` | Đánh giá một nhân viên | RESTAURANT | body: rating, feedback? |

## Kho

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/inventory/ingredients` | Danh sách nguyên liệu | RESTAURANT, STAFF | query: restaurantId |
| POST | `/inventory/ingredients` | Thêm nguyên liệu | RESTAURANT, STAFF | body: name, sku?, quantity?, unit, minStock?; query: restaurantId |
| POST | `/inventory/ingredients/bulk` | Thêm nhiều nguyên liệu | RESTAURANT, STAFF | body: restaurantId, ingredients; query: restaurantId |
| PATCH | `/inventory/ingredients/:id` | Sửa nguyên liệu | RESTAURANT, STAFF | body: name?, sku?, quantity?, unit?, minStock?; query: restaurantId |
| DELETE | `/inventory/ingredients/:id` | Xóa nguyên liệu | RESTAURANT, STAFF | query: restaurantId |
| POST | `/inventory/ingredients/import` | Nhập kho | RESTAURANT, STAFF | body: ingredientId, quantity, note?; query: restaurantId |
| GET | `/inventory/recipes` | Danh sách công thức | RESTAURANT, STAFF | query: restaurantId |
| POST | `/inventory/recipes` | Lưu công thức định lượng | RESTAURANT, STAFF | body: foodId, items; query: restaurantId |
| GET | `/inventory/logs` | Nhật ký kho | RESTAURANT, STAFF | query: restaurantId |

## Ảnh

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| POST | `/media/avatar` | Tải ảnh đại diện | Đã đăng nhập |  |
| POST | `/media/cover` | Tải ảnh bìa | Đã đăng nhập |  |
| POST | `/media/post-image` | Tải ảnh bài viết | Đã đăng nhập |  |
| POST | `/media/post-images` | Tải nhiều ảnh bài viết | Đã đăng nhập |  |
| POST | `/media/food-image` | Tải ảnh món | Đã đăng nhập |  |
| DELETE | `/media` | Xóa ảnh | Đã đăng nhập | body: publicId |

## Thông báo

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/notifications` | Danh sách thông báo | Đã đăng nhập | query: page; query: pageSize |
| PATCH | `/notifications/read-all` | Đánh dấu đọc tất cả | Đã đăng nhập |  |
| PATCH | `/notifications/:id/read` | Đánh dấu đã đọc | Đã đăng nhập |  |
| DELETE | `/notifications/clear` | Xóa thông báo | Đã đăng nhập |  |

## Ưu đãi

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/offers` | Danh sách ưu đãi | Công khai | query: promoType; query: restaurantId; query: status |
| PATCH | `/offers/:id/approve` | Duyệt ưu đãi | ADMIN |  |
| PATCH | `/offers/:id/reject` | Từ chối ưu đãi | ADMIN |  |
| POST | `/offers` | Tạo ưu đãi | RESTAURANT, ADMIN | body: title, description, promoType, discountValue, restaurantName?, restaurantId?, image, validUntil, promoCode?, terms?, quantity?, status? |
| PATCH | `/offers/:id` | Sửa ưu đãi | RESTAURANT, ADMIN | body: dto |
| DELETE | `/offers/:id` | Xóa ưu đãi | Đã đăng nhập |  |

## Đơn hàng

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| POST | `/orders` | Tạo đơn | RESTAURANT, STAFF, ADMIN | body: restaurantId, tableId?, posTerminalId?, voucherCode?, subtotal, discount, total, paymentMethod?, items |
| GET | `/orders/restaurant/:restaurantId` | Đơn của quán | RESTAURANT, STAFF, ADMIN |  |
| POST | `/orders/payment-link` | Tạo liên kết thanh toán PayOS | RESTAURANT, STAFF, ADMIN | body: amount; body: description |
| GET | `/orders/payment-link/:orderCode` | Tra cứu thanh toán | RESTAURANT, STAFF, ADMIN |  |

## Máy POS

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| POST | `/pos-terminals` | Tạo máy POS | RESTAURANT, ADMIN | body: name, code, password, restaurantId |
| PATCH | `/pos-terminals/:id` | Sửa máy POS | RESTAURANT, ADMIN | body: name?, password?, isActive? |
| DELETE | `/pos-terminals/:id` | Xóa máy POS | RESTAURANT, ADMIN |  |
| GET | `/pos-terminals/restaurant/:restaurantId` | Máy POS của quán | RESTAURANT, STAFF, ADMIN |  |
| GET | `/pos-terminals/logs/:restaurantId` | Nhật ký máy POS | RESTAURANT, STAFF, ADMIN |  |
| POST | `/pos-terminals/login` | Đăng nhập máy POS | RESTAURANT, STAFF, ADMIN | body: code, password |
| POST | `/pos-terminals/logout/:id` | Đăng xuất máy POS | RESTAURANT, STAFF, ADMIN |  |

## Báo cáo vi phạm

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| POST | `/reports` | Gửi báo cáo vi phạm | Đã đăng nhập | body: targetType, targetId, content |
| GET | `/reports` | Báo cáo chờ xử lý | ADMIN |  |
| POST | `/reports/:id/resolve` | Xử lý báo cáo | ADMIN |  |
| POST | `/reports/:id/dismiss` | Bỏ qua báo cáo | ADMIN |  |

## Bài viết

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/posts` | Bảng tin | Tùy chọn | query: authorId; query: foodId; query: page; query: limit; query: _t |
| POST | `/posts` | Đăng bài | Đã đăng nhập | body: title?, content?, image?, images?, rating?, postType?, restaurantId?, foodId?, isShared?, sharedFromId? |
| POST | `/posts/:id/like` | Thích/bỏ thích | Đã đăng nhập |  |
| POST | `/posts/:id/comment` | Bình luận | Đã đăng nhập | body: content, parentId? |
| DELETE | `/posts/comments/:id` | Xóa bình luận | Đã đăng nhập |  |
| DELETE | `/posts/:id` | Xóa bài | Đã đăng nhập |  |
| POST | `/posts/:id/save` | Lưu/bỏ lưu bài | Đã đăng nhập |  |
| GET | `/posts/saved` | Bài đã lưu | Đã đăng nhập |  |
| PATCH | `/posts/:id` | Sửa bài | Đã đăng nhập | body: dto |

## Bàn

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/tables` | Sơ đồ bàn | RESTAURANT, STAFF, ADMIN | query: restaurantId |
| POST | `/tables` | Tạo bàn | RESTAURANT, ADMIN | body: name, restaurantId, capacity?, zone?, note? |
| POST | `/tables/bulk` | Tạo nhiều bàn | RESTAURANT, ADMIN | body: prefix, fromNumber, toNumber, capacity, restaurantId, zone? |
| POST | `/tables/transfer` | Chuyển bàn | RESTAURANT, STAFF, ADMIN | body: fromTableId, toTableId |
| PATCH | `/tables/:id` | Sửa bàn | RESTAURANT, STAFF, ADMIN | body: name?, status?, capacity?, zone?, currentGuests?, note? |
| DELETE | `/tables/:id` | Xóa bàn | RESTAURANT, ADMIN |  |

## Người dùng

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/user/profile/:id` | Hồ sơ người dùng | Công khai | query: requesterId |
| POST | `/user/update-profile` | Sửa hồ sơ | Đã đăng nhập | body: name?, fullName?, phone?, avatar?, coverImage?, bio?, address?, workAt?, preferences?, syncWithRestaurantLogo?, syncWithRestaurantCover? |
| POST | `/user/toggle-follow-user` | Theo dõi/bỏ theo dõi người dùng | Đã đăng nhập | body: followingId |
| GET | `/user/followers/:id` | Người theo dõi | Tùy chọn |  |
| GET | `/user/following/:id` | Đang theo dõi | Tùy chọn |  |
| GET | `/user/leaderboard` | Bảng xếp hạng | Công khai |  |

## Voucher

| Method | Đường dẫn | Chức năng | Quyền | Đầu vào |
|---|---|---|---|---|
| GET | `/vouchers` | Danh sách voucher | Công khai | query: restaurantId |
| GET | `/vouchers/my-vouchers` | Voucher của tôi | Đã đăng nhập |  |
| POST | `/vouchers/:id/redeem` | Đổi voucher | Đã đăng nhập |  |
| POST | `/vouchers` | Tạo voucher | RESTAURANT, ADMIN | body: title, description, pointsCost, discountValue, minSpend, expiryDays, expiryDate?, quantity?, image?, promoType, restaurantId?, applicableRestaurantIds? |
| PATCH | `/vouchers/:id` | Sửa voucher | RESTAURANT, ADMIN | body: dto |
| DELETE | `/vouchers/:id` | Xóa voucher | RESTAURANT, ADMIN |  |
| POST | `/vouchers/point-codes` | Tạo mã tích điểm | RESTAURANT | body: points |
| GET | `/vouchers/point-codes/logs` | Nhật ký mã tích điểm | RESTAURANT |  |
| POST | `/vouchers/point-codes/claim` | Nhập mã nhận điểm | Đã đăng nhập | body: code |
| DELETE | `/vouchers/my-vouchers/:id` | Xóa voucher trong ví | Đã đăng nhập |  |
| GET | `/vouchers/merchant/verify` | Quán kiểm tra mã voucher | RESTAURANT | query: code |
| POST | `/vouchers/merchant/apply` | Quán áp dụng voucher | RESTAURANT | body: code |
