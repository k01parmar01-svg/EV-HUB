// src/components/CommunityView.tsx
// Public Feedback showcase & Member/CPO feedback management (DFD 4.3.8)
import { useState } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { AuthUser, FeedbackEntry } from '../types/evhub.ts';

interface CommunityViewProps {
  feedback: FeedbackEntry[];
  user: AuthUser | null;
  onRefresh: () => Promise<void>;
  onOpenAuth: () => void;
}

export function CommunityView({
  feedback,
  user,
  onRefresh,
  onOpenAuth,
}: CommunityViewProps) {
  const [ratings, setRatings] = useState(5);
  const [comments, setComments] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<'all' | 'Member' | 'CPO'>('all');

  const filtered = feedback.filter(
    (f) => roleFilter === 'all' || f.authorRole === roleFilter,
  );

  const avg =
    feedback.length > 0
      ? (feedback.reduce((sum, f) => sum + f.ratings, 0) / feedback.length).toFixed(1)
      : '5.0';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest('/api/feedback', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({ ratings, comments }),
      });
      setComments('');
      setRatings(5);
      setSuccess('Thank you — your platform feedback is now live.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (feedbackId: number) => {
    try {
      await apiRequest(`/api/feedback/${feedbackId}`, {
        method: 'DELETE',
        requireToken: true,
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete feedback.');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#0B6E4F]">Community Reviews</p>
              <h1 className="text-3xl font-bold text-[#0F172A] mt-1">
                EV Hub Member &amp; CPO Feedback
              </h1>
              <p className="text-sm text-[#475569] mt-1">
                Average rating <span className="font-mono font-semibold text-[#0F172A]">{avg} / 5</span>{' '}
                across {feedback.length} verified community submissions.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#F1F4F6] rounded-lg self-start">
              {(['all', 'Member', 'CPO'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                    roleFilter === r ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  {r === 'all' ? 'All' : `${r}s`}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filtered.map((item) => {
              const canDelete =
                user &&
                (user.role === 'admin' ||
                  (user.role === 'cpo' && item.cpoId === user.id) ||
                  (user.role === 'member' && item.memberId === user.id));
              return (
                <article
                  key={item.feedbackId}
                  className="bg-white border border-[#E2E8EE] rounded-xl p-5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">{item.authorName}</p>
                      <p className="text-xs text-[#64748B]">
                        {item.authorRole} · {item.authorCity} ·{' '}
                        {new Date(item.uploadedOn).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        aria-label={`Rated ${item.ratings} out of 5`}
                        className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#0F172A]"
                      >
                        <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" aria-hidden="true" />
                        {item.ratings}/5
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          aria-label={`Delete feedback by ${item.authorName}`}
                          onClick={() => handleDelete(item.feedbackId)}
                          className="text-[#64748B] hover:text-[#DC2626] p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  {item.comments && (
                    <p className="text-sm text-[#334155] leading-relaxed">{item.comments}</p>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        {/* Submit Feedback Card */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8EE] rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0F172A]">Share Your Experience</h2>
          <p className="text-xs text-[#475569] leading-relaxed">
            Both registered EV Members and Charging Point Operators can rate EV Hub and share
            suggestions reviewed directly by Admin.
          </p>

          {error && (
            <p role="alert" className="text-xs text-[#991B1B] bg-[#FEF2F2] p-3 rounded-lg">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="text-xs text-[#065F46] bg-[#ECFDF5] p-3 rounded-lg">
              {success}
            </p>
          )}

          {user ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-[#334155] mb-1.5">
                  Rating (1 to 5 Stars)
                </span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`Rate ${star} stars`}
                      onClick={() => setRatings(star)}
                      className={`w-10 h-10 rounded-lg border inline-flex items-center justify-center transition-colors ${
                        star <= ratings
                          ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#D97706]'
                          : 'bg-white border-[#E2E8EE] text-[#94A3B8]'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${star <= ratings ? 'fill-current' : ''}`} />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="fb-comments" className="block text-xs font-medium text-[#334155] mb-1">
                  Written Feedback (up to 200 characters)
                </label>
                <textarea
                  id="fb-comments"
                  rows={3}
                  maxLength={200}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Share how EV Hub helped with buying, selling, or locating chargers..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#CBD5E1]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-sm font-semibold min-h-[44px]"
              >
                {busy ? 'Publishing...' : 'Submit Feedback'}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0B6E4F] hover:bg-[#08543C] text-white text-sm font-semibold min-h-[44px]"
            >
              Sign In to Submit Feedback
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
