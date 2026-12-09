import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Landmark, Lock, Mail } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.tsx';

const DEMO_ACCOUNTS = [
  {
    name: 'Elena Vance',
    role: 'Program Officer',
    email: 'elena@foundation.org',
    password: 'GrantOfficer2026!',
    note: 'Full portfolio & alerts',
  },
  {
    name: 'Marcus Sterling',
    role: 'Program Officer',
    email: 'marcus@foundation.org',
    password: 'GrantOfficer2026!',
    note: 'Second program officer',
  },
  {
    name: 'Dr. Priya Nair',
    role: 'Reviewer',
    email: 'priya@reviewers.org',
    password: 'Reviewer2026!',
    note: '5/5 active limit',
  },
  {
    name: 'Julian Mercer',
    role: 'Reviewer',
    email: 'julian@reviewers.org',
    password: 'Reviewer2026!',
    note: 'Has overdue review',
  },
  {
    name: 'Sofia Alverez',
    role: 'Reviewer',
    email: 'sofia@reviewers.org',
    password: 'Reviewer2026!',
    note: 'Declared COI demo',
  },
  {
    name: 'David Kim',
    role: 'Reviewer',
    email: 'david@reviewers.org',
    password: 'Reviewer2026!',
    note: 'Has saved draft review',
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (acct: (typeof DEMO_ACCOUNTS)[number]) => {
    setEmail(acct.email);
    setPassword(acct.password);
    setError('');
    setSubmitting(true);
    try {
      await login(acct.email, acct.password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full mx-auto grid grid-cols-1 md:grid-cols-2 bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center gap-2.5 mb-6">
            <div className="w-9 h-9 rounded-lg bg-emerald-800 flex items-center justify-center text-white">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl leading-none text-stone-900">GrantFlow</h1>
              <p className="text-xs text-stone-500 mt-0.5">Philanthropic Review Workspace</p>
            </div>
          </div>

          <h2 className="text-2xl font-display text-stone-900 mb-1">Sign in to continue</h2>
          <p className="text-sm text-stone-500 mb-6">
            Access grant applications, independent peer reviews, and funding round decisions.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@foundation.org"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        <div className="bg-stone-50 border-t md:border-t-0 md:border-l border-stone-200 p-8 sm:p-10">
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800 mb-2">
            Demo Environment Accounts
          </div>
          <p className="text-xs text-stone-500 mb-4 leading-relaxed">
            Click any account below to sign in immediately and verify role permissions, active
            assignment limits, conflicts of interest, and overdue review alerts.
          </p>

          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                disabled={submitting}
                onClick={() => quickLogin(acct)}
                className="w-full text-left p-3 rounded-xl bg-white border border-stone-200 hover:border-emerald-600 transition-all flex items-center justify-between group cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-stone-900 group-hover:text-emerald-900">
                      {acct.name}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                        acct.role === 'Program Officer'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {acct.role}
                    </span>
                  </div>
                  <div className="text-xs text-stone-500 truncate mt-0.5">
                    {acct.email} · {acct.note}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-300 group-hover:text-emerald-700 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
