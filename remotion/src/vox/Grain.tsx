import React, {useMemo} from 'react';
import {random} from 'remotion';

/** Paper grain: one small noise tile, made once and repeated. Deterministic (seeded). */
export const Grain: React.FC<{opacity?: number}> = ({opacity = 0.16}) => {
  const url = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const size = 192;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const v = Math.round(128 + (random('vox-grain-' + i) - 0.5) * 150);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = Math.round(v * 0.96);
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }, []);
  if (!url) return null;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: `url(${url})`,
        backgroundSize: '192px 192px',
        mixBlendMode: 'multiply',
        opacity,
        pointerEvents: 'none',
      }}
    />
  );
};
