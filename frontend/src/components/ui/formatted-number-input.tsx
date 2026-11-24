import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

function formatWithSpaces(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function FormattedNumberInput({
  id,
  value,
  onValueChange,
  step = 1,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  placeholder,
  disabled = false,
  className,
}: {
  id?: string;
  value: string;
  onValueChange: (digits: string) => void;
  step?: number;
  min?: number;
  max?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const adjust = (delta: number) => {
    if (disabled) return;
    const current = Number(value.replace(/\D/g, '')) || 0;
    const next = Math.min(max, Math.max(min, current + delta));
    onValueChange(String(next));
  };

  return (
    <div className={cn('relative flex items-center', className)}>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        disabled={disabled}
        placeholder={placeholder}
        value={formatWithSpaces(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          onValueChange(digits);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            adjust(step);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            adjust(-step);
          }
        }}
        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 pr-7 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      />
      {!disabled && (
        <div className="absolute right-1 flex flex-col">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => adjust(step)}
            className="flex h-3.5 w-5 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Увеличить"
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => adjust(-step)}
            className="flex h-3.5 w-5 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Уменьшить"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}
