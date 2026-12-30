import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChefHat, GraduationCap, LogIn, ShieldCheck, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { getHomePathForRole } from '../../utils/format.js';

const DEMO_ACCOUNTS = [
  {
    label: 'Student',
    email: 'student@canteen.edu',
    password: 'Student@123',
    icon: GraduationCap,
    color: 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100',
  },
  {
    label: 'Kitchen',
    email: 'kitchen@canteen.edu',
    password: 'Kitchen@123',
    icon: ChefHat,
    color: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
  },
  {
    label: 'Admin',
    email: 'admin@canteen.edu',
    password: 'Admin@123',
    icon: ShieldCheck,
    color: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.name}!`);
      const target = location.state?.from;
      if (target && target !== '/login' && user.role === 'STUDENT') {
        navigate(target, { replace: true });
      } else {
        navigate(getHomePathForRole(user.role), { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-10">
      <div className="card p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-600 text-white shadow-sm">
            <UtensilsCrossed className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Sign in to CampusBite</h1>
          <p className="mt-1 text-sm text-slate-500">
            Order ahead, track your token, or manage the canteen.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@canteen.edu"
              className="input-field"
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="input-field"
              required
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            <LogIn className="h-4 w-4" />
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          New student?{' '}
          <Link to="/register" className="font-semibold text-orange-600 hover:underline">
            Create an account
          </Link>
        </p>

        {/* Demo Account Quick Fill */}
        <div className="mt-6 border-t border-stone-100 pt-5">
          <p className="mb-2.5 text-center text-xs font-semibold uppercase tracking-wide text-slate-400">
            Quick Fill Demo Logins
          </p>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.label}
                  type="button"
                  onClick={() => fillDemo(acc)}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${acc.color}`}
                >
                  <Icon className="h-4 w-4" />
                  {acc.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
