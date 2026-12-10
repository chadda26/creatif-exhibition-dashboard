import React, { useState } from 'react';
import { AlertTriangle, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { AUTHORIZED_STAFF_EMAIL, isSupabaseConfigured, supabase } from '../lib/supabase';
import { CreatifLogo } from './CreatifLogo';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState(AUTHORIZED_STAFF_EMAIL);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!supabase) {
      setError('Supabase environment variables are missing. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setError('Enter both staff email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      const signedEmail = data.user?.email?.toLowerCase();
      if (signedEmail && signedEmail !== AUTHORIZED_STAFF_EMAIL) {
        await supabase.auth.signOut();
        setError(
          `Signed-in account (${signedEmail}) is not authorized. Only ${AUTHORIZED_STAFF_EMAIL} is permitted by RLS.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="relative flex flex-col justify-between bg-slate-950 px-8 py-10 text-white lg:w-5/12 lg:px-12 lg:py-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(99,102,241,0.55), transparent 45%), radial-gradient(circle at 80% 80%, rgba(6,182,212,0.4), transparent 45%)',
          }}
        />
        <div className="relative z-10">
          <CreatifLogo darkText={false} />
        </div>

        <div className="relative z-10 my-10 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Protected by Supabase RLS &amp; Staff Auth
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Exhibition Visitor Lead &amp; Brochure Portal
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-300">
            Capture booth visitor inquiries, verify WhatsApp consent, dispatch the official{' '}
            <span className="font-medium text-white">Creatif Technologies</span> brochure via WaBotick, and track
            real-time delivery analytics.
          </p>
        </div>

        <div className="relative z-10 border-t border-slate-800 pt-6 text-xs text-slate-400">
          Creatif Technologies Pvt. Ltd. &bull; Internal Exhibition Staff Access
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex flex-1 items-center justify-center bg-slate-50 px-6 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-slate-900">Staff Sign In</h2>
            <p className="mt-1 text-sm text-slate-500">
              Sign in with your authorized Creatif staff Supabase account.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Supabase environment not configured</p>
                <p className="mt-0.5 text-amber-700">
                  Add <code className="rounded bg-amber-100 px-1">VITE_SUPABASE_URL</code> and{' '}
                  <code className="rounded bg-amber-100 px-1">VITE_SUPABASE_ANON_KEY</code> in{' '}
                  <code className="rounded bg-amber-100 px-1">.env.local</code> to enable authentication.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="staff-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                Staff Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="staff-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="dashboardlogin@gmail.com"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="staff-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter staff password"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-10 pl-10 text-sm text-slate-900 transition outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In to Dashboard'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400">
            Authorized staff email: <span className="font-medium text-slate-600">{AUTHORIZED_STAFF_EMAIL}</span>
          </p>
        </div>
      </div>
    </div>
  );
};
