import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
// Subject la id khong doi: doi email khach khong lam token cu mat hieu luc.
// Role dat trong claim de requireRole doc; ky HS256 bang secret cau hinh.
export function generateToken(userId, role) {
    return jwt.sign({ role }, env.JWT_SECRET, {
        subject: String(userId),
        expiresIn: Math.floor(env.JWT_EXPIRATION_MS / 1000),
    });
}
export function verifyToken(token) {
    try {
        const claims = jwt.verify(token, env.JWT_SECRET);
        const userId = Number(claims.sub);
        if (!Number.isInteger(userId) || userId <= 0 || typeof claims.role !== "string")
            return null;
        return { userId, role: claims.role };
    }
    catch {
        // Token sai/het han duoc coi nhu chua dang nhap; request van di tiep va bi middleware chan.
        return null;
    }
}
