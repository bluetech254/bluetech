import React, { useEffect, useState } from 'react';
import { Star, Loader2, MessageSquare, ThumbsUp, AlertCircle } from 'lucide-react';
import { getReviews, submitReview, Review, ReviewsSummary } from '../../api/reviews';
import { useAuthContext } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

interface Props {
  targetType: 'product' | 'service';
  targetId: string;
}

// ── Star renderer ─────────────────────────────────────────────────────────────
function Stars({ rating, size = 'sm', interactive = false, onRate }: {
  rating: number;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onRate?: (r: number) => void;
}) {
  const [hover, setHover] = useState(0);
  const sz = size === 'lg' ? 'w-7 h-7' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <div className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(i => {
        const filled = i <= (interactive ? (hover || rating) : rating);
        return (
          <Star
            key={i}
            className={`${sz} transition-colors ${filled ? 'text-amber-400 fill-amber-400' : 'text-slate-200 fill-slate-200'} ${interactive ? 'cursor-pointer' : ''}`}
            onMouseEnter={() => interactive && setHover(i)}
            onMouseLeave={() => interactive && setHover(0)}
            onClick={() => interactive && onRate?.(i)}
          />
        );
      })}
    </div>
  );
}

// ── Rating bar ────────────────────────────────────────────────────────────────
function RatingBar({ star, count, total }: { key?: React.Key; star: number; count: number; total: number }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-slate-500 w-3 text-right">{star}</span>
      <Star className="w-3 h-3 text-amber-400 fill-amber-400 flex-shrink-0" />
      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full bg-amber-400 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-slate-400 w-5 text-left">{count}</span>
    </div>
  );
}

// ── Review card ───────────────────────────────────────────────────────────────
function ReviewCard({ review }: { key?: React.Key; review: Review }) {
  const initials = review.reviewer_name
    .split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  const timeAgo = (() => {
    const diff = Date.now() - new Date(review.created_at).getTime();
    const d = Math.floor(diff / 86400000);
    if (d === 0) return 'Today';
    if (d === 1) return 'Yesterday';
    if (d < 30)  return `${d} days ago`;
    if (d < 365) return `${Math.floor(d / 30)} months ago`;
    return `${Math.floor(d / 365)} years ago`;
  })();

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-4 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
            {initials}
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800">{review.reviewer_name}</p>
            <p className="text-[10px] text-slate-400">{timeAgo}</p>
          </div>
        </div>
        <Stars rating={review.rating} />
      </div>
      <p className="text-sm text-slate-600 leading-relaxed pl-10">{review.comment}</p>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export const ReviewsSection = ({ targetType, targetId }: Props) => {
  const { user } = useAuthContext();

  const [summary, setSummary]     = useState<ReviewsSummary | null>(null);
  const [loading, setLoading]     = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm]   = useState(false);

  const [rating, setRating]   = useState(0);
  const [comment, setComment] = useState('');

  useEffect(() => {
    setLoading(true);
    getReviews(targetType, targetId)
      .then(setSummary)
      .catch(() => setSummary(null))
      .finally(() => setLoading(false));
  }, [targetType, targetId]);

  const handleSubmit = async () => {
    if (!user) { toast.error('Please log in to leave a review.'); return; }
    if (rating === 0) { toast.error('Please select a star rating.'); return; }
    if (comment.trim().length < 5) { toast.error('Comment must be at least 5 characters.'); return; }

    setSubmitting(true);
    try {
      const newReview = await submitReview(targetType, targetId, rating, comment.trim());
      toast.success('Review submitted!');
      setSummary(prev => {
        if (!prev) return prev;
        const updated = [newReview, ...prev.data];
        const avg = parseFloat((updated.reduce((s, r) => s + r.rating, 0) / updated.length).toFixed(1));
        const counts = { ...prev.counts };
        counts[String(rating)] = (counts[String(rating)] || 0) + 1;
        return { ...prev, data: updated, count: updated.length, average: avg, counts };
      });
      setRating(0);
      setComment('');
      setShowForm(false);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-bold text-slate-900">
            Customer Reviews
            {summary && summary.count > 0 && (
              <span className="ml-2 text-sm font-semibold text-slate-400">({summary.count})</span>
            )}
          </h3>
        </div>
        {user && !showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="text-xs font-bold text-blue-600 hover:text-blue-700 border border-blue-200 hover:border-blue-400 px-3 py-1.5 rounded-lg transition-all"
          >
            Write a Review
          </button>
        )}
        {!user && (
          <p className="text-xs text-slate-400">
            <a href="/login" className="text-blue-600 font-semibold hover:underline">Log in</a> to leave a review
          </p>
        )}
      </div>

      {/* Summary row */}
      {summary && summary.count > 0 && (
        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 flex flex-col sm:flex-row gap-6 items-start sm:items-center">
          {/* Average */}
          <div className="text-center flex-shrink-0">
            <p className="text-5xl font-black text-slate-900">{summary.average.toFixed(1)}</p>
            <Stars rating={Math.round(summary.average)} size="md" />
            <p className="text-xs text-slate-400 mt-1">{summary.count} review{summary.count !== 1 ? 's' : ''}</p>
          </div>
          {/* Bars */}
          <div className="flex-1 w-full space-y-1.5">
            {[5,4,3,2,1].map(s => (
              <RatingBar key={s} star={s} count={summary.counts[String(s)] || 0} total={summary.count} />
            ))}
          </div>
        </div>
      )}

      {/* Write review form */}
      {showForm && (
        <div className="bg-white border-2 border-blue-100 rounded-2xl p-5 space-y-4">
          <p className="text-sm font-bold text-slate-800">Your Review</p>

          {/* Star picker */}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500">Rating <span className="text-red-500">*</span></p>
            <Stars rating={rating} size="lg" interactive onRate={setRating} />
            {rating > 0 && (
              <p className="text-xs text-slate-400">
                {['','Poor','Fair','Good','Very Good','Excellent'][rating]}
              </p>
            )}
          </div>

          {/* Comment */}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500">Comment <span className="text-red-500">*</span></p>
            <textarea
              rows={3}
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="Share your experience..."
              className="w-full px-4 py-3 text-sm border-2 border-slate-200 focus:border-blue-500 rounded-xl outline-none resize-none bg-white"
            />
            <p className="text-[10px] text-slate-400 text-right">{comment.length}/1000</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
            <button
              type="button"
              onClick={() => { setShowForm(false); setRating(0); setComment(''); }}
              className="text-sm font-semibold text-slate-500 hover:text-slate-700 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Reviews list */}
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-400 py-6 justify-center">
          <Loader2 className="w-4 h-4 animate-spin" />Loading reviews...
        </div>
      ) : !summary || summary.count === 0 ? (
        <div className="flex flex-col items-center py-10 gap-3 text-center">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
            <ThumbsUp className="w-5 h-5 text-slate-400" />
          </div>
          <p className="text-sm font-semibold text-slate-500">No reviews yet</p>
          <p className="text-xs text-slate-400">Be the first to share your experience.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {summary.data.map(review => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}
    </div>
  );
};

export default ReviewsSection;
