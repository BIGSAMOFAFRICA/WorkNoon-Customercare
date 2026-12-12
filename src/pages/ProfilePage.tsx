import { useState, type FormEvent } from 'react';
import {
  Bell,
  Building2,
  CheckCircle2,
  CreditCard,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import type { CustomerProfile } from '../types/portal';

interface ProfilePageProps {
  profile: CustomerProfile;
  onUpdateProfile: (updated: CustomerProfile) => void;
}

export function ProfilePage({ profile, onUpdateProfile }: ProfilePageProps) {
  const [formState, setFormState] = useState<CustomerProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);

  const initials = formState.fullName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    onUpdateProfile(formState);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const toggleNotification = (
    key: keyof CustomerProfile['notifications']
  ) => {
    setFormState((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [key]: !prev.notifications[key],
      },
    }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Profile"
        description="Manage your contact details, default refund payout preferences, and alert settings."
      />

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Profile preferences updated for this session.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-12">
        {/* Left Identity Summary */}
        <div className="space-y-6 lg:col-span-4">
          <Card className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-lg font-semibold text-white">
                {initials}
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  {formState.fullName}
                </h2>
                <p className="text-xs font-medium text-indigo-600">
                  {formState.tier}
                </p>
                <p className="text-xs text-slate-500">ID: {formState.id}</p>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-slate-400" />
                <span>{formState.company}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-slate-400" />
                <span>{formState.location}</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-500" />
                <span>Member since {formState.memberSince}</span>
              </div>
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4.5 w-4.5 text-indigo-600" />
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Refund Payout Methods
              </h3>
            </div>
            <div className="space-y-2 text-xs">
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
                <p className="font-semibold text-[#0F172A]">Primary Method</p>
                <p className="mt-0.5 text-slate-600">
                  {formState.defaultPayoutMethod}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="font-semibold text-[#0F172A]">Instant Fallback</p>
                <p className="mt-0.5 text-slate-600">
                  {formState.backupPayoutMethod}
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Right Editable Settings */}
        <div className="space-y-6 lg:col-span-8">
          <Card className="space-y-5">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Contact &amp; Account Information
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={formState.fullName}
                  onChange={(e) =>
                    setFormState({ ...formState, fullName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-company"
                  className="block text-xs font-medium text-slate-700"
                >
                  Company / Organization
                </label>
                <input
                  id="profile-company"
                  type="text"
                  value={formState.company}
                  onChange={(e) =>
                    setFormState({ ...formState, company: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-email"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
                >
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  <span>Email Address</span>
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={formState.email}
                  onChange={(e) =>
                    setFormState({ ...formState, email: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-phone"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
                >
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span>Phone Number</span>
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={formState.phone}
                  onChange={(e) =>
                    setFormState({ ...formState, phone: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4.5 w-4.5 text-indigo-600" />
              <h3 className="text-base font-semibold text-[#0F172A]">
                Notification Preferences
              </h3>
            </div>

            <div className="divide-y divide-slate-100">
              {(
                [
                  {
                    key: 'emailUpdates',
                    title: 'Email status updates',
                    desc: 'Receive email notifications whenever your refund request advances.',
                  },
                  {
                    key: 'smsAlerts',
                    title: 'SMS action alerts',
                    desc: 'Get text alerts if return drop-off or photo verification is needed.',
                  },
                  {
                    key: 'instantPayoutAlerts',
                    title: 'Payout settlement confirmations',
                    desc: 'Be notified the moment funds are released to your card or wallet.',
                  },
                  {
                    key: 'weeklyDigest',
                    title: 'Monthly account summary',
                    desc: 'Receive a consolidated monthly summary of orders and refunds.',
                  },
                ] as const
              ).map((item) => {
                const enabled = formState.notifications[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#0F172A]">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => toggleNotification(item.key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        enabled ? 'bg-indigo-600' : 'bg-slate-200'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                          enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <Button type="submit">Save Changes</Button>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
}
