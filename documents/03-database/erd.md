# Sơ đồ thực thể liên kết (ERD) – FOOD AI

Sinh từ `prisma/schema.prisma` và `prisma/inventory.prisma` ngày 13/12/2026.

## 1. PostgreSQL (39 bảng)

Các cột `embedding` là vector của pgvector (`foods.embedding` có 1536 chiều và chỉ mục HNSW).

```mermaid
erDiagram
  restaurants |o--o{ users : "restaurant_id"
  users ||--o| user_profiles : "user_id"
  users ||--o{ restaurants : "owner_id"
  restaurants ||--o| restaurant_profiles : "restaurant_id"
  categories |o--o{ foods : "category_id"
  restaurants |o--o{ foods : "restaurant_id"
  restaurants ||--o{ category_groups : "restaurant_id"
  category_groups ||--o{ categories : "group_id"
  categories |o--o{ categories : "parent_id"
  users |o--o{ posts : "approver_id"
  users ||--o{ posts : "author_id"
  foods |o--o{ posts : "food_id"
  restaurants |o--o{ posts : "restaurant_id"
  posts |o--o{ posts : "shared_from_id"
  posts ||--o{ likes : "post_id"
  users ||--o{ likes : "user_id"
  comments |o--o{ comments : "parent_id"
  posts ||--o{ comments : "post_id"
  users ||--o{ comments : "user_id"
  restaurants ||--o{ follows : "restaurant_id"
  users ||--o{ follows : "user_id"
  users ||--o{ user_follows : "follower_id"
  users ||--o{ user_follows : "following_id"
  foods ||--o{ favorites : "food_id"
  users ||--o{ favorites : "user_id"
  foods |o--o{ histories : "food_id"
  restaurants |o--o{ histories : "restaurant_id"
  users ||--o{ histories : "user_id"
  users ||--o{ conversations : "user_id"
  conversations ||--o{ messages : "conversation_id"
  users ||--o{ reports : "user_id"
  conversations ||--o{ ai_feedbacks : "conversation_id"
  foods ||--o{ ai_feedbacks : "food_id"
  users ||--o{ ai_feedbacks : "user_id"
  users ||--o{ user_vouchers : "user_id"
  vouchers ||--o{ user_vouchers : "voucher_id"
  restaurants ||--o{ point_codes : "restaurant_id"
  users |o--o{ point_codes : "used_by_id"
  restaurants ||--o{ orders : "restaurant_id"
  dining_tables |o--o{ orders : "table_id"
  pos_terminals |o--o{ orders : "pos_terminal_id"
  users |o--o{ orders : "staff_id"
  user_vouchers |o--o{ orders : "voucher_code"
  orders ||--o{ order_items : "order_id"
  foods ||--o{ order_items : "food_id"
  users ||--o{ notifications : "user_id"
  posts ||--o{ saved_posts : "post_id"
  users ||--o{ saved_posts : "user_id"
  users ||--o{ bug_reports : "user_id"
  restaurants ||--o{ dining_tables : "restaurant_id"
  direct_conversations ||--o{ direct_messages : "conversation_id"
  users ||--o{ direct_messages : "sender_id"
  direct_conversations ||--o{ direct_participants : "conversation_id"
  users ||--o{ direct_participants : "user_id"
  users |o--o{ staff_histories : "performed_by_id"
  restaurants ||--o{ staff_histories : "restaurant_id"
  users ||--o{ staff_histories : "user_id"
  restaurants ||--o{ staff_invitations : "restaurant_id"
  restaurants ||--o{ staff_reviews : "restaurant_id"
  users ||--o{ staff_reviews : "reviewer_id"
  users ||--o{ staff_reviews : "user_id"
  restaurants ||--o{ pos_terminals : "restaurant_id"
  pos_terminals ||--o{ pos_terminal_logs : "terminal_id"
  users ||--o{ pos_terminal_logs : "user_id"
  users {
    Int id PK
    String email UK
    String password
    String name
    UserRole role
    UserStatus status
    Boolean is_email_verified
    String verification_token
    String verification_otp_hash
    DateTime verification_otp_expires_at
    DateTime last_otp_requested_at
    String reset_token
    String reset_otp_hash
    DateTime reset_otp_expires_at
    String refresh_token
    String legal_documents
    Int points
    Int xp
    Int level
    Int highest_level
    String badge_title
    DateTime created_at
    DateTime updated_at
    DateTime deleted_at
    Int restaurant_id FK
  }
  user_profiles {
    Int user_id PK,FK
    String full_name
    String phone
    String avatar
    String cover_image
    String bio
    String address
    String work_at
    Boolean has_completed_onboarding
    Json preferences
    vector embedding
    DateTime created_at
    DateTime updated_at
  }
  restaurants {
    Int id PK
    String name
    String address
    String city
    String district
    Float latitude
    Float longitude
    String description
    String map_url
    Int owner_id FK
    DateTime created_at
    DateTime updated_at
    DateTime deleted_at
    Boolean is_active
    Float rating_avg
    Int rating_count
    String_array cuisines
  }
  restaurant_profiles {
    Int restaurant_id PK,FK
    String logo
    String cover_image
    String bio
    String opening_hours
    String contact_email
    String contact_phone
    DateTime created_at
    DateTime updated_at
  }
  foods {
    Int id PK
    String name
    Float price
    String description
    String image
    String_array tags
    FoodStatus status
    Boolean is_active
    Boolean is_admin_recommended
    Boolean is_featured_today
    Boolean is_featured_weekly
    Int total_order
    Int total_like
    Float lat
    Float lng
    String address
    String city
    String district
    String map_url
    Float calories
    Float carbs
    Float protein
    Float fat
    Int restaurant_id FK
    vector embedding
    DateTime created_at
    DateTime updated_at
    DateTime deleted_at
    Int category_id FK
  }
  category_groups {
    Int id PK
    String name
    Int order
    Int restaurant_id FK
  }
  categories {
    Int id PK
    String name
    Int order
    Int group_id FK
    Int parent_id FK
    Int depth
  }
  posts {
    Int id PK
    Int author_id FK
    Int restaurant_id FK
    Int food_id FK
    Int approver_id FK
    String title
    String content
    String image
    String_array images
    Int rating
    PostType postType
    PostStatus status
    Boolean is_shared
    Int shared_from_id FK
    DateTime created_at
    DateTime updated_at
    DateTime deleted_at
    vector embedding
  }
  likes {
    Int id PK
    Int user_id FK
    Int post_id FK
    DateTime created_at
  }
  comments {
    Int id PK
    String content
    Int user_id FK
    Int post_id FK
    Int parent_id FK
    DateTime created_at
    DateTime deleted_at
  }
  follows {
    Int id PK
    Int user_id FK
    Int restaurant_id FK
    DateTime created_at
  }
  user_follows {
    Int id PK
    Int follower_id FK
    Int following_id FK
    DateTime created_at
  }
  favorites {
    Int id PK
    Int user_id FK
    Int food_id FK
    DateTime created_at
  }
  histories {
    Int id PK
    Int user_id FK
    Int restaurant_id FK
    Int food_id FK
    DateTime visited_at
  }
  conversations {
    Int id PK
    Int user_id FK
    DateTime created_at
    Json metadata
  }
  messages {
    Int id PK
    Int conversation_id FK
    MessageRole role
    String content
    DateTime created_at
  }
  reports {
    Int id PK
    Int user_id FK
    String target_type
    Int target_id
    String content
    ReportStatus status
    DateTime created_at
    DateTime updated_at
  }
  embeddings_log {
    Int id PK
    String entity_type
    Int entity_id
    vector embedding
    DateTime created_at
  }
  ai_feedbacks {
    Int id PK
    Int user_id FK
    Int conversation_id FK
    Int food_id FK
    String query
    String ai_reply
    FeedbackType feedback_type
    DateTime created_at
  }
  vouchers {
    String id PK
    String code UK
    String title
    String description
    Int points_cost
    String discount_value
    String min_spend
    Int expiry_days
    DateTime expiry_date
    Int quantity
    Int used_count
    String image
    String promo_type
    Int restaurant_id
    String restaurant_name
    Int_array applicable_restaurant_ids
    DateTime created_at
  }
  user_vouchers {
    String id PK
    Int user_id FK
    String voucher_id FK
    String code UK
    DateTime redeemed_at
    Boolean is_used
    DateTime used_at
  }
  point_codes {
    String id PK
    String code UK
    Int points
    Int restaurant_id FK
    DateTime created_at
    DateTime expires_at
    Int used_by_id FK
    String used_by_name
    DateTime used_at
  }
  orders {
    Int id PK
    Int restaurant_id FK
    Int table_id FK
    Int pos_terminal_id FK
    Int staff_id FK
    String voucher_code FK
    Float subtotal
    Float discount
    Float total
    DateTime created_at
  }
  order_items {
    Int id PK
    Int order_id FK
    Int food_id FK
    Int quantity
    Float price
  }
  offers {
    Int id PK
    String title
    String description
    String promo_type
    String discount_value
    String restaurant_name
    Int restaurant_id
    String image
    String valid_until
    String promo_code
    String terms
    Int quantity
    Int used_count
    OfferStatus status
    DateTime created_at
  }
  badge_configs {
    String id PK
    UserRole role
    String title
    Int points
    Int min_reviews
    Int min_post_likes
    Float min_rating_avg
    Int min_rating_count
    Int min_followers
  }
  gamification_configs {
    String id PK
    Int points_per_level
    Int post_review_points
    Int comment_points
    Int like_points
    Float deduction_multiplier
    Int level_up_points_reward
    Int daily_comment_limit
    DateTime updated_at
  }
  notifications {
    String id PK
    Int user_id FK
    String title
    String content
    Boolean is_read
    NotificationType type
    Int sender_id
    Int post_id
    DateTime created_at
  }
  saved_posts {
    Int id PK
    Int user_id FK
    Int post_id FK
    DateTime created_at
  }
  bug_reports {
    Int id PK
    Int user_id FK
    String title
    String content
    String status
    DateTime created_at
  }
  dining_tables {
    Int id PK
    String name
    Int restaurant_id FK
    String status
    Int capacity
    String zone
    Int current_guests
    String note
    DateTime created_at
    DateTime updated_at
  }
  direct_conversations {
    Int id PK
    String name
    Boolean is_group
    Int creator_id
    DateTime created_at
    DateTime updated_at
  }
  direct_messages {
    Int id PK
    Int conversation_id FK
    Int sender_id FK
    String content
    Boolean is_read
    DateTime created_at
  }
  direct_participants {
    Int id PK
    Int conversation_id FK
    Int user_id FK
    DateTime joined_at
    Boolean is_accepted
  }
  staff_histories {
    String id PK
    Int user_id FK
    String user_name
    String user_email
    Int restaurant_id FK
    String action
    Int performed_by_id FK
    DateTime created_at
  }
  staff_invitations {
    String id PK
    String email
    Int restaurant_id FK
    StaffInvitationStatus status
    DateTime created_at
    DateTime updated_at
  }
  staff_reviews {
    String id PK
    Int user_id FK
    Int restaurant_id FK
    Int reviewer_id FK
    Int rating
    String feedback
    DateTime created_at
  }
  pos_terminals {
    Int id PK
    String name
    String code UK
    String password
    Int restaurant_id FK
    Int current_user_id
    Boolean is_active
    DateTime created_at
    DateTime updated_at
  }
  pos_terminal_logs {
    String id PK
    Int terminal_id FK
    Int user_id FK
    String action
    String details
    DateTime created_at
  }
```

