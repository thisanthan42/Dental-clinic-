import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  MessageSquareOff,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type {
  AdminFeedbackItem,
  AdminStats,
  FeedbackAnswerSnapshot,
} from '../types/admin';

type FilterTab = 'all' | 'needs_action' | 'resolved';
type SortOption = 'newest' | 'oldest' | 'lowest' | 'highest';

interface FeedbackExplorerProps {
  stats: AdminStats | null;
  onStatsChange: Dispatch<SetStateAction<AdminStats | null>>;
  onStatsRefresh: () => Promise<void>;
  onUnauthorized: () => Promise<void>;
}

function getRatingBadgeStyle(rating: number): string {
  if (rating >= 4) {
    return 'bg-teal-50 border-teal-200 text-clinical-teal-dark';
  }
  if (rating === 3) {
    return 'bg-amber-50 border-amber-200 text-amber-800';
  }
  return 'bg-rose-50 border-rose-200 text-rose-800';
}

function formatFeedbackDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function computeStatsAfterDelete(
  prev: AdminStats | null,
  deleted: AdminFeedbackItem
): AdminStats | null {
  if (!prev) return null;

  const ratingKey = String(deleted.overallRating) as '1' | '2' | '3' | '4' | '5';
  const nextBreakdown = {
    ...prev.ratingBreakdown,
    [ratingKey]: Math.max(0, (prev.ratingBreakdown[ratingKey] ?? 0) - 1),
  };

  const nextTotal = Math.max(0, prev.totalFeedback - 1);
  const weightedSum =
    nextBreakdown['1'] * 1 +
    nextBreakdown['2'] * 2 +
    nextBreakdown['3'] * 3 +
    nextBreakdown['4'] * 4 +
    nextBreakdown['5'] * 5;

  return {
    totalFeedback: nextTotal,
    averageRating:
      nextTotal > 0 ? Math.round((weightedSum / nextTotal) * 10) / 10 : 0,
    needsActionCount:
      deleted.needsAction && !deleted.isResolved
        ? Math.max(0, prev.needsActionCount - 1)
        : prev.needsActionCount,
    fiveStarCount:
      deleted.overallRating === 5
        ? Math.max(0, prev.fiveStarCount - 1)
        : prev.fiveStarCount,
    ratingBreakdown: nextBreakdown,
  };
}

