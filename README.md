# FoodOrdering

[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vitejs.dev)
[![Vue](https://img.shields.io/badge/Vue%203-3.5-4FC08D?logo=vuedotjs&logoColor=white)](https://vuejs.org)
[![Naive UI](https://img.shields.io/badge/Naive%20UI-2.45-18a058?logo=vuedotjs&logoColor=white)](https://www.naiveui.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle%20ORM-0.45-9BC7F5?logo=drizzle&logoColor=white)](https://orm.drizzle.team)
[![Node](https://img.shields.io/badge/Node.js-26-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169e1?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Docker](https://img.shields.io/badge/Docker%20Compose-2496ed?logo=docker&logoColor=white)](https://www.docker.com)

Nền tảng đặt món trực tuyến tích hợp trợ lý AI tư vấn món ăn theo nhu cầu, gợi ý được chọn trực tiếp từ thực đơn.

## Tính năng

**Khách hàng**

- Đăng ký, đăng nhập bằng JWT, xem thực đơn theo danh mục, tìm kiếm theo tên và nguyên liệu, lọc theo giá, khẩu phần, ăn kiêng, độ cay; điểm đánh giá trung bình hiện ngay trên thẻ món.
- Lưu món yêu thích để đặt lại nhanh, xem chi tiết món, thêm vào giỏ theo tài khoản, đặt món COD hoặc QR, theo dõi đơn có mốc thời gian thực và thanh toán.
- Xuất biên lai đơn hàng để in, đánh giá sao cho món trong đơn hoàn thành, nhận thông báo, đặt lại đơn cũ, hủy đơn chờ xác nhận.
- Chatbot tư vấn theo khẩu vị, dị ứng, số người và ngân sách, gợi ý món kèm thẻ đặt món (cần đăng nhập), có thể nhập câu hỏi bằng giọng nói.

**Quản trị viên**

- Tổng quan doanh thu, đơn chờ, món bán chạy, duyệt đơn, quản lý món, danh mục, đơn hàng, người dùng, xuất biên lai của mọi đơn.
- Quản lý khuyến mãi tự động theo toàn thực đơn, danh mục hoặc món, theo ngày và khung giờ.
- Cấu hình chatbot, quản lý tài liệu tri thức, báo cáo doanh thu và xuất Excel, tải ảnh món lên server.

## Bắt đầu nhanh

Yêu cầu: Docker Compose v2 (BuildKit), hoặc Node.js 20.19 trở lên (khuyến nghị 26) để chạy từng phần lẻ.

Tạo file `.env` từ mẫu rồi điền `AI_API_KEYS` (một khoá hoặc danh sách cách nhau dấu phẩy) và
`JWT_SECRET`. Model chat theo `AI_MODELS` (mặc định `gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-3.6-flash`),
embedding theo `EMBEDDING_MODELS` (mặc định `gemini-embedding-2`).

```bash
cp .env.example .env
```

Windows (PowerShell):

```powershell
Copy-Item .env.example .env
```

Chạy bằng Docker Compose:

```bash
# Phát triển
docker compose --profile dev up --build

# Demo hoặc production
docker compose --profile prod up --build -d
```

| Thành phần | Profile dev | Profile prod |
|---|---|---|
| Client | http://localhost:5173 | http://localhost |
| Server API | http://localhost:8080/api | http://localhost:8080/api |
| Database | localhost:5432 | localhost:5432 |

Profile dev không cần bước biên dịch: server chạy `node --watch` và tự reload khi file đổi.

Profile `tools` chạy Drizzle Studio để xem trực tiếp CSDL ở http://localhost:4983:

```bash
docker compose --profile tools up -d drizzle-studio
```

## Tài khoản demo

Server tự tạo dữ liệu mẫu khi bảng người dùng còn trống: 5 danh mục, 32 món, 5 khuyến mãi, 62 đơn, 60 đánh giá, 20 địa chỉ, 31 thông báo, giỏ hàng cho 6 khách và 4 phiên chatbot mẫu. Đã có người dùng thì toàn bộ seed bị bỏ qua nên không nhân đôi dữ liệu.

Mật khẩu của mỗi tài khoản bằng phần trước dấu `@` trong email.

| Vai trò | Tên | Email | Mật khẩu |
|---|---|---|---|
| ADMIN | Đặng Hoàng Nghĩa | nghiahoang@demo.com | nghiahoang |
| Customer | Đàm Vĩnh Hưng | hungvinh@demo.com | hungvinh |
| Customer | Trần Trọng Hân | hantrong@demo.com | hantrong |
| ADMIN | Nguyễn Hoàng Nam | namnguyen@demo.com | namnguyen |
| ADMIN | Trần Thu Hương | huongtran@demo.com | huongtran |
| Customer | Phạm Văn Tuấn | tuanpham@demo.com | tuanpham |
| Customer | Nguyễn Minh Khang | khangnguyen@demo.com | khangnguyen |
| Customer | Trần Phương Thảo | thaotran@demo.com | thaotran |
| Customer | Dương Ngọc Linh | linhduong@demo.com | linhduong |
| Customer | Nguyễn Thanh Sơn | sonnguyen@demo.com | sonnguyen |
| Customer | Đặng Quốc Trung | trungdang@demo.com | trungdang |
| Customer | Hoàng Minh Đức | duchoang@demo.com | duchoang |
| Customer | Hoàng Thanh Tùng | tunghoang@demo.com | tunghoang |

Reset dữ liệu demo: xoá volume `db_data` rồi chạy lại (`docker compose --profile prod down -v`).

## Công nghệ

| Tầng | Công nghệ |
|---|---|
| Client | Vue 3, JavaScript, Vite 8, Naive UI, Tailwind CSS 4, Pinia, Axios, Vue Router |
| Server | Express 5, JavaScript, Drizzle ORM 0.45, JWT (jsonwebtoken), bcrypt, zod |
| Database | PostgreSQL 18 + pgvector (cosine, vector 768 chiều cho RAG tài liệu quán) |
| AI | Gemini qua `server/src/lib/provider.js` (chat + embedding), hỗ trợ nhiều khoá xoay tự động |
| Hạ tầng | Docker Compose, 1 file 3 profile dev, prod và tools |

## Kiểm tra nhanh

```bash
# Client
cd client
npm run build

# Server
cd ../server
npm test
```

Kiểm thử E2E phía client dùng Playwright, chạy local khi cần stack dev đang bật:

```bash
cd client
npm run test:e2e
```

CI có job `e2e` tự dựng stack dev bằng Docker Compose rồi chạy suite này trên mỗi PR. Khi `AI_API_KEYS` rỗng, hai ca gợi ý món cần AI được bỏ qua; các ca còn lại, kể cả nhập giọng nói, vẫn chạy.

### Kiểm thử AI thủ công

Hai ca `AI suggestions` dùng khoá Gemini thật và kết quả không cố định, nên CI bỏ qua thay vì giả mạo response. Để kiểm thử, đặt `AI_API_KEYS` là khoá hợp lệ trong `.env` ở root, khởi động lại stack dev rồi chạy:

```bash
cd client
npm run test:e2e:ai
```

- "Tôi muốn ăn món Việt, không cay và không có hải sản": thẻ món phải có ID tồn tại trong CSDL, `spicyLevel = 0`, không chứa "hải sản" trong nguyên liệu.
- "Gợi ý món ăn cho 4 người trong tầm giá 200.000đ": có từ 1 đến 5 thẻ, mỗi món có giá từ CSDL không quá 50.000đ.

Nếu `/api/chatbot/status` trả `available = false` thì khoá chưa dùng được, kết quả kiểm thử không có giá trị. Thay khoá rồi khởi động lại server.

## Tài liệu

- [AGENTS.md](AGENTS.md) - quy ước làm việc cho agent
