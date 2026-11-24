import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import pg from 'pg';
import multer from 'multer';
import path from 'node:path';
import { prisma } from './lib/prisma.js';
import { AppError } from './lib/errors.js';
import { loadCurrentUser } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { filesRouter } from './routes/files.js';
import { projectsRouter } from './routes/projects.js';
import { draftsRouter } from './routes/drafts.js';
import { pledgesRouter } from './routes/pledges.js';
import { rewardsRouter } from './routes/rewards.js';
import { blogRouter } from './routes/blog.js';
import { commentsRouter } from './routes/comments.js';
import { socialRouter } from './routes/social.js';
import { achievementsRouter } from './routes/achievements.js';
import { notificationsRouter } from './routes/notifications.js';
import { moderationRouter } from './routes/moderation.js';
import { startFundingCron } from './jobs/fundingCron.js';

const PgSession = connectPgSimple(session);
const pgPool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev_crowdfunding_session_secret';

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
app.use(
  cors({
    origin: FRONTEND_URL,
    credentials: true,
  }),
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    store: new PgSession({
      pool: pgPool,
      tableName: 'session',
      createTableIfMissing: false,
    }),
    name: 'crowdfunding.sid',
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 24 * 14, // 14 days
    },
  }),
);

app.use(loadCurrentUser);

app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    maxAge: '30d',
    immutable: true,
  }),
);

app.get('/api/health', async (_req: Request, res: Response) => {
  let dbStatus = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = 'connected';
  } catch {
    dbStatus = 'error';
  }

  res.json({
    status: 'ok',
    db: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/files', filesRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/project-drafts', draftsRouter);
app.use('/api', pledgesRouter);
app.use('/api', rewardsRouter);
app.use('/api', blogRouter);
app.use('/api', commentsRouter);
app.use('/api', socialRouter);
app.use('/api/achievements', achievementsRouter);
app.use('/api', notificationsRouter);
app.use('/api', moderationRouter);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: {
          code: 'FILE_TOO_LARGE',
          message: 'Файл слишком большой. Максимальный размер изображения — 10 МБ.',
        },
      });
      return;
    }
    res.status(400).json({
      error: { code: 'UPLOAD_ERROR', message: 'Не удалось загрузить файл' },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  console.error(err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Внутренняя ошибка сервера',
    },
  });
});

startFundingCron();

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
