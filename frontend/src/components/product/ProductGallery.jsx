import { useEffect, useState } from 'react';
import { FaChevronLeft, FaChevronRight, FaSearchPlus, FaSearchMinus } from 'react-icons/fa';
import { imgUrl } from '../../services/api';

export default function ProductGallery({ images = [], name = '', discount = 0 }) {
  const list = images.length > 0 ? images : [''];
  const [active, setActive] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });

  useEffect(() => {
    setActive(0);
    setZoomed(false);
  }, [name, images.length]);

  const prev = () => setActive((i) => (i - 1 + list.length) % list.length);
  const next = () => setActive((i) => (i + 1) % list.length);

  const handleMouseMove = (e) => {
    if (!zoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setOrigin({ x, y });
  };

  return (
    <div className="space-y-3">
      <div
        className="card group relative aspect-square overflow-hidden border-white/10 bg-[#13152b] ring-1 ring-violet-500/20"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setZoomed(false)}
      >
        <img
          key={list[active]}
          src={imgUrl(list[active])}
          alt={`${name} view ${active + 1}`}
          onClick={() => setZoomed((z) => !z)}
          style={zoomed ? { transformOrigin: `${origin.x}% ${origin.y}%` } : undefined}
          className={`h-full w-full cursor-zoom-in object-cover transition-transform duration-300 ease-out ${
            zoomed ? 'scale-150 cursor-zoom-out' : 'group-hover:scale-105'
          }`}
        />

        {discount > 0 && (
          <span className="badge absolute left-3 top-3 bg-violet-600/90 text-white shadow-lg shadow-violet-950/50 backdrop-blur-sm">
            {discount}% OFF
          </span>
        )}

        <button
          type="button"
          onClick={() => setZoomed((z) => !z)}
          aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#090a14]/75 text-slate-200 backdrop-blur-sm transition hover:border-violet-500/50 hover:text-white"
        >
          {zoomed ? <FaSearchMinus className="text-sm" /> : <FaSearchPlus className="text-sm" />}
        </button>

        {list.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#090a14]/75 text-slate-200 opacity-0 backdrop-blur-sm transition group-hover:opacity-100 hover:border-violet-500/50 hover:text-white"
            >
              <FaChevronLeft className="text-xs" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#090a14]/75 text-slate-200 opacity-0 backdrop-blur-sm transition group-hover:opacity-100 hover:border-violet-500/50 hover:text-white"
            >
              <FaChevronRight className="text-xs" />
            </button>
            <span className="badge absolute bottom-3 right-3 border border-white/10 bg-[#090a14]/80 text-slate-200 backdrop-blur-sm">
              {active + 1} / {list.length}
            </span>
          </>
        )}
      </div>

      {list.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {list.map((u, i) => {
            const isSelected = i === active;
            return (
              <button
                key={`${u}-${i}`}
                type="button"
                onClick={() => {
                  setActive(i);
                  setZoomed(false);
                }}
                aria-label={`Select image ${i + 1}`}
                className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border transition-all duration-200 ${
                  isSelected
                    ? 'border-violet-500 ring-2 ring-violet-500/30 opacity-100'
                    : 'border-white/10 opacity-60 hover:opacity-100 hover:border-white/30'
                }`}
              >
                <img src={imgUrl(u)} alt={`${name} thumbnail ${i + 1}`} className="h-full w-full object-cover" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
