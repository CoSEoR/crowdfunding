import { useEffect, useState } from 'react';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useCheckUsername } from '@/hooks/useAuth';
import { ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldLabelWithCounter } from '@/components/ui/char-counter';

const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 40;
const DISPLAY_NAME_MAX_LENGTH = 50;

const step1Schema = z.object({
  email: z.string().trim().email('Введите корректный email').max(255),
  password: z.string().min(8, 'Минимум 8 символов').max(128, 'Максимум 128 символов'),
});

type UsernameState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'available' }
  | { status: 'error'; message: string };

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const checkUsername = useCheckUsername();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [step1Errors, setStep1Errors] = useState<{
    email?: string;
    password?: string;
    consent?: string;
  }>({});

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameState, setUsernameState] = useState<UsernameState>({ status: 'idle' });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Real-time username availability check (debounced)
  useEffect(() => {
    const value = username.trim();
    if (!value) {
      setUsernameState({ status: 'idle' });
      return;
    }
    if (value.length < USERNAME_MIN_LENGTH) {
      setUsernameState({
        status: 'error',
        message: `Не менее ${USERNAME_MIN_LENGTH} символов`,
      });
      return;
    }
    if (value.length > USERNAME_MAX_LENGTH) {
      setUsernameState({
        status: 'error',
        message: `Не более ${USERNAME_MAX_LENGTH} символов`,
      });
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(value)) {
      setUsernameState({
        status: 'error',
        message: 'Только латинские буквы, цифры и _',
      });
      return;
    }

    setUsernameState({ status: 'checking' });
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await checkUsername.mutateAsync(value);
        if (cancelled) return;
        setUsernameState(
          res.available
            ? { status: 'available' }
            : { status: 'error', message: res.message === 'Занят' ? 'Занят' : res.message },
        );
      } catch {
        if (!cancelled) {
          setUsernameState({ status: 'error', message: 'Не удалось проверить username' });
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = step1Schema.safeParse({ email, password });
    const errors: typeof step1Errors = {};

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as 'email' | 'password';
        if (!errors[key]) errors[key] = issue.message;
      }
    }
    if (!consent) {
      errors.consent = 'Необходимо дать согласие, чтобы продолжить';
    }

    setStep1Errors(errors);
    if (Object.keys(errors).length > 0) return;

    setFormError(null);
    setStep(2);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (displayName.trim().length > DISPLAY_NAME_MAX_LENGTH) {
      setFormError(`Отображаемое имя не должно превышать ${DISPLAY_NAME_MAX_LENGTH} символов`);
      return;
    }
    if (username.trim().length > USERNAME_MAX_LENGTH) {
      setFormError(`Username не должен превышать ${USERNAME_MAX_LENGTH} символов`);
      return;
    }
    if (usernameState.status !== 'available') {
      setFormError('Выберите доступный username');
      return;
    }

    setSubmitting(true);
    try {
      await registerUser.mutateAsync({
        email: email.trim(),
        username: username.trim(),
        displayName: displayName.trim() || undefined,
        password,
      });
      // Session is created by the server; the user is signed in automatically
      navigate('/cabinet');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'EMAIL_TAKEN') {
          setStep1Errors({ email: err.message });
          setStep(1);
        } else if (err.code === 'USERNAME_TAKEN') {
          setUsernameState({ status: 'error', message: 'Занят' });
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError('Не удалось завершить регистрацию');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Регистрация</CardTitle>
          <CardDescription>
            Шаг {step} из 2 ·{' '}
            {step === 1 ? 'Учётные данные' : 'Профиль'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 1 ? (
            <form onSubmit={handleNext} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label className="text-sm font-medium" htmlFor="email">
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  placeholder="user@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {step1Errors.email && (
                  <p className="text-xs text-destructive">{step1Errors.email}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium" htmlFor="password">
                  Пароль
                </label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Минимум 8 символов"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {step1Errors.password && (
                  <p className="text-xs text-destructive">{step1Errors.password}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  <span>
                    Я ознакомлен с{' '}
                    <a
                      href="#"
                      onClick={(e) => e.preventDefault()}
                      className="font-medium text-primary underline"
                    >
                      политикой конфиденциальности
                    </a>{' '}
                    и даю согласие на{' '}
                    <a
                      href="#"
                      onClick={(e) => e.preventDefault()}
                      className="font-medium text-primary underline"
                    >
                      обработку персональных данных
                    </a>
                  </span>
                </label>
                {step1Errors.consent && (
                  <p className="text-xs text-destructive">{step1Errors.consent}</p>
                )}
              </div>

              <Button type="submit" className="w-full">
                Далее
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                Уже есть аккаунт?{' '}
                <Link to="/login" className="font-medium text-primary underline">
                  Войти
                </Link>
              </p>
            </form>
          ) : (
            <form onSubmit={handleCreate} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <FieldLabelWithCounter
                  label="Отображаемое имя (необязательно)"
                  htmlFor="displayName"
                  currentLength={displayName.length}
                  maxLength={DISPLAY_NAME_MAX_LENGTH}
                />
                <Input
                  id="displayName"
                  placeholder="Иван Иванов"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <FieldLabelWithCounter
                  label="Username"
                  htmlFor="username"
                  currentLength={username.length}
                  maxLength={USERNAME_MAX_LENGTH}
                />
                <Input
                  id="username"
                  placeholder="ivan_ivanov"
                  autoComplete="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
                {usernameState.status === 'checking' && (
                  <p className="text-xs text-muted-foreground">Проверка...</p>
                )}
                {usernameState.status === 'available' && (
                  <p className="text-xs font-medium text-green-600">Доступен</p>
                )}
                {usernameState.status === 'error' && (
                  <p className="text-xs font-medium text-destructive">{usernameState.message}</p>
                )}
              </div>

              {formError && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                  {formError}
                </div>
              )}

              <div className="space-y-2">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={submitting}
                >
                  {submitting ? 'Создание...' : 'Создать аккаунт'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={submitting}
                  onClick={() => setStep(1)}
                >
                  Назад
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
