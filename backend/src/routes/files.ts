import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';

export const filesRouter = Router();

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB input limit before WebP compression

const ALLOWED_PURPOSES = new Set([
  'avatar',
  'project_cover',
  'project_image',
  'reward_image',
  'markdown_image',
]);

const ALLOWED_MIME_EXT: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
};

function detectImageType(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 12) return null;

  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: '.png' };
  }

  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }

  const header6 = buf.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return { mime: 'image/gif', ext: '.gif' };
  }

  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }

  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
});

filesRouter.post(
  '/upload',
  requireAuth,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) {
      throw new AppError(400, 'FILE_REQUIRED', 'Файл не передан');
    }

    const purpose = String(req.body?.purpose || 'project_image');
    if (!ALLOWED_PURPOSES.has(purpose)) {
      throw new AppError(400, 'INVALID_PURPOSE', 'Недопустимое назначение файла');
    }

    if (req.currentUser!.isBanned && purpose !== 'avatar') {
      throw new AppError(
        403,
        'USER_BANNED',
        'Заблокированный пользователь не может загружать файлы для проектов и публикаций',
      );
    }

    const detected = detectImageType(file.buffer);
    if (!detected) {
      throw new AppError(
        400,
        'INVALID_FILE_FORMAT',
        'Поддерживаются только изображения PNG, JPEG, WEBP и GIF',
      );
    }

    const allowedExts = ALLOWED_MIME_EXT[detected.mime];
    const origExt = path.extname(file.originalname).toLowerCase();
    if (origExt && !allowedExts.includes(origExt)) {
      throw new AppError(
        400,
        'EXTENSION_MISMATCH',
        'Расширение файла не соответствует его фактическому формату',
      );
    }

    await fs.mkdir(UPLOAD_DIR, { recursive: true });

    const baseId = crypto.randomUUID();
    const fullStoredName = `${baseId}.webp`;
    const thumbStoredName = `${baseId}-thumb.webp`;
    const fullDiskPath = path.join(UPLOAD_DIR, fullStoredName);
    const thumbDiskPath = path.join(UPLOAD_DIR, thumbStoredName);

    const isGif = detected.mime === 'image/gif';

    let fullBuffer: Buffer;
    let thumbBuffer: Buffer;

    if (purpose === 'avatar') {
      fullBuffer = await sharp(file.buffer)
        .rotate()
        .resize(512, 512, { fit: 'cover', withoutEnlargement: true })
        .webp({ quality: 86, effort: 4 })
        .toBuffer();

      thumbBuffer = await sharp(file.buffer)
        .rotate()
        .resize(128, 128, { fit: 'cover' })
        .webp({ quality: 80, effort: 4 })
        .toBuffer();
    } else {
      fullBuffer = await sharp(file.buffer, { animated: isGif })
        .rotate()
        .resize(1920, 1920, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 84, effort: 4 })
        .toBuffer();

      thumbBuffer = await sharp(file.buffer, { animated: isGif })
        .rotate()
        .resize(640, 640, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 78, effort: 4 })
        .toBuffer();
    }

    await Promise.all([
      fs.writeFile(fullDiskPath, fullBuffer),
      fs.writeFile(thumbDiskPath, thumbBuffer),
    ]);

    const publicPath = `/uploads/${fullStoredName}`;
    const publicThumbPath = `/uploads/${thumbStoredName}`;

    const media = await prisma.mediaFile.create({
      data: {
        ownerId: req.currentUser!.id,
        purpose,
        originalName: path.basename(file.originalname).slice(0, 255) || fullStoredName,
        storedName: fullStoredName,
        filePath: publicPath,
        thumbPath: publicThumbPath,
        mimeType: 'image/webp',
        fileSize: BigInt(fullBuffer.length),
      },
    });

    res.status(201).json({
      file: {
        id: media.id,
        purpose: media.purpose,
        filePath: media.filePath,
        thumbPath: media.thumbPath,
        mimeType: media.mimeType,
        fileSize: Number(media.fileSize),
      },
    });
  }),
);

filesRouter.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const media = await prisma.mediaFile.findUnique({ where: { id } });

    if (!media) {
      throw new AppError(404, 'FILE_NOT_FOUND', 'Файл не найден');
    }

    const isStaff = req.currentUser!.roles.some((r) => r === 'admin' || r === 'moderator');
    if (media.ownerId !== req.currentUser!.id && !isStaff) {
      throw new AppError(403, 'FORBIDDEN', 'Нет прав на удаление этого файла');
    }

    const diskPath = path.join(UPLOAD_DIR, media.storedName);
    await fs.unlink(diskPath).catch(() => undefined);

    if (media.thumbPath) {
      const thumbName = path.basename(media.thumbPath);
      await fs.unlink(path.join(UPLOAD_DIR, thumbName)).catch(() => undefined);
    }

    await prisma.mediaFile.delete({ where: { id: media.id } });

    res.json({ ok: true });
  }),
);
