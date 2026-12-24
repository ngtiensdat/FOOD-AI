// Mục đích: Định nghĩa từ điển tiếng Anh (en) chứa toàn bộ các thông báo, lỗi, và văn bản xác thực trong hệ thống backend.
// Các file khác hay file này có ý nghĩa như nào: Được import bởi i18n.context.ts để tra cứu ngôn ngữ động khi client yêu cầu ngôn ngữ tiếng Anh.
// Các chức năng đặc biệt: Chứa cấu trúc JSON đồng bộ với tệp tin tiếng Việt để dịch các thông báo hệ thống.
// Kiến thức, Design Pattern, nguyên tắc: Dictionary Pattern, Hỗ trợ đa ngôn ngữ (i18n).
// Các biến, hàm đặc biệt: en

export const en = {
  AUTH: {
    REGISTER_SUCCESS: 'Account registered successfully',
    LOGIN_SUCCESS: 'Logged in successfully',
    INVALID_CREDENTIALS: 'Incorrect email or password',
    UNAUTHORIZED: 'Unauthorized access',
    USER_EXISTS: 'Email is already in use',
    INVALID_TOKEN: 'Invalid token',
    ACCOUNT_LOCKED: 'Account is locked or pending approval',
    RATE_LIMIT_LOGIN:
      'Your account has been temporarily locked due to too many failed login attempts. Please try again in a few minutes.',
    RATE_LIMIT_REGISTER:
      'You have requested registration too many times. Please try again in a few minutes.',
    PENDING_APPROVAL: 'Account is pending approval',
    ACCOUNT_REJECTED: 'Account request has been rejected',
    NEW_PASSWORD_REQUIRED: 'New password is required',
    OLD_PASSWORD_INCORRECT: 'Incorrect old password',
    NO_REFRESH_TOKEN: 'No refresh token',
    NOT_REGISTERED: 'This account is not registered on the system.',
    MERCHANT_BRANCH_REQUIRED: 'Merchants must register at least one branch.',
    PASSWORD_CONFIRM_REQUIRED:
      'Please provide your password to confirm account deletion',
    PASSWORD_INCORRECT_DELETE: 'Incorrect password. Cannot delete account.',
    RATE_LIMIT_LOGIN_DYNAMIC: (minutes: number) =>
      `Your account has been temporarily locked due to too many failed login attempts. Please try again in ${minutes} minutes.`,
    RATE_LIMIT_LOGIN_10M:
      'Your account has been temporarily locked due to too many failed login attempts. Please try again in 10 minutes.',
    LOGIN_ATTEMPTS_REMAINING: (attempts: number) =>
      `Incorrect email or password. You have ${attempts} attempts remaining.`,
    ONBOARDING_SUCCESS: 'Multi-branch onboarding completed successfully.',
    CHANGE_PASSWORD_SUCCESS: 'Password changed successfully.',
    DELETE_ACCOUNT_SUCCESS:
      'Your account has been permanently deleted from the system.',
    LOGOUT_SUCCESS: 'Logged out successfully.',
  },
  AI: {
    LOCAL_GREETING:
      "Hello! I'm your AI food advisor. How can I help you today? Looking for something tasty or a place nearby?",
    LOCAL_THANKS: 'My pleasure! Enjoy your delicious food adventures!',
    RATE_LIMIT_CHAT:
      'You have sent too many AI requests. Please try again in a few minutes to avoid overloading the system.',
    RATE_LIMIT_FAST:
      'You are chatting a bit too fast. Please wait a few seconds and try again! 😊',
    CUSTOMER_ONLY: 'The AI Assistant is exclusively for Customers.',
    SYSTEM_ERROR: 'Sorry, I encountered a system issue.',
    SYSTEM_ERROR_FALLBACK: 'Sorry, I cannot reply right now.',
    CONVERSATION_NOT_FOUND: 'Conversation does not exist.',
    CHAT_HISTORY_CLEARED: 'Chat history cleared.',
  },
  SYSTEM: {
    INTERNAL_SERVER_ERROR: 'System error, please try again later',
  },
  RESTAURANT: {
    NOT_FOUND: 'Store does not exist',
    PRIVATE_FOLLOW_LIST: 'The follower list of this restaurant is private',
    NOT_OWNER: 'You do not own any stores.',
    NOT_OWNER_OF_THIS: 'You are not the owner of this restaurant',
  },
  USER: {
    NOT_FOUND: 'User does not exist',
    CANNOT_FOLLOW_SELF: 'You cannot follow yourself',
    UPDATE_SUCCESS: 'Updated successfully',
    FOLLOWERS_HIDDEN: 'The follower list of this user is hidden.',
    FOLLOWING_HIDDEN: 'The following list of this user is hidden.',
  },
  CATEGORY: {
    NOT_FOUND: 'Category not found',
    GROUP_NOT_FOUND: 'Category group not found',
    HAS_FOODS: 'An error occurred (the category might contain food items)',
    GROUP_EXISTS: 'This group name already exists in your restaurant.',
    CATEGORY_EXISTS: 'This category name already exists in the group.',
    PARENT_NOT_FOUND:
      'Parent category not found or belongs to a different group.',
  },
  FOOD: {
    NOT_FOUND: 'Food item does not exist',
    NO_EDIT_PERMISSION: 'You do not have permission to edit this food item',
    NO_DELETE_PERMISSION: 'You do not have permission to delete this food item',
    NO_SYSTEM_MANAGE: 'You do not have permission to manage system food items',
    NOT_OWNER_OF_FOOD:
      'You do not own this food item or the restaurant hosting it',
    NO_POST_PERMISSION:
      'You do not have permission to post food items to this branch.',
    RESTAURANT_REQUIRED: 'Please select the branch to apply this food item.',
  },
  ADMIN: {
    FILE_REQUIRED: 'Please upload an Excel file',
    FILE_EMPTY_OR_INVALID: 'Excel file is empty or invalid format',
    INVALID_STATUS: 'Invalid status',
    VALUE_MUST_BE_BOOLEAN: 'value must be boolean',
    IMPORT_SUCCESS: 'Import completed successfully',
  },
  MAIL: {
    VERIFICATION_SUBJECT: 'Verify your account on Food AI',
    VERIFICATION_OTP_SUBJECT: 'Your email verification OTP on Food AI',
    RESET_PASSWORD_SUBJECT: 'Reset your password on Food AI',
  },
  VALIDATION: {
    EMAIL_INVALID: 'Invalid email format',
    PASSWORD_REQUIRED: 'Password cannot be empty',
    PASSWORD_MIN_LENGTH: 'Password must be at least 8 characters long',
    PASSWORD_INVALID:
      'Password must be at least 8 characters long, containing both letters and numbers',
    NAME_REQUIRED: 'Name cannot be empty',
    NAME_MIN_LENGTH: 'Name must be at least 2 characters long',
    NAME_INVALID: 'Name must not contain numbers',
    OLD_PASSWORD_REQUIRED: 'Old password cannot be empty',
    NEW_PASSWORD_REQUIRED: 'New password cannot be empty',
    NEW_PASSWORD_MIN_LENGTH: 'New password must be at least 8 characters long',
  },
  LOYALTY: {
    LEVEL_UP_TITLE: 'New Level Reached! 🎉',
    LEVEL_UP_BODY: (level: number) =>
      `Congratulations! You have reached level Lv. ${level}! Continue contributing to receive more rewards.`,
    NEW_BADGE_TITLE: 'New Badge Unlocked! ✨',
    NEW_BADGE_BODY: (badge: string) =>
      `Congratulations! You have earned the "${badge}" badge!`,
  },
  ERRORS: {
    CSRF_INVALID: 'Request rejected: missing or invalid CSRF token',
    CHAT_BUSY:
      'Your previous message is still being processed. Please try again in a moment.',
    EMAIL_ALREADY_VERIFIED: 'This email has already been verified.',
    VERIFY_REQUEST_NOT_FOUND:
      'Verification request not found or the OTP has expired.',
    OTP_EXPIRED: 'The OTP has expired. Please request a new one.',
    OTP_INCORRECT: 'The OTP is incorrect.',
    OTP_RESEND_WAIT: (a0: string) =>
      `Please wait ${a0} seconds before requesting a new code.`,
    RESET_REQUEST_INVALID:
      'The password reset request is invalid or has expired.',
    RESET_OTP_EXPIRED: 'The password reset OTP has expired.',
    RESET_OTP_INCORRECT: 'The password reset OTP is incorrect.',
    CONVERSATION_NOT_FOUND:
      'Conversation not found or you are not a participant',
    CHAT_WITH_SELF: 'You cannot chat with yourself',
    CHAT_SEND_FORBIDDEN: 'You cannot send messages to this conversation',
    MESSAGE_REQUEST_NOT_FOUND: 'Message request not found',
    BRANCH_NOT_OWNED: 'You do not own this branch.',
    EMAIL_NOT_REGISTERED: 'No account is registered with this email.',
    USER_HAS_SPECIAL_ROLE:
      'This user already has a special role and cannot become staff.',
    INVITE_ALREADY_PENDING:
      'An invitation has already been sent to this person and is awaiting confirmation.',
    INVITE_NOT_FOUND: 'Invitation not found.',
    INVITE_NOT_PENDING: 'Only pending invitations can be revoked.',
    STAFF_NOT_FOUND: 'Staff member not found.',
    NEW_BRANCH_NOT_OWNED: 'You do not own the new branch.',
    JOB_INVITE_NOT_FOUND: 'Job invitation not found.',
    INVITE_ALREADY_HANDLED:
      'This invitation has already been answered or revoked.',
    NOT_STAFF: 'You are not staff or not assigned to any branch.',
    ADMIN_RESTAURANT_REQUIRED: 'Admin must specify restaurantId.',
    OWN_RESTAURANT_NOT_FOUND: 'No restaurant owned by you was found.',
    INGREDIENT_SHORT_PAYMENT: (a0: string) =>
      `Not enough "${a0}" in stock to complete payment.`,
    RECIPE_OR_BRANCH_INVALID: 'Invalid recipe or branch.',
    INGREDIENT_SHORT_ORDER: (a0: string) =>
      `Not enough "${a0}" in stock to complete the order.`,
    STAFF_NO_BRANCH: 'This staff member has not been assigned to a branch.',
    RESTAURANT_ID_REQUIRED: 'Please provide the branch ID (restaurantId).',
    BRANCH_NO_PERMISSION: 'You do not own or manage this branch.',
    INGREDIENT_NOT_FOUND: 'Ingredient not found',
    INGREDIENT_UPDATE_FORBIDDEN:
      'You are not allowed to change this ingredient',
    INGREDIENT_DELETE_FORBIDDEN:
      'You are not allowed to delete this ingredient',
    INGREDIENT_IMPORT_FORBIDDEN:
      'You are not allowed to stock in this ingredient',
    FOOD_NOT_FOUND: 'Dish not found',
    FOOD_NOT_IN_BRANCH: 'This dish does not belong to a branch you manage',
    RECIPE_INGREDIENT_INVALID:
      'Some ingredients are invalid or do not belong to this branch',
    IMAGE_ONLY: 'Only image files (image/*) are accepted',
    IMAGE_REQUIRED: 'Please choose an image file to upload.',
    IMAGES_REQUIRED: 'Please choose at least one image file.',
    MAX_5_IMAGES: 'Up to 5 images per post.',
    PUBLIC_ID_REQUIRED: 'publicId is required.',
    UPLOAD_FAILED: (a0: string) => `Image upload failed: ${a0}`,
    IMAGE_DELETE_FAILED: 'Could not delete the image.',
    NOTIFICATION_NOT_FOUND: 'Notification not found',
    NOTIFICATION_FORBIDDEN: 'You are not allowed to modify this notification',
    SELECTED_RESTAURANT_NOT_FOUND: 'The selected restaurant was not found',
    NO_RESTAURANT_FOR_OFFER:
      'You do not own a restaurant to post promotions for',
    OFFER_NOT_FOUND: 'Promotion not found',
    OFFER_UPDATE_FORBIDDEN: 'You are not allowed to edit this promotion',
    SYSTEM_OFFER_FORBIDDEN: 'You are not allowed to edit system promotions',
    OFFER_DELETE_FORBIDDEN: 'You are not allowed to delete this promotion',
    TRANSFER_NEEDS_PAYOS: 'Bank transfers must be confirmed through PayOS.',
    QUANTITY_INVALID: 'Item quantity must be a positive whole number.',
    TABLE_NOT_IN_BRANCH: 'The selected table does not belong to this branch.',
    ORDER_RESTAURANT_FORBIDDEN:
      'You are not allowed to create invoices for this restaurant.',
    ORDER_BRANCH_FORBIDDEN:
      'You are not allowed to create invoices for another branch.',
    ORDER_FOODS_INVALID:
      'One or more dishes do not exist or do not belong to this branch.',
    FOOD_INACTIVE: (a0: string) => `The dish "${a0}" is currently unavailable.`,
    FOOD_INVALID: 'Invalid dish.',
    PRICE_MISMATCH: (a0: string) =>
      `The price of "${a0}" does not match the system.`,
    SUBTOTAL_MISMATCH: 'The subtotal does not match the system.',
    VOUCHER_CODE_INVALID: 'The voucher code does not exist or is invalid.',
    VOUCHER_ALREADY_USED: 'This voucher has already been used.',
    VOUCHER_NOT_FOR_BRANCH: 'This voucher cannot be used at this branch.',
    VOUCHER_EXPIRED: 'This voucher has expired.',
    VOUCHER_MIN_SPEND: (a0: string) =>
      `The order has not reached the minimum of ${a0} required for this voucher.`,
    DISCOUNT_MISMATCH: 'The discount does not match the system.',
    TOTAL_MISMATCH: 'The final total does not match the system.',
    PAYMENT_ALREADY_PROCESSED: 'This transaction has already been processed.',
    TABLE_AWAITING_PAYOS:
      'This table is awaiting PayOS reconciliation. Check the transaction before collecting payment.',
    ORDER_REPORT_RESTAURANT_FORBIDDEN:
      'You are not allowed to view invoice reports for this restaurant.',
    ORDER_REPORT_BRANCH_FORBIDDEN:
      'You are not allowed to view invoice reports for this branch.',
    ORDER_HISTORY_FORBIDDEN:
      'Only an ADMIN, the restaurant owner or authorized staff can view invoice history.',
    PAYMENT_CREATING: 'The transaction is being created. Please check again.',
    PAYMENT_TABLE_AMOUNT_REQUIRED:
      'A valid table and payment amount are required.',
    PAYMENT_MISMATCH: 'The transaction details do not match.',
    TABLE_PAYMENT_PENDING:
      'This table already has a PayOS transaction in progress. Do not collect payment again.',
    PAYOS_LINK_MISMATCH: 'The PayOS link details do not match.',
    PAYMENT_NOT_FOUND: 'Transaction not found.',
    PAYOS_CODE_AMOUNT_MISMATCH:
      'The PayOS transaction code or amount does not match.',
    PAYOS_CREATE_FAILED: (a0: string) =>
      `Could not create the PayOS payment link: ${a0}`,
    PAYOS_FETCH_FAILED: (a0: string) =>
      `Could not fetch the PayOS payment details: ${a0}`,
    BRANCH_NOT_FOUND: 'Restaurant branch not found.',
    RESTAURANT_MANAGE_FORBIDDEN:
      'You are not allowed to manage this restaurant.',
    POS_CODE_EXISTS: 'This POS terminal code already exists.',
    POS_NAME_EXISTS: 'This POS terminal name is already used at this branch.',
    POS_NOT_FOUND: 'POS terminal not found.',
    POS_UPDATE_FORBIDDEN: 'You are not allowed to update this POS terminal.',
    POS_DELETE_FORBIDDEN: 'You are not allowed to delete this POS terminal.',
    RESTAURANT_NOT_FOUND: 'Restaurant not found.',
    RESTAURANT_INFO_FORBIDDEN:
      "You are not allowed to access this restaurant's information.",
    NOT_IN_BRANCH: 'You do not belong to this restaurant branch.',
    RESTAURANT_LOGS_FORBIDDEN:
      "You are not allowed to access this restaurant's logs.",
    POS_LOGIN_INVALID: 'Incorrect POS terminal code or password.',
    POS_DISABLED: 'This POS terminal is currently disabled.',
    POS_NOT_IN_BRANCH:
      'You do not belong to the branch that owns this POS terminal.',
    REPORT_NOT_FOUND: 'Report not found',
    POST_NOT_FOUND: 'Post not found',
    POST_UPDATE_FORBIDDEN: 'You are not allowed to edit this post',
    POST_DELETE_FORBIDDEN: 'You are not allowed to delete this post',
    TABLE_RESTAURANT_FORBIDDEN:
      'You are not allowed to manage tables for this restaurant.',
    TABLE_BRANCH_FORBIDDEN:
      'You are not allowed to manage tables for this branch.',
    ACTION_FORBIDDEN: 'You are not allowed to perform this action.',
    TABLE_NAME_EXISTS: 'A table with this name already exists at this branch',
    TABLE_BULK_MAX: 'You can create up to 100 tables at a time',
    TABLE_NOT_FOUND: 'Table not found',
    TABLE_SOURCE_TARGET_NOT_FOUND: 'Source or target table not found',
    TABLES_DIFFERENT_BRANCH: 'Both tables must belong to the same branch',
    NO_RESTAURANT_FOR_VOUCHER:
      'You do not own a restaurant to create vouchers for',
    VOUCHER_NOT_FOUND: 'Voucher not found',
    VOUCHER_UPDATE_FORBIDDEN: 'You are not allowed to edit this voucher',
    SYSTEM_VOUCHER_FORBIDDEN: 'You are not allowed to edit system vouchers',
    VOUCHER_DELETE_FORBIDDEN: 'You are not allowed to delete this voucher',
    WALLET_VOUCHER_NOT_FOUND: 'Voucher not found in your wallet',
    WALLET_VOUCHER_ACTIVE:
      'This voucher is still valid and unused, so it cannot be removed from your wallet',
    USER_NOT_FOUND: 'User not found',
    NOT_ENOUGH_POINTS: 'You do not have enough reward points for this voucher',
    VOUCHER_OUT_OF_STOCK: 'This voucher has no uses left',
    OWN_VOUCHER_REDEEM: "You cannot redeem your own restaurant's voucher",
    NO_RESTAURANT_FOR_POINTS_CODE:
      'You do not own a restaurant to create points codes for',
    NO_RESTAURANT_FOR_POINTS_LOG:
      'You do not own a restaurant to view points code logs for',
    POINTS_CODE_INVALID: 'The points code is invalid or does not exist',
    POINTS_CODE_USED: 'This points code has already been used',
    POINTS_CODE_EXPIRED: 'This points code has expired (over 5 minutes)',
    USER_ACCOUNT_NOT_FOUND: 'User account not found',
    OWN_POINTS_CODE: "You cannot use your own restaurant's points code",
    POINTS_CODE_USED_OR_INVALID:
      'This points code has already been used or is invalid.',
    VOUCHER_CODE_INVALID2: 'The voucher code does not exist or is invalid',
    NO_RESTAURANT_FOR_VERIFY:
      'You do not own a restaurant to verify vouchers for',
    VOUCHER_NOT_FOR_RESTAURANT:
      'This voucher cannot be used at your restaurant',
    VOUCHER_CODE_NOT_FOUND: 'The voucher code does not exist',
    CHAT_MESSAGE_TOO_LONG: 'Message is too long (max 1000 characters)',
    OTP_RESENT: 'A new OTP has been sent.',
    RESET_OTP_SENT: 'A password reset OTP has been sent to your email.',
    OTP_LENGTH: 'The OTP must be exactly 6 digits',
    DATE_FORMAT: 'Dates must use the YYYY-MM-DD format',
    POINTS_CODE_LENGTH: 'The points code must be exactly 6 digits',
    USER_NOT_EXIST: 'User does not exist.',
  },
};
