import { HttpError } from "../../lib/errors.js";
import * as provider from "../../lib/provider.js";
import { dropTrailingQuestion, hasForeignScript, limitSentences } from "./grounding.js";
import { searchChunks } from "./retrieval.js";
import { CHAT_PROMPT } from "./prompts.js";
const truncate = (s, max) => {
    const t = s.replaceAll(/\s+/g, " ").trim();
    return t.length <= max ? t : `${t.slice(0, max).trim()}...`;
};
export const validPicked = (ids, candidates, max) => {
    if (!Array.isArray(ids))
        return [];
    const idSet = new Set(candidates.map((c) => c.id));
    const chosen = [];
    const seen = new Set();
    for (const raw of ids) {
        const id = typeof raw === "number" ? raw : Number(raw);
        if (!Number.isInteger(id) || seen.has(id) || !idSet.has(id))
            continue;
        seen.add(id);
        const food = candidates.find((c) => c.id === id);
        if (food)
            chosen.push(food);
        if (chosen.length >= max)
            break;
    }
    return chosen;
};
export const safeReply = (raw, picked) => {
    const cleaned = raw
        .replace(/^\s*[-*•]\s*/gm, "")
        .replace(/\s{2,}/g, " ")
        .trim();
    const foreign = hasForeignScript(cleaned);
    if (foreign) {
        // Khong retry (1 request/luot): dung template an toan.
        return templateReply(picked);
    }
    const reply = limitSentences(dropTrailingQuestion(cleaned));
    if (!reply)
        return templateReply(picked);
    return reply;
};
const templateReply = (picked) => {
    if (picked.length === 0) {
        return "Mình chưa tìm thấy món phù hợp với điều kiện này. Quý khách thử nới ngân sách, độ cay hoặc chế độ ăn nhé.";
    }
    return "Mình gợi ý các món dưới đây. Quý khách bấm vào thẻ món để xem chi tiết và đặt món.";
};
export const composeFoodReply = async (message, candidates, history, maxSugg, extraRules) => {
    const menuText = candidates
        .map((f) => `${f.id}|${f.name} - ${Number(f.price).toLocaleString("vi-VN")}đ - ${f.category?.name ?? "món"} - cay ${f.spicyLevel} - đã bán ${f.soldCount ?? 0}`)
        .join("\n");
    const historyText = history.length > 0 ? history.join("\n") : "(không có)";
    // Thay the theo dung thu tu slot cua CHAT_PROMPT: menu, shop, %d (maxSugg),
    // cau hoi truoc, mon vua goi y, quy tac bo sung.
    const prompt = CHAT_PROMPT
        .replace("%s", menuText || "(trống)")
        .replace("%s", "(không có)")
        .replace("%d", String(maxSugg))
        .replace("%s", historyText)
        .replace("%s", "")
        .replace("%s", extraRules || "(không có)");
    let raw;
    try {
        raw = await provider.generate(prompt, message, true, {
            timeoutMs: provider.AI_TIMEOUTS.reply,
            maxOutputTokens: provider.AI_MAX_OUTPUT_TOKENS,
        });
    }
    catch (e) {
        if (e instanceof provider.AiRateLimitedException)
            throw new HttpError(429, "Quá nhiều yêu cầu, quý khách vui lòng thử lại sau ít phút.");
        console.warn(`[ai] goi y mon that bai: ${e instanceof Error ? e.message : String(e)}`);
        throw new HttpError(502, "Trợ lý AI đang gặp sự cố, quý khách vui lòng thử lại sau ít phút.");
    }
    const cleaned = raw.replaceAll("```json", "").replaceAll("```", "").trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? jsonMatch[0] : cleaned;
    let parsedJson;
    try {
        parsedJson = JSON.parse(jsonStr);
    }
    catch {
        throw new HttpError(502, "Trợ lý AI chưa trả lời được, quý khách vui lòng thử lại.");
    }
    // AI bo trong pickedIds thi van hien cac mon dau danh sach da xep ban chay, khong de the mon trong.
    const picked = validPicked(parsedJson.pickedIds, candidates, maxSugg);
    const chosen = picked.length > 0 ? picked : candidates.slice(0, maxSugg);
    const reply = safeReply(String(parsedJson.reply ?? ""), chosen);
    return { reply, picked: chosen };
};
export const composeInfoReply = async (message) => {
    const chunks = await searchChunks(message, 5);
    const reply = chunks.length > 0
        ? chunks.map((c) => `- ${truncate(c.chunk.content, 400)}`).join("\n")
        : "Tôi chưa có thông tin xác thực về mục này trong tài liệu của quán.";
    const citations = chunks.length > 0 ? chunks.map((c) => ({ sourceName: c.document?.title ?? "Tài liệu quán", snippet: truncate(c.chunk.content, 120) })) : null;
    return { reply, citations };
};
