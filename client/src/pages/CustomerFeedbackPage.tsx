import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCw,
  Smile,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ClinicLogo } from '../components/ClinicLogo';
import { StarRating } from '../components/StarRating';

type Stage = 'welcome' | 'form' | 'thank-you';

interface PublicQuestion {
  id: string;
  prompt: string;
  type: 'RATING_5' | 'YES_NO' | 'TEXT';
  isRequired: boolean;
  isActive: boolean;
  order: number;
}

const WELCOME_HOLD_MS = 2800;

export function CustomerFeedbackPage() {
  const [stage, setStage] = useState<Stage>('welcome');

  // Public questions fetch state
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState<boolean>(true);
  const [questionsError, setQuestionsError] = useState<string | null>(null);

  // Form state
  const [overallRating, setOverallRating] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [comment, setComment] = useState<string>('');

  // Validation & submission state
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const welcomeTimerRef = useRef<number | null>(null);

  const fetchQuestions = useCallback(async () => {
    setIsLoadingQuestions(true);
    setQuestionsError(null);

    try {
      const response = await fetch('/api/questions/public');
      if (!response.ok) {
        throw new Error('We could not load the feedback questions right now.');
      }

      const data = (await response.json()) as { questions?: PublicQuestion[] };
      setQuestions(Array.isArray(data.questions) ? data.questions : []);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to connect to the clinic server. Please try again.';
      setQuestionsError(message);
    } finally {
      setIsLoadingQuestions(false);
    }
  }, []);

  useEffect(() => {
    void fetchQuestions();
  }, [fetchQuestions]);

  useEffect(() => {
    if (stage !== 'welcome') {
      return;
    }

    welcomeTimerRef.current = window.setTimeout(() => {
      setStage('form');
    }, WELCOME_HOLD_MS);

    return () => {
      if (welcomeTimerRef.current !== null) {
        window.clearTimeout(welcomeTimerRef.current);
        welcomeTimerRef.current = null;
      }
    };
  }, [stage]);

  const handleContinueEarly = () => {
    if (welcomeTimerRef.current !== null) {
      window.clearTimeout(welcomeTimerRef.current);
      welcomeTimerRef.current = null;
    }
    setStage('form');
  };

  const handleQuestionRate = (questionId: string, rating: number) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: rating,
    }));
    if (submitError) {
      setSubmitError(null);
    }
  };

  const missingOverall = hasAttemptedSubmit && overallRating === null;
  const missingQuestionIds = hasAttemptedSubmit
    ? questions
        .filter((question) => question.isRequired && answers[question.id] === undefined)
        .map((question) => question.id)
    : [];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHasAttemptedSubmit(true);
    setSubmitError(null);

    const unansweredRequired = questions.filter(
      (question) => question.isRequired && answers[question.id] === undefined
    );

    if (overallRating === null || unansweredRequired.length > 0) {
      setSubmitError('Please complete all required star ratings highlighted above.');
      return;
    }

    if (questionsError) {
      setSubmitError('Please reload the clinic questions before submitting.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        overallRating,
        answers: questions
          .filter((question) => answers[question.id] !== undefined)
          .map((question) => ({
            questionId: question.id,
            answer: answers[question.id],
          })),
        comment: comment.trim() || undefined,
      };

      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        success?: boolean;
      };

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || 'Something went wrong while saving your feedback. Please try again.'
        );
      }

      setStage('thank-you');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to submit feedback right now. Please try again.';
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (stage === 'welcome') {
    return (
      <main className="min-h-screen clinic-bg flex flex-col items-center justify-center px-5 py-10">
        <div className="max-w-xl w-full text-center space-y-8 animate-clinic-fade-up">
          <div className="relative inline-flex flex-col items-center">
            <div
              className="absolute -inset-6 rounded-full bg-gradient-to-tr from-sky-200/45 to-teal-200/45 blur-2xl animate-clinic-pulse-soft pointer-events-none"
              aria-hidden="true"
            />
            <div className="relative">
              <ClinicLogo size="lg" centered />
            </div>
          </div>

          <div className="clinic-card p-7 sm:p-10 space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-clinical-sky/20 px-3 py-1 text-xs font-medium text-clinical-sky-dark">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Patient Experience</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-text-primary">
              Your Voice Matters to Us
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-text-secondary">
              &ldquo;Every single piece of feedback helps us make your dental care gentler,
              clearer, and more comfortable.&rdquo;
            </p>
          </div>

          <div className="max-w-xs mx-auto space-y-3">
            <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
              <div className="h-full w-full rounded-full bg-gradient-to-r from-clinical-sky to-clinical-teal animate-clinic-progress" />
            </div>
            <p className="text-xs font-medium text-text-muted">
              Preparing your feedback form...
            </p>
          </div>

          <div>
            <button
              type="button"
              onClick={handleContinueEarly}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-clinical-teal hover:text-clinical-teal-dark transition-colors px-4 py-2 rounded-full hover:bg-white/70 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (stage === 'thank-you') {
    return (
      <main className="min-h-screen clinic-bg flex items-center justify-center px-5 py-10">
        <div className="clinic-card max-w-lg w-full p-8 sm:p-10 text-center space-y-6 animate-clinic-fade-up">
          <div className="flex justify-center">
            <ClinicLogo size="sm" />
          </div>

          <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
            <div
              className="absolute inset-0 rounded-full bg-gradient-to-br from-sky-100 to-teal-100 animate-clinic-pulse-soft"
              aria-hidden="true"
            />
            <div className="relative h-16 w-16 rounded-full bg-gradient-to-br from-clinical-sky to-clinical-teal text-white flex items-center justify-center shadow-md">
              <Smile className="h-8 w-8" strokeWidth={2} />
            </div>
            <div className="absolute -bottom-0.5 -right-0.5 h-7 w-7 rounded-full bg-white flex items-center justify-center shadow-sm">
              <CheckCircle2 className="h-5 w-5 text-clinical-teal" />
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-text-primary">
              Thank You for Sharing Your Feedback
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-text-secondary">
              We truly appreciate you taking a moment to share your experience. We use every
              response to improve our service, comfort, and dental care for you and every patient
              we welcome.
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen clinic-bg px-4 py-6 sm:px-6 sm:py-10">
      <div className="max-w-2xl mx-auto space-y-5 animate-clinic-fade-up">
        {/* Header Card */}
        <header className="clinic-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <ClinicLogo size="md" />
          </div>

          <div className="flex items-start gap-2.5 rounded-xl bg-surface-tint/80 border border-clinical-sky/15 px-3.5 py-2.5 text-xs sm:text-sm text-text-secondary">
            <Lock className="h-4 w-4 text-clinical-teal shrink-0 mt-0.5" />
            <span>
              Your feedback goes directly to our clinic management team and remains private.
            </span>
          </div>
        </header>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* Overall Experience (Required) */}
          <section
            className={`clinic-card p-6 sm:p-7 space-y-4 transition-colors ${
              missingOverall ? 'border-rose-300 ring-2 ring-rose-100' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg sm:text-xl font-semibold text-text-primary">
                Overall Experience
              </h2>
              <span className="inline-flex items-center rounded-full bg-teal-50 border border-clinical-teal/20 px-2.5 py-0.5 text-xs font-medium text-clinical-teal-dark">
                Required
              </span>
            </div>

            <div className="pt-1 flex justify-center sm:justify-start">
              <StarRating
                label="Overall Experience"
                value={overallRating}
                onChange={(rating) => {
                  setOverallRating(rating);
                  if (submitError) setSubmitError(null);
                }}
                size="lg"
                disabled={isSubmitting}
              />
            </div>

            {missingOverall && (
              <p className="text-xs sm:text-sm font-medium text-rose-600 flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Please select an overall star rating for your visit.</span>
              </p>
            )}
          </section>

          {/* Specific Clinic Questions */}
          <section className="clinic-card p-6 sm:p-7 space-y-5">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-text-primary">
                Tell Us About Your Visit
              </h2>
              <p className="text-xs sm:text-sm text-text-muted">
                Tap a star from 1 to 5 for each area below.
              </p>
            </div>

            {isLoadingQuestions ? (
              <div className="py-8 flex flex-col items-center justify-center gap-3 text-text-secondary">
                <Loader2 className="h-6 w-6 animate-spin text-clinical-sky" />
                <span className="text-sm">Loading clinic questions...</span>
              </div>
            ) : questionsError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-5 text-center space-y-3">
                <div className="flex justify-center text-rose-500">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <p className="text-sm font-medium text-rose-900">{questionsError}</p>
                <button
                  type="button"
                  onClick={() => void fetchQuestions()}
                  className="inline-flex items-center gap-2 rounded-xl bg-white border border-rose-200 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Try Again</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-border-subtle">
                {questions.map((question) => {
                  const isMissing = missingQuestionIds.includes(question.id);
                  return (
                    <div
                      key={question.id}
                      className={`py-4 first:pt-1 last:pb-1 space-y-2.5 ${
                        isMissing ? 'rounded-xl bg-rose-50/60 px-3 -mx-3' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm sm:text-base font-medium text-text-primary">
                          {question.prompt}
                          {question.isRequired && (
                            <span
                              className="text-clinical-teal ml-1 font-semibold"
                              aria-label="Required"
                            >
                              *
                            </span>
                          )}
                        </p>
                      </div>

                      <div>
                        <StarRating
                          label={question.prompt}
                          value={answers[question.id] ?? null}
                          onChange={(rating) => handleQuestionRate(question.id, rating)}
                          size="md"
                          disabled={isSubmitting}
                        />
                      </div>

                      {isMissing && (
                        <p className="text-xs font-medium text-rose-600 flex items-center gap-1.5">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>Please select a star rating for this question.</span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Comments */}
          <section className="clinic-card p-6 sm:p-7 space-y-2">
            <label
              htmlFor="feedback-comment"
              className="block text-sm font-semibold text-text-primary"
            >
              Comments <span className="font-normal text-text-muted">(Optional)</span>
            </label>
            <textarea
              id="feedback-comment"
              rows={4}
              maxLength={2000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              disabled={isSubmitting}
              placeholder="Share any additional thoughts about your visit..."
              className="w-full rounded-xl border border-border-subtle bg-surface-subtle/60 px-4 py-3 text-sm text-text-primary placeholder:text-text-muted focus:bg-white focus:border-clinical-sky focus:outline-none focus:ring-2 focus:ring-clinical-sky/20 transition-all resize-y"
            />
          </section>

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 flex items-center gap-2.5"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Primary Submit Button */}
          <div className="pt-1 pb-6">
            <button
              type="submit"
              disabled={isSubmitting || isLoadingQuestions}
              className="w-full rounded-2xl bg-gradient-to-r from-clinical-sky to-clinical-teal px-6 py-4 text-base font-semibold text-white shadow-md hover:shadow-lg hover:brightness-[1.03] active:scale-[0.995] disabled:opacity-65 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2.5 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Submitting your feedback...</span>
                </>
              ) : (
                <span>Submit Feedback</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
