import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function AvatarCropModal({
  file,
  onCancel,
  onSave,
}: {
  file: File;
  onCancel: () => void;
  onSave: (croppedFile: File) => Promise<void>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const [saving, setSaving] = useState(false);

  const SIZE = 280;

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imgEl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, SIZE, SIZE);

    const baseScale = Math.max(SIZE / imgEl.width, SIZE / imgEl.height);
    const scale = baseScale * zoom;
    const drawW = imgEl.width * scale;
    const drawH = imgEl.height * scale;
    const dx = (SIZE - drawW) / 2 + offset.x;
    const dy = (SIZE - drawH) / 2 + offset.y;

    ctx.save();
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 4, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(imgEl, dx, dy, drawW, drawH);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 4, 0, Math.PI * 2);
    ctx.stroke();
  }, [imgEl, zoom, offset]);

  const handleSave = async () => {
    if (!imgEl) return;
    setSaving(true);
    try {
      const OUT = 512;
      const outCanvas = document.createElement('canvas');
      outCanvas.width = OUT;
      outCanvas.height = OUT;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) return;

      const ratio = OUT / SIZE;
      const baseScale = Math.max(SIZE / imgEl.width, SIZE / imgEl.height);
      const scale = baseScale * zoom * ratio;
      const drawW = imgEl.width * scale;
      const drawH = imgEl.height * scale;
      const dx = (OUT - drawW) / 2 + offset.x * ratio;
      const dy = (OUT - drawH) / 2 + offset.y * ratio;

      ctx.drawImage(imgEl, dx, dy, drawW, drawH);

      const blob = await new Promise<Blob | null>((resolve) =>
        outCanvas.toBlob((b) => resolve(b), 'image/png', 0.95),
      );
      if (blob) {
        const cropped = new File([blob], 'avatar.png', { type: 'image/png' });
        await onSave(cropped);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-xl border bg-card p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Подгонка аватара</h3>
          <button type="button" onClick={onCancel} className="text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs text-muted-foreground">
          Перетащите изображение и отрегулируйте масштаб, чтобы оно красиво поместилось в круг.
        </p>

        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            width={SIZE}
            height={SIZE}
            className="cursor-grab rounded-lg border active:cursor-grabbing touch-none"
            onPointerDown={(e) => {
              setDragging(true);
              dragStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                ox: offset.x,
                oy: offset.y,
              };
            }}
            onPointerMove={(e) => {
              if (!dragging) return;
              setOffset({
                x: dragStartRef.current.ox + (e.clientX - dragStartRef.current.x),
                y: dragStartRef.current.oy + (e.clientY - dragStartRef.current.y),
              });
            }}
            onPointerUp={() => setDragging(false)}
            onPointerLeave={() => setDragging(false)}
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Масштаб: {zoom.toFixed(2)}x</label>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full"
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            Отмена
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving}>
            {saving ? 'Сохранение...' : 'Сохранить аватар'}
          </Button>
        </div>
      </div>
    </div>
  );
}
