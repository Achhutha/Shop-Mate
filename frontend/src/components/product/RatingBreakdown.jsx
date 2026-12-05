import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaStar, FaCheckCircle } from 'react-icons/fa';
import { Stars } from '../ui';
import { dateFmt } from '../../utils/helpers';

export default function RatingBreakdown({
  ratingAvg = 0,
  ratingCount = 0,
  reviews = [],
  user,
  onSubmitReview,
}) {
  const [starFilter, setStarFilter] = useState(0);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const distribution = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      const s = Math.round(Number(r.rating) || 0);
      if (s >= 1 && s <= 5) counts[s] += 1;
    }
    const total = reviews.length || ratingCount || 0;
    return [5, 4, 3, 2, 1].map((star) => {
      const count = counts[star];
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return { star, count, pct };
    });
  }, [reviews, ratingCount]);

  const filteredReviews = useMemo(
    () => (starFilter ? reviews.filter((r) => Math.round(r.rating) === starFilter) : reviews),
    [reviews, starFilter]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const ok = await onSubmitReview({ rating, comment });
      if (ok) {
        setComment('');
        setRating(5);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-white sm:text-2xl">
          Customer Reviews &amp; Analytics
        </h2>
        {starFilter > 0 && (
          <button
            type="button"
            onClick={() => setStarFilter(0)}
            className="badge border border-violet-500/30 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25"
          >
            Showing {starFilter}-star reviews · Clear filter
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Rating Breakdown Analytics Card */}
        <div className="card h-fit border-white/10 bg-[#13152b] p-5 ring-1 ring-violet-500/20">
          <div className="flex items-center gap-4 border-b border-white/10 pb-4">
            <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-violet-500/30 bg-violet-600/15">
              <span className="text-2xl font-extrabold text-white">
                {Number(ratingAvg || 0).toFixed(1)}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-violet-300">
                out of 5
              </span>
            </div>
            <div>
              <Stars value={ratingAvg} />
              <p className="mt-1 text-xs text-slate-400">
                Based on {ratingCount || reviews.length}{' '}
                {(ratingCount || reviews.length) === 1 ? 'review' : 'reviews'}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {distribution.map(({ star, count, pct }) => {
              const active = starFilter === star;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setStarFilter((cur) => (cur === star ? 0 : star))}
                  className={`group flex w-full items-center gap-3 rounded-lg px-2 py-1 text-left transition ${
                    active ? 'bg-violet-500/15 ring-1 ring-violet-500/30' : 'hover:bg-white/5'
                  }`}
                >
                  <span className="inline-flex w-12 shrink-0 items-center gap-1 text-xs font-semibold text-slate-300">
                    {star} <FaStar className="text-[11px] text-amber-400" />
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#090a14]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-12 shrink-0 text-right text-xs text-slate-400">
                    {pct}% <span className="hidden sm:inline">({count})</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Reviews List & Write Review Form */}
        <div className="space-y-6">
          {filteredReviews.length === 0 ? (
            <div className="card border-white/10 bg-[#13152b] p-6 text-center text-sm text-slate-400">
              {starFilter > 0
                ? `No ${starFilter}-star reviews yet.`
                : 'No reviews yet. Be the first verified buyer to share your experience.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReviews.map((r) => (
                <article
                  key={r._id}
                  className="card border-white/10 bg-[#13152b] p-4 transition hover:border-violet-500/30"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{r.user?.name || 'Customer'}</span>
                      <span className="badge inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-300">
                        <FaCheckCircle className="text-[10px]" /> Verified Buyer
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">{dateFmt(r.createdAt)}</span>
                  </div>
                  <div className="mt-1.5">
                    <Stars value={r.rating} />
                  </div>
                  {r.comment && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">{r.comment}</p>
                  )}
                </article>
              ))}
            </div>
          )}

          {user ? (
            <form
              onSubmit={handleSubmit}
              className="card space-y-4 border-white/10 bg-[#13152b] p-5 ring-1 ring-violet-500/20"
            >
              <div>
                <h3 className="font-semibold text-white">Write a review</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Only customers with a delivered order of this product can review.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                <div>
                  <label className="label text-slate-300">Rating</label>
                  <select
                    className="input"
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Star' : 'Stars'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label text-slate-300">Your feedback</label>
                  <textarea
                    className="input"
                    rows="3"
                    maxLength="1000"
                    placeholder="Share your experience with this product..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </div>
              </div>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Submitting...' : 'Submit review'}
              </button>
            </form>
          ) : (
            <div className="card border-white/10 bg-[#13152b] p-4 text-sm text-slate-300">
              <Link to="/login" className="font-semibold text-violet-400 hover:text-violet-300">
                Log in
              </Link>{' '}
              to write a verified customer review.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
