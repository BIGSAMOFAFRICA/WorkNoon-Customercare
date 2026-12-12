import { useEffect, useState } from 'react';
import {
  Activity,
  LogOut,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';

interface AdminMetrics {
  totalCustomers: number;
  totalAdmins: number;
  systemStatus: string;
}

export function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/dashboard', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Failed to load admin metrics');
        }
        return res.json();
      })
      .then((data) => {
        if (active && data?.metrics) {
          setMetrics(data.metrics);
        }
      })
      .catch(() => {
        if (active) {
          setError('Unable to reach admin API endpoint.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-[#0F172A]">
      {/* Admin Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F172A] text-white">
              <ShieldCheck className="h-4.5 w-4.5 text-indigo-400" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-wider text-[#0F172A]">
                WORKNOON
              </span>
              <span className="ml-2 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                Admin Console
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-[#0F172A]">
                {user?.fullName}
              </p>
              <p className="text-[11px] text-slate-500">{user?.email}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void logout()}>
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          title="Administrator Dashboard"
          description="Protected operations workspace. Only authenticated ADMIN accounts can access this view."
        />

        {error && (
          <Card className="border-amber-200 bg-amber-50 text-sm text-amber-800">
            {error}
          </Card>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="space-y-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">
                Registered Customers
              </span>
              <Users className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-semibold text-[#0F172A]">
              {metrics ? metrics.totalCustomers : '—'}
            </p>
            <p className="text-xs text-slate-500">
              Active customer portal accounts
            </p>
          </Card>

          <Card className="space-y-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">
                Admin Operators
              </span>
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-semibold text-[#0F172A]">
              {metrics ? metrics.totalAdmins : '—'}
            </p>
            <p className="text-xs text-slate-500">
              Role-verified administrator accounts
            </p>
          </Card>

          <Card className="space-y-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">
                Auth &amp; Session Guard
              </span>
              <Activity className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-semibold text-emerald-700 capitalize">
              {metrics ? metrics.systemStatus : 'Active'}
            </p>
            <p className="text-xs text-slate-500">
              HttpOnly JWT + Role Middleware
            </p>
          </Card>
        </div>

        <Card className="space-y-2">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Next Phases Ready
          </h2>
          <p className="text-sm text-slate-600">
            Authentication and role-based access control are active. Refund queue triage,
            AI policy review, and customer management modules can now be mounted securely
            under <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">/api/admin/*</code>.
          </p>
        </Card>
      </main>
    </div>
  );
}
