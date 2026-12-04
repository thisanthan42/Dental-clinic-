import {
  AlertCircle,
  AlertTriangle,
  Award,
  ClipboardList,
  LogOut,
  MessageSquareText,
  RefreshCw,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClinicLogo } from '../components/ClinicLogo';
import { FeedbackExplorer } from '../components/FeedbackExplorer';
import { QuestionEditor } from '../components/QuestionEditor';
import { useManagerAuth } from '../context/AuthContext';
import type { AdminStats } from '../types/admin';

type DashboardTab = 'feedbacks' | 'questions';

export function ManagerDashboardPage() {
  const navigate = useNavigate();
  const { email, logout, refreshAuth } = useManagerAuth();

  const [activeTab, setActiveTab] = useState<DashboardTab>('feedbacks');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const fetchStats = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setIsLoadingStats(true);
      }
      setStatsError(null);

      try {
        const response = await fetch('/api/admin/stats', {
          method: 'GET',
          credentials: 'include',
        });

        if (response.status === 401) {
          await refreshAuth();
          navigate('/admin/login', { replace: true });
          return;
        }

        if (!response.ok) {
          throw new Error('Unable to load dashboard summary statistics.');
        }

        const data = (await response.json()) as AdminStats;
        setStats(data);
      } catch (err) {
        if (!options?.silent) {
          const message =
            err instanceof Error
              ? err.message
              : 'Failed to load dashboard metrics. Please try again.';
          setStatsError(message);
        }
      } finally {
        if (!options?.silent) {
          setIsLoadingStats(false);
        }
      }
    },
    [navigate, refreshAuth]
  );

  const handleSilentStatsRefresh = useCallback(
    () => fetchStats({ silent: true }),
    [fetchStats]
  );

  useEffect(() => {
    void fetchStats();
  }, [fetchStats]);

  const handleUnauthorized = useCallback(async () => {
    await refreshAuth();
    navigate('/admin/login', { replace: true });
  }, [navigate, refreshAuth]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/admin/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const navItems: Array<{
    id: DashboardTab;
    label: string;
    icon: typeof MessageSquareText;
  }> = [
    {
      id: 'feedbacks',
      label: 'Patient Feedbacks',
      icon: MessageSquareText,
    },
    {
      id: 'questions',
      label: 'Survey Questions',
      icon: SlidersHorizontal,
    },
  ];

  const hasActionItems = (stats?.needsActionCount ?? 0) > 0;

  return (
    <div className="min-h-screen clinic-bg flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-border-subtle">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <ClinicLogo size="sm" />
            <span className="hidden sm:inline-flex items-center rounded-full bg-sky-50 border border-clinical-sky/20 px-2.5 py-0.5 text-xs font-medium text-clinical-sky-dark">
              Dental Clinic — Manager Portal
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {email && (
              <span className="hidden md:inline-block text-xs sm:text-sm font-medium text-text-secondary bg-surface-subtle border border-border-subtle rounded-full px-3 py-1">
                {email}
              </span>
            )}

            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={isLoggingOut}
              className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-text-secondary hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/50 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{isLoggingOut ? 'Signing out...' : 'Logout'}</span>
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Tab Navigation */}
        <nav
          aria-label="Manager sections"
          className="lg:hidden border-t border-border-subtle bg-surface-subtle/60 px-4 py-2 flex items-center gap-2 overflow-x-auto"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-clinical-sky to-clinical-teal text-white shadow-sm'
                    : 'text-text-secondary hover:text-text-primary hover:bg-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col lg:flex-row gap-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="clinic-card p-3 space-y-1.5 sticky top-24">
            <p className="px-3 pt-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Navigation
            </p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-clinical-sky to-clinical-teal text-white shadow-sm'
                      : 'text-text-secondary hover:text-text-primary hover:bg-surface-subtle'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {email && (
              <div className="pt-4 mt-3 border-t border-border-subtle px-3 pb-1">
                <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Signed in as
                </p>
                <p className="text-xs font-medium text-text-secondary truncate mt-0.5">
                  {email}
                </p>
              </div>
            )}
          </div>
        </aside>

        {/* Dashboard Content */}
        <main className="flex-1 min-w-0 space-y-6 animate-clinic-fade-up">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold text-text-primary">
                {activeTab === 'feedbacks' ? 'Patient Feedbacks' : 'Survey Questions'}
              </h1>
              <p className="text-sm text-text-secondary mt-0.5">
                Monitor clinic satisfaction metrics and manage patient experience insights.
              </p>
            </div>
          </div>

          {/* KPI Summary Cards */}
          {statsError ? (
            <div className="clinic-card p-5 border-rose-200 bg-rose-50/70 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 text-rose-800 text-sm font-medium">
                <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />
                <span>{statsError}</span>
              </div>
              <button
                type="button"
                onClick={() => void fetchStats()}
                className="inline-flex items-center gap-2 rounded-xl bg-white border border-rose-200 px-3.5 py-2 text-xs sm:text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Retry</span>
              </button>
            </div>
          ) : (
            <section
              aria-label="Feedback summary metrics"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
            >
              {/* Total Feedbacks */}
              <div className="clinic-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Total Feedbacks
                  </span>
                  <div className="h-9 w-9 rounded-xl bg-sky-50 border border-clinical-sky/20 flex items-center justify-center text-clinical-sky">
                    <ClipboardList className="h-4 w-4" />
                  </div>
                </div>
                {isLoadingStats ? (
                  <div className="h-8 w-20 rounded-lg bg-slate-200/70 animate-pulse" />
                ) : (
                  <p className="text-2xl sm:text-3xl font-semibold text-text-primary">
                    {stats?.totalFeedback ?? 0}
                  </p>
                )}
                <p className="text-xs text-text-muted">Total patient responses</p>
              </div>

              {/* Average Rating */}
              <div className="clinic-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Average Rating
                  </span>
                  <div className="h-9 w-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-500">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  </div>
                </div>
                {isLoadingStats ? (
                  <div className="h-8 w-24 rounded-lg bg-slate-200/70 animate-pulse" />
                ) : (
                  <p className="text-2xl sm:text-3xl font-semibold text-text-primary">
                    {stats && stats.totalFeedback > 0
                      ? `${stats.averageRating.toFixed(1)} / 5`
                      : '0 / 5'}
                  </p>
                )}
                <p className="text-xs text-text-muted">Overall visit score</p>
              </div>

              {/* Needs Action */}
              <div
                className={`clinic-card p-5 space-y-3 transition-colors ${
                  !isLoadingStats && hasActionItems
                    ? 'border-amber-300 bg-gradient-to-br from-amber-50/80 via-white to-rose-50/60 ring-1 ring-amber-200/70'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-semibold uppercase tracking-wider ${
                      !isLoadingStats && hasActionItems
                        ? 'text-amber-800'
                        : 'text-text-muted'
                    }`}
                  >
                    Needs Action
                  </span>
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                      !isLoadingStats && hasActionItems
                        ? 'bg-rose-100 border border-rose-200 text-rose-600'
                        : 'bg-slate-100 border border-slate-200 text-slate-500'
                    }`}
                  >
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                </div>
                {isLoadingStats ? (
                  <div className="h-8 w-16 rounded-lg bg-slate-200/70 animate-pulse" />
                ) : (
                  <p
                    className={`text-2xl sm:text-3xl font-semibold ${
                      hasActionItems ? 'text-rose-700' : 'text-text-primary'
                    }`}
                  >
                    {stats?.needsActionCount ?? 0}
                  </p>
                )}
                <p
                  className={`text-xs ${
                    !isLoadingStats && hasActionItems
                      ? 'text-amber-800 font-medium'
                      : 'text-text-muted'
                  }`}
                >
                  Unresolved low-rating reviews
                </p>
              </div>

              {/* 5-Star Reviews */}
              <div className="clinic-card p-5 space-y-3 border-teal-200/80 bg-gradient-to-br from-teal-50/50 to-white">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-clinical-teal-dark">
                    5-Star Reviews
                  </span>
                  <div className="h-9 w-9 rounded-xl bg-teal-50 border border-clinical-teal/25 flex items-center justify-center text-clinical-teal">
                    <Award className="h-4 w-4" />
                  </div>
                </div>
                {isLoadingStats ? (
                  <div className="h-8 w-16 rounded-lg bg-slate-200/70 animate-pulse" />
                ) : (
                  <p className="text-2xl sm:text-3xl font-semibold text-clinical-teal-dark">
                    {stats?.fiveStarCount ?? 0}
                  </p>
                )}
                <p className="text-xs text-text-muted">Top-rated patient visits</p>
              </div>
            </section>
          )}

          {/* Tab Content */}
          {activeTab === 'feedbacks' ? (
            <FeedbackExplorer
              stats={stats}
              onStatsChange={setStats}
              onStatsRefresh={handleSilentStatsRefresh}
              onUnauthorized={handleUnauthorized}
            />
          ) : (
            <QuestionEditor onUnauthorized={handleUnauthorized} />
          )}
        </main>
      </div>
    </div>
  );
}
