'use client';

import { memo } from 'react';

/**
 * Subtle translucent diagonal watermark showing candidate identity.
 * Deters and traces screenshots or phone photos of live exam questions.
 */
const ExamWatermark = memo(({ label }) => {
  if (!label) return null;

  const items = Array.from({ length: 18 }, (_, i) => i);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none fixed inset-0 z-30 overflow-hidden"
    >
      <div className="grid grid-cols-3 gap-x-10 gap-y-24 w-[140%] -ml-[20%] -mt-8 rotate-[-22deg]">
        {items.map((i) => (
          <div
            key={i}
            className="text-center text-xs font-semibold tracking-wider text-gray-900/[0.045] whitespace-nowrap"
          >
            {label}
          </div>
        ))}
      </div>
    </div>
  );
});

ExamWatermark.displayName = 'ExamWatermark';

export default ExamWatermark;
