import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import { getThumbUrl } from '@/lib/utils';
import { ImageLightbox } from '@/components/ImageLightbox';

export function MarkdownContent({ content }: { content: string }) {
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  return (
    <>
      <div className="prose prose-sm max-w-full min-w-0 overflow-x-hidden space-y-3 text-sm leading-relaxed [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_img]:h-auto [&_img]:max-h-96 [&_img]:max-w-full [&_img]:rounded-lg [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_ul]:list-disc [&_ul]:pl-5">
        <ReactMarkdown
          rehypePlugins={[rehypeSanitize]}
          components={{
            img: ({ src, alt }) => {
              if (!src) return null;
              return (
                <img
                  src={getThumbUrl(src)}
                  alt={alt ?? ''}
                  loading="lazy"
                  decoding="async"
                  onClick={() => setLightboxSrc(src)}
                  className="h-auto max-w-full cursor-zoom-in rounded-lg transition-opacity hover:opacity-90"
                />
              );
            },
          }}
        >
          {content}
        </ReactMarkdown>
      </div>

      <ImageLightbox
        images={lightboxSrc ? [lightboxSrc] : []}
        currentIndex={lightboxSrc ? 0 : null}
        onClose={() => setLightboxSrc(null)}
      />
    </>
  );
}
