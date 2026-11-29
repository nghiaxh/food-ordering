import { describe, it, expect, vi } from "vitest";
const { findUser, findMessages } = vi.hoisted(() => ({
    findUser: vi.fn(async () => ({ id: 1, email: "a@b.com" })),
    findMessages: vi.fn(async () => []),
}));
vi.mock("../src/lib/db.js", () => ({
    db: {
        query: {
            users: { findFirst: findUser },
            chatMessages: { findMany: findMessages, findFirst: findMessages },
            foods: { findMany: vi.fn(async () => []) },
        },
        transaction: vi.fn(),
    },
}));
const { verifyKey } = vi.hoisted(() => ({ verifyKey: vi.fn(async () => false) }));
vi.mock("../src/lib/provider.js", () => ({
    isConfigured: () => true,
    hasKeys: () => true,
    verifyKey,
}));
import { chat } from "../src/user/chatbot/service.js";
describe("chat availability", () => {
    it("tu choi 503 truoc khi doc ngu canh khi moi model hong", async () => {
        verifyKey.mockResolvedValue(false);
        findUser.mockClear();
        await expect(chat("a@b.com", { message: "goi y mon" })).rejects.toMatchObject({
            status: 503,
            message: "Trợ lý AI đang quá tải, vui lòng thử lại sau.",
        });
        expect(findUser).not.toHaveBeenCalled();
    });
    it("van doc ngu canh khi provider san sang", async () => {
        verifyKey.mockResolvedValue(true);
        await expect(chat("a@b.com", { message: "cam on" })).resolves.toMatchObject({ intent: "THANKS" });
        expect(findUser).toHaveBeenCalled();
    });
});
