-- AlterTable
ALTER TABLE "achievements" ADD COLUMN     "category" VARCHAR(80) NOT NULL DEFAULT 'general',
ADD COLUMN     "color_key" VARCHAR(40) NOT NULL DEFAULT 'emerald',
ADD COLUMN     "icon_name" VARCHAR(80) NOT NULL DEFAULT 'Award',
ADD COLUMN     "sort_order" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "tier" SMALLINT NOT NULL DEFAULT 1;
