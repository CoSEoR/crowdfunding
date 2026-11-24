export function FieldLabelWithCounter({
  label,
  htmlFor,
  currentLength,
  maxLength,
}: {
  label: string;
  htmlFor?: string;
  currentLength: number;
  maxLength: number;
}) {
  const over = currentLength > maxLength;
  return (
    <div className="flex items-center justify-between gap-2">
      <label className="text-sm font-medium" htmlFor={htmlFor}>
        {label}
      </label>
      <span
        className={`text-xs tabular-nums ${
          over ? 'font-semibold text-destructive' : 'text-muted-foreground'
        }`}
      >
        {currentLength}/{maxLength}
      </span>
    </div>
  );
}