## 2. SQLite – kho nguyên liệu (7 bảng)

```mermaid
erDiagram
  ingredients ||--o{ recipe_items : "ingredient_id"
  ingredients ||--o{ inventory_logs : "ingredient_id"
  order_histories ||--o{ order_history_items : "history_id"
  ingredients {
    String id PK
    Int restaurant_id
    String name
    String sku
    Float quantity
    String unit
    Float min_stock
    DateTime created_at
    DateTime updated_at
  }
  recipe_items {
    String id PK
    Int food_id
    String ingredient_id FK
    Float used_quantity
  }
  inventory_logs {
    String id PK
    String ingredient_id FK
    String type
    Float quantity
    String note
    DateTime created_at
  }
  order_histories {
    String id PK
    Int order_id
    Int restaurant_id
    Int table_id
    String table_name
    Int staff_id
    String staff_name
    Float subtotal
    Float discount
    Float total
    String voucher_code
    String payment_method
    String status
    DateTime created_at
  }
  order_history_items {
    String id PK
    String history_id FK
    Int food_id
    String food_name
    Int quantity
    Float price
  }
  staff_shifts {
    String id PK
    Int staff_id
    String staff_name
    Int restaurant_id
    Int terminal_id
    String terminal_name
    DateTime clock_in
    DateTime clock_out
    Int total_orders
    Float total_revenue
  }
  daily_sales_summaries {
    String id PK
    Int restaurant_id
    String date
    Float total_revenue
    Int total_orders
    Int cancelled_orders
    Float cash_revenue
    Float transfer_revenue
    Float total_discount
    DateTime created_at
    DateTime updated_at
  }
```

