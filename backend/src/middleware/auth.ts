import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarPath: string | null;
  isBanned: boolean;
  roles: string[];
}

declare global {
  namespace Express {
    interface Request {
      currentUser?: AuthUser;
    }
  }
}

declare module 'express-session' {
  interface SessionData {
    userId?: string;
  }
}

export async function loadCurrentUser(req: Request, _res: Response, next: NextFunction) {
  const userId = req.session?.userId;
  if (!userId) {
    return next();
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        avatarPath: true,
        isBanned: true,
        roles: {
          select: {
            role: { select: { code: true } },
          },
        },
      },
    });

    if (user) {
      req.currentUser = {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        avatarPath: user.avatarPath,
        isBanned: user.isBanned,
        roles: user.roles.map((r) => r.role.code),
      };
    } else {
      req.session.userId = undefined;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.currentUser) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Требуется авторизация'));
  }
  next();
}

export function requireNotBanned(req: Request, _res: Response, next: NextFunction) {
  if (!req.currentUser) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Требуется авторизация'));
  }
  if (req.currentUser.isBanned) {
    return next(
      new AppError(
        403,
        'USER_BANNED',
        'Ваш аккаунт заблокирован. Это действие недоступно.',
      ),
    );
  }
  next();
}

export function requireRole(...allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Требуется авторизация'));
    }
    const hasRole = req.currentUser.roles.some((r) => allowedRoles.includes(r));
    if (!hasRole) {
      return next(new AppError(403, 'FORBIDDEN', 'Недостаточно прав для выполнения операции'));
    }
    next();
  };
}
