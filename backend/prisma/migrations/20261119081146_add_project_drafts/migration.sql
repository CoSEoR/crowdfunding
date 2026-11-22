-- CreateTable
CREATE TABLE "project_drafts" (
    "id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "title" VARCHAR(200),
    "short_description" VARCHAR(500),
    "description" TEXT,
    "cover_path" VARCHAR(500),
    "goal_amount" DECIMAL(12,2),
    "deadline" VARCHAR(40),
    "comments_enabled" BOOLEAN NOT NULL DEFAULT true,
    "replies_enabled" BOOLEAN NOT NULL DEFAULT true,
    "images" JSONB NOT NULL DEFAULT '[]',
    "stages" JSONB NOT NULL DEFAULT '[]',
    "faq" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "project_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "project_drafts_author_id_updated_at_idx" ON "project_drafts"("author_id", "updated_at");

-- AddForeignKey
ALTER TABLE "project_drafts" ADD CONSTRAINT "project_drafts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
