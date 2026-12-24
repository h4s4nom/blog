-- CreateIndex
CREATE INDEX "articles_search_vector_idx" ON "articles" USING GIN ("searchVector" tsvector_ops);
