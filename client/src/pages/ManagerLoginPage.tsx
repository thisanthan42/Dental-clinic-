import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClinicLogo } from '../components/ClinicLogo';
import { useManagerAuth } from '../context/AuthContext';

export function ManagerLoginPage() {
  const navigate = useNavigate();
  const { login } = useManagerAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(trimmedEmail, password);
      navigate('/admin', { replace: true });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to sign in right now. Please try again.';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen clinic-bg flex items-center justify-center px-4 py-10">
      <div className="clinic-card max-w-md w-full p-7 sm:p-9 space-y-7 animate-clinic-fade-up">
        <div className="flex flex-col items-center text-center space-y-4">
          <ClinicLogo size="md" centered />
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
              Manager Portal
            </h1>
            <p className="text-sm text-text-secondary leading-relaxed">
              Sign in to review patient feedback and manage survey questions.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 flex items-start gap-2.5"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="manager-email"
              className="block text-sm font-medium text-text-primary"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail
                className="h-4 w-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="manager-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                disabled={isSubmitting}
                placeholder="admin@dentalclinic.com"
                className="w-full rounded-xl border border-border-subtle bg-surface-subtle/60 pl-10 pr-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:bg-white focus:border-clinical-sky focus:outline-none focus:ring-2 focus:ring-clinical-sky/20 transition-all"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="manager-password"
              className="block text-sm font-medium text-text-primary"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className="h-4 w-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="manager-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                disabled={isSubmitting}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-border-subtle bg-surface-subtle/60 pl-10 pr-11 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:bg-white focus:border-clinical-sky focus:outline-none focus:ring-2 focus:ring-clinical-sky/20 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isSubmitting}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-2 rounded-xl bg-gradient-to-r from-clinical-sky to-clinical-teal px-5 py-3 text-sm font-semibold text-white shadow-sm hover:shadow-md hover:brightness-[1.03] active:scale-[0.995] disabled:opacity-65 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