function MiniStars({ score, size = 'sm' }: { score: number; size?: 'xs' | 'sm' }) {
  const iconClass = size === 'xs' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${score} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${iconClass} ${
            star <= score
              ? 'fill-amber-400 text-amber-400'
              : 'fill-slate-100 text-slate-300'
          }`}
          strokeWidth={1.75}
        />
      ))}
    </span>
  );
}

export function FeedbackExplorer({
  stats,
  onStatsChange,
  onStatsRefresh,
  onUnauthorized,
}: FeedbackExplorerProps) {
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [selectedRating, setSelectedRating] = useState<number | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [items, setItems] = useState<AdminFeedbackItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchFeedbacks = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      params.set('filter', filterTab);
      params.set('sort', sortBy);
      if (selectedRating !== null) {
        params.set('rating', String(selectedRating));
      }
      if (debouncedSearch.length > 0) {
        params.set('search', debouncedSearch);
      }

      const response = await fetch(`/api/admin/feedback?${params.toString()}`, {
        method: 'GET',
        credentials: 'include',
      });

      if (response.status === 401) {
        await onUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error('Unable to load patient feedbacks right now.');
      }

      const data = (await response.json()) as {
        items?: AdminFeedbackItem[];
        total?: number;
      };
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotal(typeof data.total === 'number' ? data.total : 0);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to load feedbacks. Please try again.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, filterTab, onUnauthorized, selectedRating, sortBy]);

  useEffect(() => {
    void fetchFeedbacks();
  }, [fetchFeedbacks]);

  const handleToggleResolve = async (item: AdminFeedbackItem) => {
    const previousItems = items;
    const previousTotal = total;
    const previousStats = stats;
    const nextResolved = !item.isResolved;

    setActionError(null);
    setConfirmDeleteId(null);

    // Optimistic list & KPI update (0ms lag)
    const shouldRemoveFromCurrentTab =
      (filterTab === 'needs_action' && nextResolved) ||
      (filterTab === 'resolved' && !nextResolved);

    if (shouldRemoveFromCurrentTab) {
      setItems((prev) => prev.filter((entry) => entry.id !== item.id));
      setTotal((prev) => Math.max(0, prev - 1));
    } else {
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, isResolved: nextResolved } : entry
        )
      );
    }

    if (item.needsAction) {
      onStatsChange((prev) =>
        prev
          ? {
              ...prev,
              needsActionCount: Math.max(
                0,
                prev.needsActionCount + (nextResolved ? -1 : 1)
              ),
            }
          : prev
      );
    }

    try {
      const response = await fetch(`/api/admin/feedback/${item.id}/resolve`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isResolved: nextResolved }),
      });

      if (response.status === 401) {
        await onUnauthorized();
        return;
      }

      if (!response.ok) {
        const errBody = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Could not update resolution status.');
      }

      void onStatsRefresh();
    } catch (err) {
      setItems(previousItems);
      setTotal(previousTotal);
      onStatsChange(previousStats);
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to update feedback status. Changes were reverted.'
      );
    }
  };

  const handleDeleteFeedback = async (item: AdminFeedbackItem) => {
    const previousItems = items;
    const previousTotal = total;
    const previousStats = stats;

    setConfirmDeleteId(null);
    setActionError(null);

    // Optimistic removal & KPI update (0ms lag)
    setItems((prev) => prev.filter((entry) => entry.id !== item.id));
    setTotal((prev) => Math.max(0, prev - 1));
    onStatsChange((prev) => computeStatsAfterDelete(prev, item));

    try {
      const response = await fetch(`/api/admin/feedback/${item.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (response.status === 401) {
        await onUnauthorized();
        return;
      }

      const body = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };

      if (!response.ok || !body.success) {
        throw new Error(body.error || 'Could not delete feedback entry.');
      }

      void onStatsRefresh();
    } catch (err) {
      setItems(previousItems);
      setTotal(previousTotal);
      onStatsChange(previousStats);
      setActionError(
        err instanceof Error
          ? err.message
          : 'Failed to delete feedback. The entry has been restored.'
      );
    }
  };

  const hasActiveFilters =
    filterTab !== 'all' ||
    selectedRating !== null ||
    searchInput.trim().length > 0 ||
    sortBy !== 'newest';

  const handleClearFilters = () => {
    setFilterTab('all');
    setSelectedRating(null);
    setSearchInput('');
    setDebouncedSearch('');
    setSortBy('newest');
  };

  const needsActionBadgeCount = stats?.needsActionCount ?? 0;

  return (
    <div className="space-y-5">
      {/* Filter & Search Bar */}
      <section className="clinic-card p-4 sm:p-5 space-y-4">
        {/* Quick View Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                filterTab === 'all'
                  ? 'bg-gradient-to-r from-clinical-sky to-clinical-teal text-white shadow-sm'
                  : 'bg-surface-subtle text-text-secondary hover:text-text-primary hover:bg-slate-100 border border-border-subtle'
              }`}
            >
              <span>All Feedbacks</span>
              {stats && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    filterTab === 'all'
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-text-secondary border border-border-subtle'
                  }`}
                >
                  {stats.totalFeedback}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setFilterTab('needs_action')}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                filterTab === 'needs_action'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : needsActionBadgeCount > 0
                    ? 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100/70'
                    : 'bg-surface-subtle text-text-secondary hover:text-text-primary hover:bg-slate-100 border border-border-subtle'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Needs Action</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  filterTab === 'needs_action'
                    ? 'bg-white/20 text-white'
                    : needsActionBadgeCount > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-white text-text-secondary border border-border-subtle'
                }`}
              >
                {needsActionBadgeCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFilterTab('resolved')}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                filterTab === 'resolved'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-surface-subtle text-text-secondary hover:text-text-primary hover:bg-slate-100 border border-border-subtle'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Resolved</span>
            </button>
          </div>

          {!isLoading && !error && (
            <span className="text-xs font-medium text-text-muted">
              Showing {items.length} {total === 1 ? 'review' : 'reviews'}
            </span>
          )}
        </div>

        {/* Star Rating Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border-subtle">
          <button
            type="button"
            onClick={() => setSelectedRating(null)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              selectedRating === null
                ? 'bg-text-primary text-white'
                : 'bg-surface-subtle text-text-secondary border border-border-subtle hover:bg-slate-100'
            }`}
          >
            All Stars
          </button>

          {([5, 4, 3, 2, 1] as const).map((star) => {
            const count =
              stats?.ratingBreakdown[String(star) as '1' | '2' | '3' | '4' | '5'] ?? 0;
            const isSelected = selectedRating === star;

            return (
              <button
                key={star}
                type="button"
                onClick={() => setSelectedRating(isSelected ? null : star)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                    : 'bg-surface-subtle text-text-secondary border border-border-subtle hover:bg-amber-50 hover:border-amber-200'
                }`}
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    isSelected
                      ? 'fill-slate-950 text-slate-950'
                      : 'fill-amber-400 text-amber-400'
                  }`}
                />
                <span>{star}★</span>
                <span
                  className={`text-[11px] ${
                    isSelected ? 'text-slate-800' : 'text-text-muted'
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Sort Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search
              className="h-4 w-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search patient comments..."
              aria-label="Search patient comments"
              className="w-full rounded-xl border border-border-subtle bg-surface-subtle/70 pl-10 pr-9 py-2 text-sm text-text-primary placeholder:text-text-muted focus:bg-white focus:border-clinical-sky focus:outline-none focus:ring-2 focus:ring-clinical-sky/20 transition-all"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-text-muted hover:text-text-primary hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="relative">
            <ArrowUpDown
              className="h-4 w-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort feedbacks"
              className="w-full rounded-xl border border-border-subtle bg-surface-subtle/70 pl-10 pr-4 py-2 text-sm text-text-primary focus:bg-white focus:border-clinical-sky focus:outline-none focus:ring-2 focus:ring-clinical-sky/20 transition-all cursor-pointer"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="lowest">Lowest Rating</option>
              <option value="highest">Highest Rating</option>
            </select>
          </div>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-500 hover:text-rose-700 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Results List */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((skeleton) => (
            <div key={skeleton} className="clinic-card p-6 space-y-4 animate-pulse">
              <div className="flex items-center justify-between gap-4">
                <div className="h-7 w-36 rounded-full bg-slate-200/80" />
                <div className="h-6 w-28 rounded-full bg-slate-200/70" />
              </div>
              <div className="h-16 w-full rounded-xl bg-slate-100" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="h-10 rounded-xl bg-slate-100" />
                <div className="h-10 rounded-xl bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="clinic-card p-8 text-center space-y-4 border-rose-200 bg-rose-50/50">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-100 flex items-center justify-center text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-rose-950">
              Could not load patient feedbacks
            </h2>
            <p className="text-sm text-rose-800">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void fetchFeedbacks()}
            className="inline-flex items-center gap-2 rounded-xl bg-white border border-rose-200 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="clinic-card p-10 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-sky-50 border border-clinical-sky/20 flex items-center justify-center text-clinical-sky">
            <MessageSquareOff className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-text-primary">
              No matching feedback found
            </h2>
            <p className="text-sm text-text-secondary max-w-md mx-auto">
              {hasActiveFilters
                ? 'Try adjusting or clearing your active filters to view more patient responses.'
                : 'Patient feedback submissions will appear here once received.'}
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-subtle px-4 py-2 text-sm font-medium text-text-primary hover:bg-white transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Clear filters</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const answersList: FeedbackAnswerSnapshot[] = Array.isArray(item.answers)
              ? item.answers
              : [];
            const isConfirmingDelete = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                className={`clinic-card p-5 sm:p-6 space-y-4 transition-all ${
                  item.needsAction && !item.isResolved
                    ? 'border-amber-300/90 ring-1 ring-amber-200/60'
                    : ''
                }`}
              >
                {/* Top Row: Rating, Date, Status & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${getRatingBadgeStyle(
                        item.overallRating
                      )}`}
                    >
                      <MiniStars score={item.overallRating} />
                      <span>{item.overallRating}.0</span>
                    </div>

                    <time
                      dateTime={item.createdAt}
                      className="text-xs font-medium text-text-muted"
                    >
                      {formatFeedbackDate(item.createdAt)}
                    </time>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {item.needsAction && !item.isResolved && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>Needs Action</span>
                      </span>
                    )}

                    {item.needsAction && item.isResolved && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Resolved</span>
                      </span>
                    )}

                    {item.needsAction && (
                      <button
                        type="button"
                        onClick={() => void handleToggleResolve(item)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                          item.isResolved
                            ? 'border border-border-subtle bg-white text-text-secondary hover:text-amber-800 hover:border-amber-200 hover:bg-amber-50/50'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                        }`}
                      >
                        {item.isResolved ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>{item.isResolved ? 'Reopen' : 'Mark as Resolved'}</span>
                      </button>
                    )}

                    {isConfirmingDelete ? (
                      <div className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1">
                        <span className="text-xs font-medium text-rose-800">
                          Delete?
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteFeedback(item)}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 transition-colors cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-white border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="Delete feedback entry"
                        title="Delete feedback"
                        className="p-1.5 rounded-xl border border-border-subtle bg-white text-text-muted hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/60 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Patient Comment */}
                {item.comment ? (
                  <div className="rounded-xl bg-surface-subtle border border-border-subtle px-4 py-3 text-sm leading-relaxed text-text-primary">
                    &ldquo;{item.comment}&rdquo;
                  </div>
                ) : (
                  <p className="text-xs italic text-text-muted">No written comment</p>
                )}

                {/* Specific Question Breakdown */}
                {answersList.length > 0 && (
                  <div className="pt-1 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                      Question Breakdown
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {answersList.map((ans, idx) => {
                        const numericScore =
                          typeof ans.answer === 'number'
                            ? ans.answer
                            : Number(ans.answer);
                        const hasStarScore =
                          Number.isFinite(numericScore) &&
                          numericScore >= 1 &&
                          numericScore <= 5;

                        return (
                          <div
                            key={`${item.id}-${ans.questionId}-${idx}`}
                            className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle/80 bg-white px-3.5 py-2.5"
                          >
                            <span className="text-xs font-medium text-text-secondary leading-snug">
                              {ans.questionPrompt}
                            </span>
                            {hasStarScore ? (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <MiniStars score={numericScore} size="xs" />
                                <span className="text-xs font-semibold text-text-primary tabular-nums">
                                  {numericScore}/5
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs font-semibold text-text-primary shrink-0">
                                {String(ans.answer)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
