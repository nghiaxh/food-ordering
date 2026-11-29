/**
 * Contract DTO giua client va server. File nay chi de doc, khong duoc import
 * (moi module api.js dinh nghia shape rieng va phai khop DTO server).
 *
 * Category: { id, name, slug, imageUrl, description }
 * Food: { id, name, category, description, ingredients, price, imageUrl,
 *   servingSize, spicyLevel, dietaryTags, allergens, available, ratingAvg, reviewCount,
 *   discountedPrice?, discountAmount?, discountPercent?, discountLabel? }
 *   discountPercent la phan tram lam tron tu discountAmount thuc te (null neu khong giam).
 * Favorites: GET /favorites tra Food[], POST/DELETE /favorites/:foodId tra { foodId? }
 * AuthUser: { token, id, email, fullName, role: 'CUSTOMER' | 'ADMIN' }
 * User: { id, email, fullName, phone, address, role, active, createdAt }
 * OrderItem: { id, food, quantity, price, discountAmount? }
 * OrderStatus: 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'COMPLETED' | 'CANCELLED'
 * PaymentStatus: 'UNPAID' | 'PAID'
 * Order: { id, status, paymentMethod, paymentStatus, total, discountTotal?,
 *   receiverName, phone, address, note?, createdAt,
 *   confirmedAt?, preparingAt?, completedAt?, cancelledAt?, paymentDeadlineAt?, items, user? }
 * Receipt: { id, code, createdAt, status, statusLabel, paymentStatus, paymentMethod,
 *   receiverName, phone, address, note?, discountTotal, total,
 *   items: [{ name, quantity, unitPrice, discountAmount, lineTotal }] }
 * CartItem: { food, quantity }
 * SavedAddress: { id, label, receiverName, phone, address, isDefault, createdAt }
 * NotificationItem: { id, content, read, createdAt, orderId }
 * Review: { id, userName, rating, comment, createdAt, mine }
 * ChatMessage: { sender: 'USER' | 'BOT', content, foods?, intent?, citations?, quickReplies? }
 */
export {}
