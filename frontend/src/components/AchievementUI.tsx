import {
  Award,
  Binoculars,
  Check,
  Coins,
  Compass,
  Crown,
  Feather,
  Gift,
  Heart,
  Hourglass,
  Magnet,
  MessageSquare,
  MessagesSquare,
  Rocket,
  TrendingUp,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const ICON_MAP: Record<string, LucideIcon> = {
  Rocket,
  Compass,
  Magnet,
  Crown,
  Feather,
  TrendingUp,
  Coins,
  MessageSquare,
  MessagesSquare,
  Heart,
  Binoculars,
  Gift,
  Zap,
  Hourglass,
  Award,
};

interface TierPalette {
  bg: string;
  border: string;
  text: string;
  track: string;
}

const COLOR_PALETTES: Record<string, Record<number, TierPalette>> = {
  emerald: {
    1: { bg: '#f0fdf4', border: '#bbf7d0', text: '#15803d', track: '#dcfce7' },
    2: { bg: '#ecfdf5', border: '#6ee7b7', text: '#047857', track: '#d1fae5' },
    3: { bg: '#d1fae5', border: '#34d399', text: '#064e3b', track: '#a7f3d0' },
  },
  indigo: {
    1: { bg: '#eef2ff', border: '#c7d2fe', text: '#4338ca', track: '#e0e7ff' },
    2: { bg: '#e0e7ff', border: '#a5b4fc', text: '#3730a3', track: '#c7d2fe' },
    3: { bg: '#c7d2fe', border: '#818cf8', text: '#312e81', track: '#a5b4fc' },
  },
  violet: {
    1: { bg: '#f5f3ff', border: '#ddd6fe', text: '#6d28d9', track: '#ede9fe' },
    2: { bg: '#ede9fe', border: '#c4b5fd', text: '#5b21b6', track: '#ddd6fe' },
    3: { bg: '#ddd6fe', border: '#a78bfa', text: '#4c1d95', track: '#c4b5fd' },
  },
  amber: {
    1: { bg: '#fffbeb', border: '#fde68a', text: '#b45309', track: '#fef3c7' },
    2: { bg: '#fef3c7', border: '#fcd34d', text: '#92400e', track: '#fde68a' },
    3: { bg: '#fde68a', border: '#f59e0b', text: '#78350f', track: '#fcd34d' },
  },
  sky: {
    1: { bg: '#f0f9ff', border: '#bae6fd', text: '#0369a1', track: '#e0f2fe' },
    2: { bg: '#e0f2fe', border: '#7dd3fc', text: '#075985', track: '#bae6fd' },
    3: { bg: '#bae6fd', border: '#38bdf8', text: '#0c4a6e', track: '#7dd3fc' },
  },
  rose: {
    1: { bg: '#fff1f2', border: '#fecdd3', text: '#be123c', track: '#ffe4e6' },
    2: { bg: '#ffe4e6', border: '#fda4af', text: '#9f1239', track: '#fecdd3' },
    3: { bg: '#fecdd3', border: '#fb7185', text: '#881337', track: '#fda4af' },
  },
  teal: {
    1: { bg: '#f0fdfa', border: '#99f6e4', text: '#0f766e', track: '#ccfbf1' },
    2: { bg: '#ccfbf1', border: '#5eead4', text: '#115e59', track: '#99f6e4' },
    3: { bg: '#99f6e4', border: '#2dd4bf', text: '#134e4a', track: '#5eead4' },
  },
  blue: {
    1: { bg: '#eff6ff', border: '#bfdbfe', text: '#1d4ed8', track: '#dbeafe' },
    2: { bg: '#dbeafe', border: '#93c5fd', text: '#1e40af', track: '#bfdbfe' },
    3: { bg: '#bfdbfe', border: '#60a5fa', text: '#1e3a8a', track: '#93c5fd' },
  },
  cyan: {
    1: { bg: '#ecfeff', border: '#a5f3fc', text: '#0e7490', track: '#cffafe' },
    2: { bg: '#cffafe', border: '#67e8f9', text: '#155e75', track: '#a5f3fc' },
    3: { bg: '#a5f3fc', border: '#22d3ee', text: '#164e63', track: '#67e8f9' },
  },
  red: {
    1: { bg: '#fef2f2', border: '#fecaca', text: '#b91c1c', track: '#fee2e2' },
    2: { bg: '#fee2e2', border: '#fca5a5', text: '#991b1b', track: '#fecaca' },
    3: { bg: '#fecaca', border: '#f87171', text: '#7f1d1d', track: '#fca5a5' },
  },
  lime: {
    1: { bg: '#f7fee7', border: '#d9f99d', text: '#4d7c0f', track: '#ecfccb' },
    2: { bg: '#ecfccb', border: '#bef264', text: '#3f6212', track: '#d9f99d' },
    3: { bg: '#d9f99d', border: '#a3e635', text: '#365314', track: '#bef264' },
  },
  purple: {
    1: { bg: '#faf5ff', border: '#e9d5ff', text: '#7e22ce', track: '#f3e8ff' },
    2: { bg: '#f3e8ff', border: '#d8b4fe', text: '#6b21a8', track: '#e9d5ff' },
    3: { bg: '#e9d5ff', border: '#c084fc', text: '#581c87', track: '#d8b4fe' },
  },
  orange: {
    1: { bg: '#fff7ed', border: '#fed7aa', text: '#c2410c', track: '#ffedd5' },
    2: { bg: '#ffedd5', border: '#fdba74', text: '#9a3412', track: '#fed7aa' },
    3: { bg: '#fed7aa', border: '#fb923c', text: '#7c2d12', track: '#fdba74' },
  },
  fuchsia: {
    1: { bg: '#fdf4ff', border: '#f5d0fe', text: '#a21caf', track: '#fae8ff' },
    2: { bg: '#fae8ff', border: '#e879f9', text: '#86198f', track: '#f5d0fe' },
    3: { bg: '#f5d0fe', border: '#d946ef', text: '#701a75', track: '#f0abfc' },
  },
};

export function getAchievementPalette(colorKey: string, tier: number): TierPalette {
  const family = COLOR_PALETTES[colorKey] ?? COLOR_PALETTES.emerald;
  return family[tier] ?? family[2] ?? family[1];
}

export function AchievementIcon({
  iconName,
  className,
}: {
  iconName: string;
  className?: string;
}) {
  const Icon = ICON_MAP[iconName] ?? Award;
  return <Icon className={className} />;
}

export function AchievementPill({
  title,
  iconName,
  colorKey,
  tier,
  description,
}: {
  title: string;
  iconName: string;
  colorKey: string;
  tier: number;
  description?: string;
}) {
  const palette = getAchievementPalette(colorKey, tier);
  return (
    <span
      title={description}
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
        color: palette.text,
      }}
    >
      <AchievementIcon iconName={iconName} className="h-3.5 w-3.5 shrink-0" />
      <span>{title}</span>
    </span>
  );
}

