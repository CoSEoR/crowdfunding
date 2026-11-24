import { Router } from 'express';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Слишком много попыток. Повторите позже.',
    },
  },
});

const USERNAME_MIN_LENGTH = 3;
const DISPLAY_NAME_MAX_LENGTH = 50;

const registerSchema = z.object({
  email: z.string().trim().email('Некорректный email').max(255, 'Email не должен превышать 255 символов'),
  username: z
    .string()
    .trim()
    .min(USERNAME_MIN_LENGTH, `Username должен содержать минимум ${USERNAME_MIN_LENGTH} символа`)
    .max(40, 'Username не должен превышать 40 символов')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username может содержать только латинские буквы, цифры и _'),
  displayName: z
    .string()
    .trim()
    .min(1)
    .max(DISPLAY_NAME_MAX_LENGTH, `Отображаемое имя не должно превышать ${DISPLAY_NAME_MAX_LENGTH} символов`)
    .optional(),
  password: z.string().min(8, 'Пароль должен содержать минимум 8 символов').max(128),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Введите email или username'),
  password: z.string().min(1, 'Введите пароль'),
});

authRouter.get(
  '/username-available',
  asyncHandler(async (req, res) => {
    const raw = typeof req.query.username === 'string' ? req.query.username.trim() : '';
    const username = raw.toLowerCase();

    if (username.length < USERNAME_MIN_LENGTH) {
      res.json({
        available: false,
        reason: 'too_short',
        message: `Не менее ${USERNAME_MIN_LENGTH} символов`,
      });
      return;
    }
    if (username.length > 40 || !/^[a-z0-9_]+$/.test(username)) {
      res.json({
        available: false,
        reason: 'invalid',
        message: 'Только латинские буквы, цифры и _ (до 40 символов)',
      });
      return;
    }

    const existing = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });

    res.json(
      existing
        ? { available: false, reason: 'taken', message: 'Занят' }
        : { available: true, reason: null, message: 'Доступен' },
    );
  }),
);

authRouter.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message || 'Некорректные данные регистрации';
      throw new AppError(400, 'VALIDATION_ERROR', firstMsg, parsed.error.flatten());
    }

    const email = parsed.data.email.toLowerCase();
    const username = parsed.data.username.toLowerCase();
    const displayName = parsed.data.displayName?.trim() || null;

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
      select: { email: true, username: true },
    });

    if (existing) {
      if (existing.email === email) {
        throw new AppError(409, 'EMAIL_TAKEN', 'Пользователь с таким email уже существует');
      }
      throw new AppError(409, 'USERNAME_TAKEN', 'Этот username уже занят');
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const userRole = await prisma.role.findUnique({ where: { code: 'user' } });
    if (!userRole) {
      throw new AppError(500, 'ROLE_MISSING', 'Базовая роль user не найдена в БД');
    }

    const user = await prisma.user.create({
      data: {
        email,
        username,
        displayName,
        passwordHash,
        settings: { create: {} },
        roles: {
          create: { roleId: userRole.id },
        },
      },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        avatarPath: true,
        isBanned: true,
        roles: { select: { role: { select: { code: true } } } },
      },
    });

    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((err) => {
        if (err) return reject(err);
        req.session.userId = user.id;
        req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
      });
    });

    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        avatarPath: user.avatarPath,
        isBanned: user.isBanned,
        roles: user.roles.map((r) => r.role.code),
      },
    });
  }),
);

authRouter.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Некорректные данные входа', parsed.error.flatten());
    }

    const identifier = parsed.data.identifier.toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { username: identifier }],
      },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        avatarPath: true,
        passwordHash: true,
        isBanned: true,
        roles: { select: { role: { select: { code: true } } } },
      },
    });

    if (!user || !user.passwordHash) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Неверный логин или пароль');
    }

    const isValid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!isValid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Неверный логин или пароль');
    }

    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((err) => {
        if (err) return reject(err);
        req.session.userId = user.id;
        req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
      });
    });

    res.json({
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        avatarPath: user.avatarPath,
        isBanned: user.isBanned,
        roles: user.roles.map((r) => r.role.code),
      },
    });
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    await new Promise<void>((resolve, reject) => {
      req.session.destroy((err) => {
        if (err) return reject(err);
        resolve();
      });
    });
    res.clearCookie('crowdfunding.sid');
    res.json({ ok: true });
  }),
);

authRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    if (!req.currentUser) {
      res.json({ user: null });
      return;
    }

    const settings = await prisma.userSettings.findUnique({
      where: { userId: req.currentUser.id },
    });

    res.json({
      user: req.currentUser,
      settings,
    });
  }),
);
