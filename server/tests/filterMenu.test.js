import { describe, it, expect, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
const { findMany } = vi.hoisted(() => ({ findMany: vi.fn(async () => []) }));
vi.mock("../src/lib/db.js", () => ({ db: { query: { foods: { findMany } } } }));
import { filterMenu } from "../src/user/chatbot/select.js";
const dialect = new PgDialect();
const whereSql = () => dialect.sqlToQuery(findMany.mock.calls.at(-1)[0].where).sql.toLowerCase();
const criteria = (extra = {}) => ({ budgetTotal: null, people: null, spicyMax: null, spicyRequired: false, exclude: [], diets: [], dishIds: [], groups: [], ...extra });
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
});
