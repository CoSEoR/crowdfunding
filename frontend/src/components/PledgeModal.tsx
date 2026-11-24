import { useEffect, useState } from 'react';
import { CreditCard, Lock, User, X } from 'lucide-react';
import type { ProjectDetail } from '@/hooks/useProjects';
import { useCreatePledge } from '@/hooks/useProjects';
import { ApiError } from '@/lib/api';
import { generateUUID, getThumbUrl } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormattedNumberInput } from '@/components/ui/formatted-number-input';
import { ProjectCard } from '@/components/ProjectCard';

const PRESETS = ['100', '500', '1000', '5000'];

const CARD_DIGITS_MAX = 16;
const EXPIRY_MAX_LENGTH = 5; // MM/YY
const CVC_MAX_LENGTH = 3;

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, CARD_DIGITS_MAX);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

function validateCard(card: { number: string; expiry: string; cvc: string }): string | null {
  const digits = card.number.replace(/\D/g, '');
  if (digits.length !== CARD_DIGITS_MAX || !passesLuhn(digits)) {
    return 'Некорректный формат номера карты';
  }

  const match = /^(\d{2})\/(\d{2})$/.exec(card.expiry);
  if (!match) return 'Некорректный формат срока действия карты (ММ/ГГ)';
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return 'Некорректный месяц срока действия карты';
  const now = new Date();
  const expiresAt = new Date(year, month, 1);
  if (expiresAt <= now) return 'Срок действия карты истёк';

  if (!/^\d{3}$/.test(card.cvc)) return 'Некорректный формат CVC/CVV (3 цифры)';

  return null;
}

export function PledgeModal({
  project,
  isGuest,
  onClose,
  onSuccess,
}: {
  project: ProjectDetail;
  isGuest: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const pledgeMutation = useCreatePledge(project.id, project.slug);

  const [amount, setAmount] = useState('500');
  const [guestEmail, setGuestEmail] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateUUID());

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pledgeMutation.isPending) onClose();
    };
    window.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, pledgeMutation.isPending]);

  const authorName = project.author.displayName || project.author.username;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 50 || numericAmount > 10_000_000) {
      setError('Сумма поддержки должна быть от 50 до 10 000 000 ₽');
      return;
    }

    if (isGuest && !/^\S+@\S+\.\S+$/.test(guestEmail.trim())) {
      setError('Укажите корректный email');
      return;
    }

    const cardError = validateCard({ number: cardNumber, expiry, cvc });
    if (cardError) {
      setError(cardError);
      return;
    }

    try {
      await pledgeMutation.mutateAsync({
        amount: numericAmount,
        idempotencyKey,
        ...(isGuest ? { guestEmail: guestEmail.trim() } : {}),
      });
      setCardNumber('');
      setExpiry('');
      setCvc('');
      setIdempotencyKey(generateUUID());
      onSuccess('Демонстрационная поддержка успешно оформлена!');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не удалось оформить поддержку');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={() => {
        if (!pledgeMutation.isPending) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border bg-card p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={pledgeMutation.isPending}
          className="absolute right-3 top-3 rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          title="Закрыть (Esc)"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid gap-6 md:grid-cols-[260px_1fr]">
          <div className="hidden md:block">
            <ProjectCard project={project} compact />
          </div>

          <div className="min-w-0 space-y-4">
            <div className="pr-8">
              <h2 className="text-xl font-bold leading-tight">{project.title}</h2>
              <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground md:hidden">
                {project.author.avatarPath ? (
                  <img
                    src={getThumbUrl(project.author.avatarPath)}
                    alt=""
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted">
                    <User className="h-3.5 w-3.5" />
                  </span>
                )}
                <span>{authorName}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Демонстрационная поддержка: реальные платежи не выполняются.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="pledge-amount">
                  Сумма (₽, от 50)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      size="sm"
                      variant={amount === preset ? 'default' : 'outline'}
                      onClick={() => setAmount(preset)}
                    >
                      {Number(preset).toLocaleString('ru-RU')} ₽
                    </Button>
                  ))}
                </div>
                <FormattedNumberInput
                  id="pledge-amount"
                  min={50}
                  max={10_000_000}
                  step={50}
                  value={amount}
                  onValueChange={setAmount}
                />
              </div>

              {isGuest && (
                <div className="space-y-1.5">
                  <label className="text-sm font-medium" htmlFor="pledge-email">
                    Email
                  </label>
                  <Input
                    id="pledge-email"
                    type="email"
                    maxLength={255}
                    placeholder="guest@example.com"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                  />
                </div>
              )}

              <fieldset className="space-y-3 rounded-lg border p-3">
                <legend className="flex items-center gap-1.5 px-1 text-sm font-medium">
                  <CreditCard className="h-4 w-4" /> Данные карты
                </legend>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium" htmlFor="card-number">
                    Номер карты
                  </label>
                  <Input
                    id="card-number"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="0000 0000 0000 0000"
                    maxLength={CARD_DIGITS_MAX + 3}
                    value={cardNumber}
                    onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium" htmlFor="card-expiry">
                      Срок действия
                    </label>
                    <Input
                      id="card-expiry"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="ММ/ГГ"
                      maxLength={EXPIRY_MAX_LENGTH}
                      value={expiry}
                      onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium" htmlFor="card-cvc">
                      CVC/CVV
                    </label>
                    <Input
                      id="card-cvc"
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="000"
                      maxLength={CVC_MAX_LENGTH}
                      value={cvc}
                      onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, CVC_MAX_LENGTH))}
                    />
                  </div>
                </div>

                <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                  <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                  Данные карты проверяются только в браузере. Они не отправляются на сервер,
                  не сохраняются в базе данных и не привязываются к вашему аккаунту. Для
                  демонстрации подойдёт, например, номер 4242 4242 4242 4242.
                </p>
              </fieldset>

              {error && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={pledgeMutation.isPending}>
                {pledgeMutation.isPending ? 'Оформление...' : 'Поддержать (демо)'}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
