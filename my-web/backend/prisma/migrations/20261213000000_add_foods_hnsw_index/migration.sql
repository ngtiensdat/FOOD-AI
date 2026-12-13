-- HNSW yêu cầu cột vector có số chiều cố định (text-embedding-3-small: 1536)
ALTER TABLE "foods" ALTER COLUMN "embedding" TYPE vector(1536);

CREATE INDEX IF NOT EXISTS idx_foods_embedding ON foods USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
