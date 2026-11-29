import { mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { and, asc, count, eq, isNotNull, isNull } from "drizzle-orm";
import { chatbotKnowledge, chatbotKnowledgeChunk } from "../../db/schema.js";
import { db } from "../../lib/db.js";
import { env } from "../../config/env.js";
import { chunkText, parseDocument } from "./documentParser.js";
import * as provider from "../../lib/provider.js";
import { searchChunks } from "./retrieval.js";
const uploadDir = () => env.UPLOAD_DIR;
mkdirSync(uploadDir(), { recursive: true });
const toDoc = async (d) => {
    const [chunkRow, embeddedRow] = await Promise.all([
        db.select({ value: count() }).from(chatbotKnowledgeChunk).where(eq(chatbotKnowledgeChunk.documentId, d.id)),
        db.select({ value: count() }).from(chatbotKnowledgeChunk).where(and(eq(chatbotKnowledgeChunk.documentId, d.id), isNotNull(chatbotKnowledgeChunk.embedding))),
    ]);
    return { ...d, chunkCount: chunkRow[0]?.value ?? 0, embeddedChunks: embeddedRow[0]?.value ?? 0 };
};
const truncate = (s, max) => {
    const t = s.replaceAll(/\s+/g, " ").trim();
    return t.length <= max ? t : t.slice(0, max);
};
const safeName = (id, original) => {
    const name = (original ?? "doc").replaceAll(/[^a-zA-Z0-9._-]/g, "_");
    return `${id}_${name}`;
};
const storedFilePath = (id, fileName) => join(uploadDir(), safeName(id, fileName));
const buildChunks = async (documentId, text) => {
    await db.delete(chatbotKnowledgeChunk).where(eq(chatbotKnowledgeChunk.documentId, documentId));
    const chunks = chunkText(text);
    if (chunks.length > 0) {
        const rows = await db.insert(chatbotKnowledgeChunk).values(chunks.map((content, chunkIndex) => ({ documentId, chunkIndex, content }))).returning({ id: chatbotKnowledgeChunk.id, content: chatbotKnowledgeChunk.content });
        // Embed neu co khoa AI
        if (provider.isConfigured()) {
            const contents = rows.map((r) => r.content);
            const vectors = await provider.embedBatch(contents);
            for (let i = 0; i < rows.length; i++) {
                const v = vectors[i];
                if (v) {
                    await db.update(chatbotKnowledgeChunk)
                        .set({ embedding: v, embeddingModel: provider.configuredEmbedModel(), embeddedAt: new Date() })
                        .where(eq(chatbotKnowledgeChunk.id, rows[i].id));
                }
            }
        }
    }
};
/** Nap tai lieu tu van ban nhap tren giao dien (tab Tai lieu). */
export const ingestText = async (title, category, keywords, content, enabled) => {
    const [doc] = await db
        .insert(chatbotKnowledge)
        .values({ title, category, keywords, content, enabled, status: "READY" })
        .returning();
    await buildChunks(doc.id, content);
    return toDoc(doc);
};
/** Nap tai lieu tu file admin tai len (PDF/DOCX/TXT/MD, <= 10 MB - gioi han o route). */
export const ingestFile = async (fileName, buffer, title, category, keywords) => {
    const [doc] = await db
        .insert(chatbotKnowledge)
        .values({
        title: title ?? fileName,
        category,
        keywords,
        content: "",
        enabled: true,
        status: "PENDING",
        fileName,
        fileSize: buffer.length,
    })
        .returning();
    // Luu file goc de reingest sau nay khong phai tai len lai.
    writeFileSync(storedFilePath(doc.id, fileName), buffer);
    let text = "";
    try {
        text = await parseDocument(fileName, buffer);
    }
    catch {
        await db
            .update(chatbotKnowledge)
            .set({ status: "FAILED" })
            .where(eq(chatbotKnowledge.id, doc.id));
        throw new Error("Không đọc được nội dung file. Chỉ chấp nhận PDF, DOCX, TXT, MD.");
    }
    await db
        .update(chatbotKnowledge)
        .set({ content: truncate(text, 4000), status: provider.isConfigured() ? "EMBEDDING" : "READY" })
        .where(eq(chatbotKnowledge.id, doc.id));
    await buildChunks(doc.id, text);
    await db
        .update(chatbotKnowledge)
        .set({ status: "READY" })
        .where(eq(chatbotKnowledge.id, doc.id));
    return toDoc({ ...doc, content: truncate(text, 4000), status: "READY" });
};
/** Tao lai chunk tu noi dung hien tai (khi sua bang chu). */
export const reingestDocument = async (documentId) => {
    const doc = await db.query.chatbotKnowledge.findFirst({ where: eq(chatbotKnowledge.id, documentId) });
    if (!doc)
        throw new Error("Không tìm thấy tài liệu");
    let text = "";
    if (doc.fileName) {
        try {
            const { readFileSync } = await import("node:fs");
            const buffer = readFileSync(storedFilePath(documentId, doc.fileName));
            text = await parseDocument(doc.fileName, buffer);
        }
        catch {
            // File khong doc duoc, thu content da luu
            text = doc.content ?? "";
        }
    }
    else {
        text = doc.content ?? "";
    }
    // Cap nhat content da cat (chi de hien thi, khong anh huong chunk)
    if (text.trim()) {
        await db
            .update(chatbotKnowledge)
            .set({ content: truncate(text, 4000) })
            .where(eq(chatbotKnowledge.id, documentId));
    }
    if (!text.trim()) {
        await db
            .update(chatbotKnowledge)
            .set({ status: "FAILED" })
            .where(eq(chatbotKnowledge.id, documentId));
        throw new Error("Tài liệu rỗng, không nạp được.");
    }
    await buildChunks(documentId, text);
    const [updated] = await db
        .update(chatbotKnowledge)
        .set({ status: "READY" })
        .where(eq(chatbotKnowledge.id, documentId))
        .returning();
    return toDoc(updated);
};
/** Cap nhat thong tin tai lieu; tai lieu co file goc chi doi metadata, khong ghi de noi dung. */
export const updateDocument = async (documentId, patch) => {
    const doc = await db.query.chatbotKnowledge.findFirst({
        where: eq(chatbotKnowledge.id, documentId),
        columns: { id: true, fileName: true },
    });
    if (!doc)
        throw new Error("Không tìm thấy tài liệu");
    await db
        .update(chatbotKnowledge)
        .set({
        title: patch.title,
        category: patch.category,
        keywords: patch.keywords,
        enabled: patch.enabled,
        ...(doc.fileName ? {} : { content: patch.content }),
    })
        .where(eq(chatbotKnowledge.id, documentId));
    // Co file goc thi noi dung khong doi, khong can chia lai chunk; nut Cap nhat lo viec do.
    if (doc.fileName)
        return toDoc(await db.query.chatbotKnowledge.findFirst({ where: eq(chatbotKnowledge.id, documentId) }));
    // Khong co file: noi dung co the da doi nen chia doan lai.
    return reingestDocument(documentId);
};
export const deleteDocument = async (documentId) => {
    await db.delete(chatbotKnowledgeChunk).where(eq(chatbotKnowledgeChunk.documentId, documentId));
    const doc = await db.query.chatbotKnowledge.findFirst({ where: eq(chatbotKnowledge.id, documentId) });
    if (doc?.fileName) {
        try {
            unlinkSync(storedFilePath(documentId, doc.fileName));
        }
        catch {
            // File goc khong con thi bo qua. chunks va ban ghi da xoa la du.
        }
    }
    await db.delete(chatbotKnowledge).where(eq(chatbotKnowledge.id, documentId));
};
export const listDocuments = async () => {
    const docs = await db.query.chatbotKnowledge.findMany({ orderBy: [asc(chatbotKnowledge.id)] });
    return Promise.all(docs.map(toDoc));
};
export const documentStats = async () => {
    const docs = await db.query.chatbotKnowledge.findMany({ columns: { status: true } });
    const chunkRows = await db.select({ value: count() }).from(chatbotKnowledgeChunk);
    const totalChunks = chunkRows[0]?.value ?? 0;
    const embeddedRows = await db.select({ value: count() }).from(chatbotKnowledgeChunk).where(isNotNull(chatbotKnowledgeChunk.embedding));
    const embeddedChunks = embeddedRows[0]?.value ?? 0;
    const ready = docs.filter((d) => d.status === "READY").length;
    const failed = docs.filter((d) => d.status === "FAILED").length;
    return { totalDocuments: docs.length, totalChunks, embeddedChunks, ready, failed };
};
export const embedDocument = async (documentId) => {
    const chunks = await db.query.chatbotKnowledgeChunk.findMany({
        where: eq(chatbotKnowledgeChunk.documentId, documentId),
    });
    let embedded = 0;
    let failed = 0;
    const batchSize = 16;
    for (let i = 0; i < chunks.length; i += batchSize) {
        const batch = chunks.slice(i, i + batchSize);
        const vectors = await provider.embedBatch(batch.map((c) => c.content));
        for (let j = 0; j < batch.length; j++) {
            const v = vectors[j];
            if (v) {
                await db.update(chatbotKnowledgeChunk)
                    .set({ embedding: v, embeddingModel: provider.configuredEmbedModel(), embeddedAt: new Date() })
                    .where(eq(chatbotKnowledgeChunk.id, batch[j].id));
                embedded++;
            }
            else {
                failed++;
            }
        }
    }
    return { embedded, failed };
};
export const embedMissing = async () => {
    const chunks = await db.query.chatbotKnowledgeChunk.findMany({
        where: isNull(chatbotKnowledgeChunk.embedding),
    });
    let embedded = 0;
    let failed = 0;
    const batchSize = 16;
    for (let i = 0; i < chunks.length; i += batchSize) {
        const batch = chunks.slice(i, i + batchSize);
        const vectors = await provider.embedBatch(batch.map((c) => c.content));
        for (let j = 0; j < batch.length; j++) {
            const v = vectors[j];
            if (v) {
                await db.update(chatbotKnowledgeChunk)
                    .set({ embedding: v, embeddingModel: provider.configuredEmbedModel(), embeddedAt: new Date() })
                    .where(eq(chatbotKnowledgeChunk.id, batch[j].id));
                embedded++;
            }
            else {
                failed++;
            }
        }
    }
    return { embedded, failed };
};
export const searchPreview = async (question, topK) => {
    const chunks = await searchChunks(question, topK);
    return chunks.map((c) => ({
        documentId: c.chunk.documentId,
        title: c.document?.title ?? null,
        chunkIndex: c.chunk.chunkIndex,
        score: c.score,
        content: c.chunk.content,
    }));
};
export const listChunks = async (documentId) => {
    const rows = await db.query.chatbotKnowledgeChunk.findMany({
        where: eq(chatbotKnowledgeChunk.documentId, documentId),
        orderBy: [asc(chatbotKnowledgeChunk.chunkIndex)],
    });
    return rows.map((r) => ({ id: r.id, chunkIndex: r.chunkIndex ?? 0, content: r.content }));
};
/** Hash noi dung - danh cho bao cao/doi soat neu can; hien chua hien thi tren UI. */ 
