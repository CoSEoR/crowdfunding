import { useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Play } from 'lucide-react';
import { getThumbUrl } from '@/lib/utils';
import { ImageLightbox } from '@/components/ImageLightbox';

export interface SliderMediaItem {
  id: string;
  filePath: string;
  mediaType: 'image' | 'video';
}

function parseVideoEmbed(url: string): {
  type: 'youtube' | 'rutube' | 'direct' | 'external';
  embedUrl: string;
  thumbUrl?: string;
} {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v');
      if (v) {
        return {
          type: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${v}`,
          thumbUrl: `https://img.youtube.com/vi/${v}/mqdefault.jpg`,
        };
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed') && parts[1]) {
        return {
          type: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${parts[1]}`,
          thumbUrl: `https://img.youtube.com/vi/${parts[1]}/mqdefault.jpg`,
        };
      }
    }

    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0];
      if (id) {
        return {
          type: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${id}`,
          thumbUrl: `https://img.youtube.com/vi/${id}/mqdefault.jpg`,
        };
      }
    }

    if (host === 'rutube.ru') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts[0] === 'video' && parts[1]) {
        return {
          type: 'rutube',
          embedUrl: `https://rutube.ru/play/embed/${parts[1]}`,
        };
      }
    }

    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
      return { type: 'direct', embedUrl: url };
    }
  } catch {
    // ignore invalid url
  }

  return { type: 'external', embedUrl: url };
}

export function ProjectMediaSlider({
  coverPath,
  gallery,
  title,
}: {
  coverPath: string | null;
  gallery: SliderMediaItem[];
  title: string;
}) {
  const items: SliderMediaItem[] = [
    ...(coverPath ? [{ id: 'cover', filePath: coverPath, mediaType: 'image' as const }] : []),
    ...gallery,
  ];

  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  if (items.length === 0) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-xl border bg-muted text-sm text-muted-foreground">
        Обложка и медиа не загружены
      </div>
    );
  }

  const safeIdx = Math.min(activeIndex, items.length - 1);
  const current = items[safeIdx];
  const imageItems = items.filter((i) => i.mediaType === 'image').map((i) => i.filePath);

  const openCurrentLightbox = () => {
    if (current.mediaType !== 'image') return;
    const idxInImages = imageItems.indexOf(current.filePath);
    if (idxInImages >= 0) setLightboxIdx(idxInImages);
  };

  return (
    <div className="w-full max-w-full min-w-0 space-y-3 overflow-hidden">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border bg-black/5">
        {current.mediaType === 'image' ? (
          <div className="group relative h-full w-full cursor-zoom-in" onClick={openCurrentLightbox}>
            <img
              src={getThumbUrl(current.filePath)}
              alt={title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
              <Maximize2 className="h-3.5 w-3.5" /> Открыть оригинал
            </span>
          </div>
        ) : (
          (() => {
            const video = parseVideoEmbed(current.filePath);
            if (video.type === 'youtube' || video.type === 'rutube') {
              return (
                <iframe
                  src={video.embedUrl}
                  title={title}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              );
            }
            if (video.type === 'direct') {
              return <video src={video.embedUrl} controls className="h-full w-full bg-black" />;
            }
            return (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                <Play className="h-10 w-10 text-muted-foreground" />
                <a
                  href={video.embedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-primary underline"
                >
                  Открыть видео по ссылке
                </a>
              </div>
            );
          })()
        )}

        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setActiveIndex((safeIdx - 1 + items.length) % items.length)}
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white hover:bg-black/80"
              title="Предыдущий слайд"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((safeIdx + 1) % items.length)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white hover:bg-black/80"
              title="Следующий слайд"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {items.length > 1 && (
        <div className="flex w-full max-w-full gap-2 overflow-x-auto pb-1">
          {items.map((item, idx) => {
            const isSelected = idx === safeIdx;
            const videoInfo = item.mediaType === 'video' ? parseVideoEmbed(item.filePath) : null;
            return (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                  isSelected ? 'border-primary ring-1 ring-primary' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                {item.mediaType === 'image' ? (
                  <img
                    src={getThumbUrl(item.filePath)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : videoInfo?.thumbUrl ? (
                  <div className="relative h-full w-full">
                    <img
                      src={videoInfo.thumbUrl}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
                      <Play className="h-5 w-5 fill-current" />
                    </span>
                  </div>
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-muted text-muted-foreground">
                    <Play className="h-5 w-5" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      <ImageLightbox
        images={imageItems}
        currentIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
      />
    </div>
  );
}
