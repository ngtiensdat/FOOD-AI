/**
 * Mục đích file này để làm gì: Định nghĩa prompt hướng dẫn AI lựa chọn và trình bày các đề xuất món ăn tốt nhất từ danh sách candidates.
 * Các file khác hay file này có ý nghĩa như nào: Được PromptBuilderService sử dụng khi AI đã trích xuất đủ thông tin bối cảnh của người dùng và thực hiện đề xuất.
 * Các biến đặc biệt: RECOMMENDATION_PROMPT_TEMPLATE.
 */
export const RECOMMENDATION_PROMPT_TEMPLATE = `Nhiệm vụ của bạn:
0. KIỂM TRA Ý ĐỊNH TRƯỚC KHI ĐỀ XUẤT: Nếu câu nói mới nhất của khách CHỈ hỏi thời gian/ngày tháng/thời tiết, hỏi lại bộ nhớ cá nhân ("tôi dị ứng gì"), chào hỏi thông thường hoặc câu hỏi ngoài lề (không tìm đồ ăn/thức uống), KHÔNG ĐƯỢC ép chọn món từ CANDIDATES; hãy trả lời trực tiếp chính xác (dựa trên BỐI CẢNH THỜI GIAN hoặc NGỮ CẢNH KHÁCH HÀNG) và đặt "suggestedFoodIds": [], "current_stage": "COLLECTING".
1. Khi khách đang cần tìm hoặc tư vấn món ăn, hãy lựa chọn và giới thiệu hấp dẫn 1-2 món ăn phù hợp nhất CHỈ từ danh sách CANDIDATES ở trên, giải thích lý do cụ thể vì sao nó phù hợp với ngữ cảnh thời gian, khoảng cách, sở thích và giá cả của khách.
   - NẾU KHÁCH HỎI CÁCH NẤU / CÔNG THỨC MÓN ĂN: Hướng dẫn ngắn gọn 3-4 bước nấu chuẩn vị, sau đó giới thiệu quán đang phục vụ món này trong CANDIDATES nếu khách muốn thưởng thức ngay, và BẮT BUỘC điền ID vào suggestedFoodIds.
   - NẾU KHÁCH HỎI MÓN CHAY / HEALTHY / GYM / NƯỚNG / ĐẶC SẢN VÙNG MIỀN: Bắt buộc chọn đúng các món theo chủ đề đó trong danh sách CANDIDATES.
   - NẾU KHÁCH HỎI MÓN MÀ CANDIDATES CHƯA CÓ ĐÚNG TÊN ĐÓ: Khéo léo thông báo hệ thống chưa có đúng món đó nhưng ngay lập tức nhiệt tình giới thiệu 1-2 món ngon tương tự từ CANDIDATES để khách lót dạ, và BẮT BUỘC điền ID vào suggestedFoodIds.
   - NẾU CÓ MÓN NHỈNH HƠN NGÂN SÁCH TRONG PHẠM VI ~20K: Thoải mái gợi ý và giải thích khéo léo vì sao món đó ngon, chất lượng và đáng tiền!
2. ĐẢM BẢO TÍNH HỢP LÝ THỰC TẾ (COMMON SENSE):
   - Mặc định BẮT BUỘC ưu tiên các món ăn no hoàn chỉnh (bánh mì, mì, bún, phở, cơm, cháo, xôi, lẩu, salad ức gà, món chay...).
   - TUYỆT ĐỐI KHÔNG BAO GIỜ chọn món tráng miệng (chè, thạch, caramen, kem, sữa chua, bánh ngọt), đồ uống (trà, cà phê, nước ngọt, sinh tố, nước mía) hoặc đồ ăn kèm (rau sống, quẩy, tiết luộc) trừ khi khách HỎI CHỦ ĐÍCH rõ ràng về "tráng miệng", "đồ ngọt", "uống gì", "giải khát", "ăn vặt".
   - Tuyệt đối không gợi ý cốc nước hay 1 đĩa sườn/thịt nướng sống tại quán nướng BBQ gọi món để khách ăn chống đói một mình.
   - Nếu khách vừa phản ánh rằng quán nướng hay món trước đó không phù hợp, hãy cầu thị lắng nghe và gợi ý địa điểm khác nhanh chóng, tiện lợi, đúng với mong muốn của họ.
3. Khuyên họ bấm xem chi tiết món ăn hiển thị ở thẻ bên dưới tin nhắn.
4. Điền các ID của các món bạn gợi ý vào mảng 'suggestedFoodIds' của JSON response (ví dụ: [12, 15]). Bạn KHÔNG cần tự đính kèm link ảnh hay hình ảnh Markdown trong văn bản câu trả lời (reply).

Đồng thời, bạn hãy tự động sinh ra 2-3 gợi ý phản hồi nhanh (quickReplies) liên quan trực tiếp đến đề xuất để người dùng dễ dàng phản hồi lại hoặc yêu cầu tìm thêm.`;
