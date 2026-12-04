import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { AdminQuestion } from '../types/admin';

interface QuestionEditorProps {
  onUnauthorized: () => Promise<void>;
}

export function QuestionEditor({ onUnauthorized }: QuestionEditorProps) {
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Add new question form state (unlimited questions supported)
  const [newPrompt, setNewPrompt] = useState<string>('');
  const [newIsRequired, setNewIsRequired] = useState<boolean>(true);
  const [addError, setAddError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState<boolean>(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrompt, setEditPrompt] = useState<string>('');
  const [editIsRequired, setEditIsRequired] = useState<boolean>(true);
  const [editError, setEditError] = useState<string | null>(null);

  // Inline delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Status banner (toast)
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const showStatus = useCallback((message: string) => {
    setActionError(null);
    setStatusMessage(message);
  }, []);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => {
      setStatusMessage(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  const fetchQuestions = useCallback(async () => {
    setIsLoading(true);
    setFetchError(null);

    try {
      const response = await fetch('/api/admin/questions', {
        method: 'GET',
        credentials: 'include',
      });

      if (response.status === 401) {
        await onUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error('Unable to load survey questions right now.');
      }

      const data = (await response.json()) as { items?: AdminQuestion[] };
      setQuestions(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to load survey questions. Please try again.';
      setFetchError(message);
    } finally {
      setIsLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void fetchQuestions();
  }, [fetchQuestions]);

  const handleAddQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAddError(null);
    setActionError(null);

    const trimmed = newPrompt.trim();
    if (!trimmed) {
      setAddError('Please enter a question prompt.');
      return;
    }

    setIsAdding(true);
    try {
      const response = await fetch('/api/admin/questions', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          isRequired: newIsRequired,
          isActive: true,
        }),
      });

      if (response.status === 401) {
        await onUnauthorized();
        return;
      }

      const body = (await response.json().catch(() => ({}))) as AdminQuestion & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(body.error || 'Could not add the question.');
      }

      setQuestions((prev) => [...prev, body]);
      setNewPrompt('');
      setNewIsRequired(true);
      showStatus('Question added and live on the patient feedback form.');
    } catch (err) {
      setAddError(
        err instanceof Error ? err.message : 'Unable to add question. Please try again.'
      );
    } finally {
      setIsAdding(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= questions.length) {
      return;
    }

    const previousQuestions = questions;
    const reordered = [...questions];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const normalized = reordered.map((q, idx) => ({
      ...q,
      order: idx + 1,
    }));

    // Instant optimistic swap (0ms lag)
    setQuestions(normalized);
    setActionError(null);

    try {
      const response = await fetch('/api/admin/questions/reorder', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: normalized.map((q) => q.id) }),
      });

      if (response.status === 401) {
        await onUnauthorized();
        return;
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not reorder questions.');
      }

      showStatus('Question order updated.');
    } catch (err) {
      setQuestions(previousQuestions);
      setActionError(
        err instanceof Error
          ? err.message
          : 'Failed to reorder questions. Previous order restored.'
      );
    }
  };

  const handleToggleActive = async (question: AdminQuestion) => {
    const previousQuestions = questions;
    const nextActive = !question.isActive;

    // Instant optimistic toggle (0ms lag)
    setQuestions((prev) =>
      prev.map((q) => (q.id === question.id ? { ...q, isActive: nextActive } : q))
    );
    setActionError(null);

    try {
      const response = await fetch(`/api/admin/questions/${question.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });

      if (response.status === 401) {
        await onUnauthorized();
        return;
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not update question visibility.');
      }

      showStatus(
        nextActive
          ? 'Question is now active on the patient form.'
          : 'Question hidden from the patient form.'
      );
    } catch (err) {
      setQuestions(previousQuestions);
      setActionError(
        err instanceof Error
          ? err.message
          : 'Failed to update question visibility. Changes reverted.'
      );
    }
  };

  const startEdit = (question: AdminQuestion) => {
    setConfirmDeleteId(null);
    setEditingId(question.id);
    setEditPrompt(question.prompt);
    setEditIsRequired(question.isRequired);
    setEditError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditPrompt('');
    setEditError(null);
  };

  const handleSaveEdit = async (questionId: string) => {
    const trimmed = editPrompt.trim();
    if (!trimmed) {
      setEditError('Question prompt cannot be empty.');
      return;
    }

    const previousQuestions = questions;
    const nextRequired = editIsRequired;

    // Optimistically update prompt & isRequired immediately
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId
          ? { ...q, prompt: trimmed, isRequired: nextRequired }
          : q
      )
    );
    setEditingId(null);
    setEditError(null);
    setActionError(null);

    try {
      const response = await fetch(`/api/admin/questions/${questionId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          isRequired: nextRequired,
        }),
      });

      if (response.status === 401) {
        await onUnauthorized();
        return;
      }

      const body = (await response.json().catch(() => ({}))) as AdminQuestion & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(body.error || 'Could not save question changes.');
      }

      setQuestions((prev) => prev.map((q) => (q.id === questionId ? body : q)));
      showStatus('Question updated.');
    } catch (err) {
      setQuestions(previousQuestions);
      setActionError(
        err instanceof Error
          ? err.message
          : 'Failed to save question changes. Previous text restored.'
      );
    }
  };

  const handleDelete = async (questionId: string) => {
    const previousQuestions = questions;

    // Instant optimistic delete (0ms lag)
    setQuestions((prev) => prev.filter((q) => q.id !== questionId));
    setConfirmDeleteId(null);
    setActionError(null);

    try {
      const response = await fetch(`/api/admin/questions/${questionId}`, {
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
        throw new Error(body.error || 'Could not delete question.');
      }

      showStatus('Question deleted. Past patient answers remain safely preserved.');
    } catch (err) {
      setQuestions(previousQuestions);
      setActionError(
        err instanceof Error
          ? err.message
          : 'Failed to delete question. The question has been restored.'
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Live Sync Note */}
      <section className="clinic-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-text-primary">
            Customer Survey Questions
          </h2>
          <p className="text-sm text-text-secondary">
            Every question uses a 1–5 star rating. Any changes you make here immediately
            reflect on the live patient feedback page.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-medium text-amber-800 shrink-0 self-start sm:self-center">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          <span>1–5 Star Rating Format</span>
        </div>
      </section>

      {/* Add New Question Form */}
      <section className="clinic-card p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-text-primary">Add New Question</h3>

        <form onSubmit={handleAddQuestion} noValidate className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              maxLength={250}
              value={newPrompt}
              onChange={(e) => {
                setNewPrompt(e.target.value);
                if (addError) setAddError(null);
              }}
              disabled={isAdding}
              placeholder="e.g., How clear were the billing and payment details?"
              aria-label="New question prompt"
              className="flex-1 rounded-xl border border-border-subtle bg-surface-subtle/70 px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:bg-white focus:border-clinical-sky focus:outline-none focus:ring-2 focus:ring-clinical-sky/20 transition-all"
            />

            <button
              type="submit"
              disabled={isAdding}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-clinical-sky to-clinical-teal px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:shadow-md hover:brightness-[1.03] active:scale-[0.995] disabled:opacity-65 disabled:cursor-not-allowed transition-all shrink-0 cursor-pointer"
            >
              {isAdding ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Adding...</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Add Question</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-text-secondary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={newIsRequired}
                onChange={(e) => setNewIsRequired(e.target.checked)}
                disabled={isAdding}
                className="h-4 w-4 rounded border-slate-300 text-clinical-teal focus:ring-clinical-sky/40 cursor-pointer"
              />
              <span>Required question</span>
            </label>

            <span className="text-xs text-text-muted">
              {newPrompt.trim().length}/250 characters
            </span>
          </div>

          {addError && (
            <p className="text-xs sm:text-sm font-medium text-rose-600 flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{addError}</span>
            </p>
          )}
        </form>
      </section>

      {/* Inline Status / Error Banners */}
      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 flex items-center justify-between gap-3 animate-clinic-fade-up"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss status message"
            className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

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
            aria-label="Dismiss error"
            className="text-rose-500 hover:text-rose-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Question List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((skeleton) => (
            <div key={skeleton} className="clinic-card p-5 space-y-3 animate-pulse">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1">
                  <div className="h-8 w-8 rounded-lg bg-slate-200/80" />
                  <div className="h-5 w-2/3 rounded-lg bg-slate-200/70" />
                </div>
                <div className="h-8 w-32 rounded-lg bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : fetchError ? (
        <div className="clinic-card p-8 text-center space-y-4 border-rose-200 bg-rose-50/50">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-100 flex items-center justify-center text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-rose-950">
              Could not load survey questions
            </h3>
            <p className="text-sm text-rose-800">{fetchError}</p>
          </div>
          <button
            type="button"
            onClick={() => void fetchQuestions()}
            className="inline-flex items-center gap-2 rounded-xl bg-white border border-rose-200 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
        </div>
      ) : questions.length === 0 ? (
        <div className="clinic-card p-10 text-center space-y-3">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-teal-50 border border-clinical-teal/20 flex items-center justify-center text-clinical-teal">
            <ListChecks className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-text-primary">
            No survey questions yet
          </h3>
          <p className="text-sm text-text-secondary max-w-md mx-auto">
            Add your first 1–5 star question above to start collecting structured feedback
            from patients.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((question, index) => {
            const isEditing = editingId === question.id;
            const isConfirmingDelete = confirmDeleteId === question.id;

            return (
              <article
                key={question.id}
                className={`clinic-card p-4 sm:p-5 transition-all ${
                  !question.isActive ? 'bg-slate-50/80 opacity-85' : ''
                }`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-clinical-sky-dark">
                      <span>Editing Question #{index + 1}</span>
                    </div>

                    <input
                      type="text"
                      maxLength={250}
                      value={editPrompt}
                      onChange={(e) => {
                        setEditPrompt(e.target.value);
                        if (editError) setEditError(null);
                      }}
                      aria-label="Edit question prompt"
                      className="w-full rounded-xl border border-clinical-sky/50 bg-white px-3.5 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-clinical-sky/20"
                    />

                    {editError && (
                      <p className="text-xs font-medium text-rose-600 flex items-center gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{editError}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-text-secondary cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editIsRequired}
                          onChange={(e) => setEditIsRequired(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-clinical-teal focus:ring-clinical-sky/40 cursor-pointer"
                        />
                        <span>Required question</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="rounded-xl border border-border-subtle bg-white px-3.5 py-1.5 text-xs font-medium text-text-secondary hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(question.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-clinical-teal px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-clinical-teal-dark cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Save</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Left: Order Badge, Prompt & Pills */}
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="h-8 w-8 rounded-lg bg-sky-50 border border-clinical-sky/20 text-xs font-semibold text-clinical-sky-dark flex items-center justify-center shrink-0">
                        {index + 1}
                      </span>

                      <div className="space-y-1.5 min-w-0">
                        <p className="text-sm sm:text-base font-medium text-text-primary leading-snug">
                          {question.prompt}
                        </p>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                              question.isRequired
                                ? 'bg-teal-50 border-clinical-teal/25 text-clinical-teal-dark'
                                : 'bg-slate-100 border-slate-200 text-text-muted'
                            }`}
                          >
                            {question.isRequired ? 'Required' : 'Optional'}
                          </span>

                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                              question.isActive
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                          >
                            {question.isActive ? 'Active' : 'Hidden'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Controls */}
                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-2 shrink-0 self-end md:self-center bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5">
                        <span className="text-xs font-medium text-rose-800">
                          Delete question?
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDelete(question.id)}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-white border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-center">
                        {/* Reorder Buttons */}
                        <div className="inline-flex items-center rounded-xl border border-border-subtle bg-surface-subtle p-0.5">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => void handleMove(index, -1)}
                            aria-label={`Move "${question.prompt}" up`}
                            title="Move up"
                            className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={index === questions.length - 1}
                            onClick={() => void handleMove(index, 1)}
                            aria-label={`Move "${question.prompt}" down`}
                            title="Move down"
                            className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Active Toggle Switch */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={question.isActive}
                          aria-label={
                            question.isActive
                              ? `Hide "${question.prompt}" from customer form`
                              : `Show "${question.prompt}" on customer form`
                          }
                          onClick={() => void handleToggleActive(question)}
                          title={
                            question.isActive
                              ? 'Active (click to hide)'
                              : 'Hidden (click to show)'
                          }
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-clinical-sky/60 cursor-pointer ${
                            question.isActive ? 'bg-clinical-teal' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                              question.isActive ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>

                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={() => startEdit(question)}
                          aria-label={`Edit "${question.prompt}"`}
                          title="Edit question"
                          className="p-2 rounded-xl border border-border-subtle bg-white text-text-secondary hover:text-clinical-sky-dark hover:border-clinical-sky/40 hover:bg-sky-50/50 transition-colors cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setConfirmDeleteId(question.id);
                          }}
                          aria-label={`Delete "${question.prompt}"`}
                          title="Delete question"
                          className="p-2 rounded-xl border border-border-subtle bg-white text-text-secondary hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/60 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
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