## 3. Danh sách bảng và quan hệ

| Bảng | Số cột | Tham chiếu tới |
|---|---|---|
| `users` | 25 | restaurants |
| `user_profiles` | 13 | users |
| `restaurants` | 17 | users |
| `restaurant_profiles` | 9 | restaurants |
| `foods` | 29 | categories, restaurants |
| `category_groups` | 4 | restaurants |
| `categories` | 6 | categories, category_groups |
| `posts` | 18 | foods, posts, restaurants, users |
| `likes` | 4 | posts, users |
| `comments` | 7 | comments, posts, users |
| `follows` | 4 | restaurants, users |
| `user_follows` | 4 | users |
| `favorites` | 4 | foods, users |
| `histories` | 5 | foods, restaurants, users |
| `conversations` | 4 | users |
| `messages` | 5 | conversations |
| `reports` | 8 | users |
| `embeddings_log` | 5 | — |
| `ai_feedbacks` | 8 | conversations, foods, users |
| `vouchers` | 17 | — |
| `user_vouchers` | 7 | users, vouchers |
| `point_codes` | 9 | restaurants, users |
| `orders` | 10 | dining_tables, pos_terminals, restaurants, user_vouchers, users |
| `order_items` | 5 | foods, orders |
| `offers` | 15 | — |
| `badge_configs` | 9 | — |
| `gamification_configs` | 9 | — |
| `notifications` | 9 | users |
| `saved_posts` | 4 | posts, users |
| `bug_reports` | 6 | users |
| `dining_tables` | 10 | restaurants |
| `direct_conversations` | 6 | — |
| `direct_messages` | 6 | direct_conversations, users |
| `direct_participants` | 5 | direct_conversations, users |
| `staff_histories` | 8 | restaurants, users |
| `staff_invitations` | 6 | restaurants |
| `staff_reviews` | 7 | restaurants, users |
| `pos_terminals` | 9 | restaurants |
| `pos_terminal_logs` | 6 | pos_terminals, users |
| `ingredients` | 9 | — |
| `recipe_items` | 4 | ingredients |
| `inventory_logs` | 6 | ingredients |
| `order_histories` | 14 | — |
| `order_history_items` | 6 | order_histories |
| `staff_shifts` | 10 | — |
| `daily_sales_summaries` | 11 | — |
