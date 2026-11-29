import { describe, expect, it } from "vitest";
import { generateToken, verifyToken } from "../src/lib/jwt.js";
describe("jwt", () => {
    it("gan sub la id nen doi email khong lam token mat hieu luc", () => {
        const token = generateToken(42, "CUSTOMER");
        expect(verifyToken(token)).toEqual({ userId: 42, role: "CUSTOMER" });
    });
    it("chuoi khong phai id thi khong duoc chap nhan", () => {
        expect(verifyToken("khong-phai-token")).toBeNull();
    });
});
