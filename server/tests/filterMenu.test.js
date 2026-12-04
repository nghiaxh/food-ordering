import { describe, it, expect, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
const { findMany, selectRows } = vi.hoisted(() => ({
    findMany: vi.fn(async () => []),
    selectRows: vi.fn(async () => []),
}));
vi.mock("../src/lib/db.js", () => {
    const select = vi.fn(() => {
        const chain = {
            from: () => chain,
            innerJoin: () => chain,
            where: () => chain,
            groupBy: selectRows,
        };
        return chain;
    });
    return { db: { query: { foods: { findMany } }, select } };
});
import { filterMenu } from "../src/user/chatbot/select.js";
const dialect = new PgDialect();
const whereSql = () => dialect.sqlToQuery(findMany.mock.calls.at(-1)[0].where).sql.toLowerCase();
const criteria = (extra = {}) => ({ budgetTotal: null, people: null, spicyMax: null, spicyRequired: false, exclude: [], diets: [], dishIds: [], groups: [], ...extra });
const dish = (id, price) => ({
    id,
    name: `Món ${id}`,
    price: String(price),
    available: true,
    category: { slug: "mon-chinh", name: "Món chính" },
});
describe("filterMenu", () => {
    it("khong cay van giu mon khong co thong tin nguyen lieu", async () => {
        await filterMenu(criteria({ spicyMax: 0 }), {});
        const sql = whereSql();
        expect(sql).toContain("ingredients\" is null");
        expect(sql).toContain("ingredients\" not ilike");
    });
    it("loai tru di ung van giu mon khong co thong tin allergens", async () => {
        await filterMenu(criteria({ exclude: ["hành"] }), {});
        const sql = whereSql();
        expect(sql).toContain("allergens\" is null");
        expect(sql).toContain("allergens\" not ilike");
        expect(sql).toContain("ingredients\" is null");
    });
    it("xep mon ban chay len truoc", async () => {
        findMany.mockResolvedValueOnce([dish(1, 50000), dish(2, 40000)]);
        selectRows.mockResolvedValueOnce([{ foodId: 1, sold: "3" }, { foodId: 2, sold: "10" }]);
        const rows = await filterMenu(criteria(), {});
        expect(rows.map((r) => r.id)).toEqual([2, 1]);
        expect(rows[0].soldCount).toBe(10);
    });
    it("chua co don nao thi xep theo gia tang dan", async () => {
        findMany.mockResolvedValueOnce([dish(1, 50000), dish(2, 40000)]);
        selectRows.mockResolvedValueOnce([]);
        const rows = await filterMenu(criteria(), {});
        expect(rows.map((r) => r.id)).toEqual([2, 1]);
    });
});
