import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ConfirmOptions {
  title?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

interface PromptOptions {
  title?: string;
  placeholder?: string;
  defaultValue?: string;
  minLength?: number;
  confirmText?: string;
  cancelText?: string;
}

type ActiveDialog =
  | {
      kind: 'alert';
      title: string;
      message: string;
      resolve: () => void;
    }
  | {
      kind: 'confirm';
      title: string;
      message: string;
      confirmText: string;
      cancelText: string;
      destructive: boolean;
      resolve: (value: boolean) => void;
    }
  | {
      kind: 'prompt';
      title: string;
      message: string;
      placeholder: string;
      minLength: number;
      confirmText: string;
      cancelText: string;
      resolve: (value: string | null) => void;
    };

interface DialogContextValue {
  alert: (message: string, title?: string) => Promise<void>;
  confirm: (message: string, options?: ConfirmOptions) => Promise<boolean>;
  prompt: (message: string, options?: PromptOptions) => Promise<string | null>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  const [promptValue, setPromptValue] = useState('');
  const [promptError, setPromptError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const alert = useCallback((message: string, title = 'Уведомление') => {
    return new Promise<void>((resolve) => {
      setDialog({ kind: 'alert', title, message, resolve });
    });
  }, []);

  const confirm = useCallback((message: string, options?: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setDialog({
        kind: 'confirm',
        title: options?.title ?? 'Подтверждение',
        message,
        confirmText: options?.confirmText ?? 'Подтвердить',
        cancelText: options?.cancelText ?? 'Отмена',
        destructive: Boolean(options?.destructive),
        resolve,
      });
    });
  }, []);

  const prompt = useCallback((message: string, options?: PromptOptions) => {
    setPromptValue(options?.defaultValue ?? '');
    setPromptError(null);
    return new Promise<string | null>((resolve) => {
      setDialog({
        kind: 'prompt',
        title: options?.title ?? 'Ввод данных',
        message,
        placeholder: options?.placeholder ?? '',
        minLength: options?.minLength ?? 1,
        confirmText: options?.confirmText ?? 'Отправить',
        cancelText: options?.cancelText ?? 'Отмена',
        resolve,
      });
    });
  }, []);

  const handleClose = useCallback(() => {
    if (!dialog) return;
    if (dialog.kind === 'alert') dialog.resolve();
    else if (dialog.kind === 'confirm') dialog.resolve(false);
    else dialog.resolve(null);
    setDialog(null);
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (dialog.kind === 'prompt') {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [dialog, handleClose]);

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialog || dialog.kind !== 'prompt') return;
    const trimmed = promptValue.trim();
    if (trimmed.length < dialog.minLength) {
      setPromptError('Пожалуйста, заполните поле');
      return;
    }
    dialog.resolve(trimmed);
    setDialog(null);
  };

  return (
    <DialogContext.Provider value={{ alert, confirm, prompt }}>
      {children}
      {dialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={handleClose}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md rounded-2xl border bg-card p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleClose}
              className="absolute right-3 top-3 rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Закрыть"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="pr-8 text-lg font-semibold">{dialog.title}</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
              {dialog.message}
            </p>

            {dialog.kind === 'alert' && (
              <div className="mt-5 flex justify-end">
                <Button
                  type="button"
                  onClick={() => {
                    dialog.resolve();
                    setDialog(null);
                  }}
                >
                  ОК
                </Button>
              </div>
            )}

            {dialog.kind === 'confirm' && (
              <div className="mt-5 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={handleClose}>
                  {dialog.cancelText}
                </Button>
                <Button
                  type="button"
                  variant={dialog.destructive ? 'destructive' : 'default'}
                  onClick={() => {
                    dialog.resolve(true);
                    setDialog(null);
                  }}
                >
                  {dialog.confirmText}
                </Button>
              </div>
            )}

            {dialog.kind === 'prompt' && (
              <form onSubmit={handlePromptSubmit} className="mt-4 space-y-3">
                <Input
                  ref={inputRef}
                  value={promptValue}
                  onChange={(e) => {
                    setPromptValue(e.target.value);
                    if (promptError) setPromptError(null);
                  }}
                  placeholder={dialog.placeholder}
                />
                {promptError && <p className="text-xs text-destructive">{promptError}</p>}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={handleClose}>
                    {dialog.cancelText}
                  </Button>
                  <Button type="submit">{dialog.confirmText}</Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used inside DialogProvider');
  }
  return ctx;
}
