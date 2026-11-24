-- AlterTable
ALTER TABLE "media_files" ADD COLUMN     "thumb_path" VARCHAR(500);

-- AlterTable
ALTER TABLE "project_images" ADD COLUMN     "media_type" VARCHAR(20) NOT NULL DEFAULT 'image';
