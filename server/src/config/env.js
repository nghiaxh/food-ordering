import { config } from "dotenv";
import { resolve } from "node:path";
import { z } from "zod";
// Doc .env tu root repo (uu tien) roi den thu muc server; thieu bien bat buoc thi dung han.
config({
    path: [
        resolve(import.meta.dirname, "../../../.env"),
        resolve(import.meta.dirname, "../../.env"),
        resolve(import.meta.dirname, "../.env"),
    ],
    quiet: true,
});
const DEFAULT_AI_MODELS = "gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-3.6-flash";
const DEFAULT_EMBEDDING_MODELS = "gemini-embedding-2";
const schema = z.object({
    // Compose dung DATABASE_URL tu DB_*; chay local khong co thi tu ghep tu DB_* hoac fallback mac dinh.
    DATABASE_URL: z.string().optional(),
    DB_NAME: z.string().default("food_ordering"),
    DB_USER: z.string().default("postgres"),
    DB_PASSWORD: z.string().default("postgres"),
    DB_HOST: z.string().default("localhost"),
    DB_PORT: z.coerce.number().default(5432),
    JWT_SECRET: z.string().min(32, "JWT_SECRET phai co it nhat 32 ky tu"),
    JWT_EXPIRATION_MS: z.coerce.number().default(86_400_000),
    AI_API_KEYS: z.string().default(""),
    AI_MODELS: z.string().default(DEFAULT_AI_MODELS).transform((v) => v.trim() || DEFAULT_AI_MODELS),
    EMBEDDING_MODELS: z.string().default(DEFAULT_EMBEDDING_MODELS).transform((v) => v.trim() || DEFAULT_EMBEDDING_MODELS),
    UPLOAD_DIR: z.string().default("uploads"),
    // Origin duoc phep goi API; de trong la mo cho demo.
    CORS_ORIGIN: z.string().default(""),
    // Dia chi cong khong de tao URL anh tuyet doi; khong tin Host header tu request.
    PUBLIC_API_URL: z.string().default("http://localhost:8080"),
    PORT: z.coerce.number().default(8080),
    // Don QR chua thanh toan qua so phut nay thi sweeper tu huy.
    ORDER_PAYMENT_TIMEOUT_MINUTES: z.coerce.number().int().positive().default(30),
});
const parsed = schema.safeParse(process.env);
if (!parsed.success) {
    console.error("Bien moi truong khong hop le:\n" + parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n"));
    process.exit(1);
}
const base = parsed.data;
export const env = {
    ...base,
    DATABASE_URL: base.DATABASE_URL ??
        `postgresql://${encodeURIComponent(base.DB_USER)}:${encodeURIComponent(base.DB_PASSWORD)}@${base.DB_HOST}:${base.DB_PORT}/${base.DB_NAME}`,
};