export function AchievementGridCard({
  title,
  description,
  iconName,
  colorKey,
  tier,
  awarded,
  awardedAt,
  progressPercent,
  showProgress = true,
  isCabinet = false,
  inShowcase = false,
  canSelectShowcase = false,
  onToggleShowcase,
}: {
  title: string;
  description: string;
  iconName: string;
  colorKey: string;
  tier: number;
  awarded: boolean;
  awardedAt?: string | null;
  progressPercent: number;
  showProgress?: boolean;
  isCabinet?: boolean;
  inShowcase?: boolean;
  canSelectShowcase?: boolean;
  onToggleShowcase?: () => void;
}) {
  const palette = getAchievementPalette(colorKey, tier);
  const clampedPct = Math.min(100, Math.max(0, progressPercent));

  return (
    <div
      className={`flex flex-col items-center justify-between rounded-xl border p-4 text-center transition-opacity ${
        isCabinet && !awarded ? 'opacity-75' : ''
      }`}
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
      }}
    >
      <div className="flex w-full flex-col items-center gap-2">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-full border bg-white/80" style={{ borderColor: palette.border, color: palette.text }}>
          <AchievementIcon iconName={iconName} className="h-6 w-6" />
          {isCabinet && awarded && (
            <span
              className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-neutral-300 bg-white shadow-sm"
              title="Получено"
            >
              <Check className="h-3 w-3 stroke-[3] text-black" />
            </span>
          )}
        </div>

        <div className="text-sm font-bold leading-tight" style={{ color: palette.text }}>
          {title}
        </div>

        <p className="text-xs leading-snug text-muted-foreground">{description}</p>
      </div>

      <div className="mt-3 w-full space-y-1.5">
        {showProgress && (
          <>
            <div
              className="h-2 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: palette.track }}
            >
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${clampedPct}%`,
                  backgroundColor: palette.text,
                }}
              />
            </div>
            <div className="text-[11px] font-semibold" style={{ color: palette.text }}>
              {clampedPct}%
            </div>
          </>
        )}

        {isCabinet && awarded && awardedAt && (
          <div className="text-[11px] text-muted-foreground">
            Получено: {new Date(awardedAt).toLocaleDateString('ru-RU')}
          </div>
        )}

        {isCabinet && awarded && onToggleShowcase && (
          <Button
            type="button"
            size="sm"
            variant={inShowcase ? 'default' : 'outline'}
            className="mt-1 h-7 w-full text-xs"
            disabled={!inShowcase && !canSelectShowcase}
            onClick={onToggleShowcase}
          >
            {inShowcase ? 'На витрине' : 'На витрину'}
          </Button>
        )}
      </div>
    </div>
  );
}
