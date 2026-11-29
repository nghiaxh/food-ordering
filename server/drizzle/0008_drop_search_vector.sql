-- Bo tsvector: RAG chi dung pgvector, cot nay khong con code su dung.
DROP INDEX IF EXISTS "chatbot_knowledge_chunk_search_vector_idx";
ALTER TABLE "chatbot_knowledge_chunk" DROP COLUMN IF EXISTS "search_vector";
