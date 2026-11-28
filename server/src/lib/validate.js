import { z } from "zod";
import { badRequest } from "./errors.js";
export function parseBody(schema, body) {
    const result = schema.safeParse(body);
    if (!result.success) {
        throw badRequest(result.error.issues[0]?.message ?? "Dữ liệu gửi lên không hợp lệ.");
    }
    return result.data;
}
export function parseQuery(schema, query) {
    const result = schema.safeParse(query);
    if (!result.success) {
        throw badRequest(result.error.issues[0]?.message ?? "Tham số truy vấn không hợp lệ.");
    }
    return result.data;
}
