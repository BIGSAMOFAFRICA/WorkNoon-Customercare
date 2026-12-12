import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/authApi';

interface CustomerLoginPageProps {
  onSwitchToRegister: () => void;
  onSwitchToAdmin: () => void;
}

export function CustomerLoginPage({
  onSwitchToRegister,
  onSwitchToAdmin,
}: CustomerLoginPageProps) {
  const { loginCustomer } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await loginCustomer({ email, password });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to sign in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoCustomer = () => {
    setEmail('elena.vance@northstar-ops.com');
    setPassword('CustomerPassword123!');
    setError(null);
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase">
            WORKNOON
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Sign in to Customer Portal
          </h1>
          <p className="text-sm text-slate-600">
            Access your refund requests, order eligibility, and support history.
          </p>
        </div>

        <Card padding="lg" className="space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="customer-email"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="customer-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="customer-password"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="customer-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {import.meta.env.DEV && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-[#0F172A]">Dev Demo:</span>{' '}
                  elena.vance@northstar-ops.com
                </div>
                <button
                  type="button"
                  onClick={fillDemoCustomer}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Use Demo
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
            New to Worknoon?{' '}
            <button
              type="button"
              onClick={onSwitchToRegister}
              className="font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              Create a customer account
            </button>
          </div>
        </Card>

        <div className="text-center">
          <button
            type="button"
            onClick={onSwitchToAdmin}
            className="text-xs font-medium text-slate-500 hover:text-[#0F172A] cursor-pointer"
          >
            Worknoon Support Administrator? Sign in here →
          </button>
        </div>
      </div>
    </div>
  );
}
