'use client';

import { useState } from 'react';
import { X, ZoomIn } from 'lucide-react';

/**
 * Displays one or more question images (DI charts, graphs, diagrams)
 * with a click-to-zoom lightbox so students can inspect small labels clearly.
 */
export default function QuestionImages({ imageUrls = [] }) {
  const [zoomedUrl, setZoomedUrl] = useState(null);

  if (!Array.isArray(imageUrls) || imageUrls.length === 0) return null;

  return (
    <>
      <div className="my-4 grid gap-3 sm:grid-cols-2">
        {imageUrls.map((url, idx) => (
          <button
            key={`${url}-${idx}`}
            type="button"
            onClick={() => setZoomedUrl(url)}
            className="group relative overflow-hidden rounded-lg border border-gray-200 bg-white p-2 text-left transition hover:border-[#75B06F] cursor-zoom-in"
            title="Click to zoom"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={`Question figure ${idx + 1}`}
              className="mx-auto max-h-72 w-auto object-contain"
            />
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-gray-900/70 px-2.5 py-1 text-xs font-medium text-white opacity-90 transition group-hover:opacity-100">
              <ZoomIn className="h-3.5 w-3.5" />
              Zoom
            </span>
          </button>
        ))}
      </div>

      {zoomedUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setZoomedUrl(null)}
        >
          <button
            type="button"
            onClick={() => setZoomedUrl(null)}
            aria-label="Close zoomed image"
            className="absolute right-4 top-4 rounded-full bg-white/90 p-2 text-gray-900 shadow hover:bg-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomedUrl}
            alt="Zoomed question figure"
            className="max-h-[90vh] max-w-[95vw] rounded-lg bg-white object-contain p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
