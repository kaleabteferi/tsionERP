import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { FormField, Input } from '../../components/ui/Field';
import { ApiError } from '../../api/client';
import { fmtEthiopian } from '../../lib/ethiopianDate';

export function LoginPage() {
  const { status, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated') {
    const from = (location.state as { from?: string } | null)?.from ?? '/';
    return <Navigate to={from} replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#f5f0e7]">
      <div className="absolute inset-0 opacity-[0.035]" style={{ backgroundImage: 'radial-gradient(#54251b 1px, transparent 1px)', backgroundSize: '18px 18px' }} />

      <main className="relative min-h-dvh grid lg:grid-cols-[58%_42%]">
        <section className="relative hidden lg:flex items-center justify-center overflow-hidden bg-[#2d1712] px-14">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(193,150,74,.22),transparent_28%),radial-gradient(circle_at_85%_80%,rgba(143,72,48,.24),transparent_30%)]" />
          <div className="absolute -left-24 top-16 h-72 w-72 rounded-full border border-[#d7c38f]/10" />
          <div className="absolute -left-14 top-28 h-52 w-52 rounded-full border border-[#d7c38f]/10" />

          <div className="relative z-10 w-full max-w-[760px] text-center">
            <img src={`${import.meta.env.BASE_URL}tsion-logo.svg`} alt="Tsion Parboiled Brown Rice" className="mx-auto w-full max-w-[680px]" />
            <div className="mx-auto mt-5 h-px w-28 bg-gradient-to-r from-transparent via-[#d7b96a] to-transparent" />
            <p className="mx-auto mt-6 max-w-xl text-[15px] leading-7 text-[#eadfc8]/75">
              Delivery, inventory, credit and sales management for Tsion Parboiled Brown Rice.
            </p>
          </div>

          <p className="absolute bottom-8 left-14 text-[11px] uppercase tracking-[0.24em] text-[#cbb98b]/55">
            {fmtEthiopian(new Date())}
          </p>
        </section>

        <section className="flex items-center justify-center px-5 py-10 sm:px-10">
          <div className="w-full max-w-[390px]">
            <div className="mb-10 text-center lg:text-left">
              <img src={`${import.meta.env.BASE_URL}tsion-logo.svg`} alt="Tsion" className="mx-auto mb-7 w-[220px] lg:hidden" />
              <div className="hidden lg:block mb-8">
                <div className="h-1 w-10 rounded-full bg-[#8e3827]" />
              </div>
              <h1 className="text-[32px] font-semibold tracking-[-0.04em] text-[#2d241f]">Welcome back</h1>
              <p className="mt-2 text-[13.5px] leading-6 text-[#74685e]">Sign in to manage your operations.</p>
            </div>

            <form onSubmit={onSubmit} noValidate={false} className="rounded-[20px] border border-[#ded5c5] bg-white/80 p-5 shadow-[0_20px_60px_rgba(74,49,35,.10)] backdrop-blur-sm sm:p-7">
              <FormField label="Email address" required>
                <Input type="email" required autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@tsion.et" className="h-12 rounded-[10px] bg-white" />
              </FormField>
              <FormField label="Password" required>
                <Input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 rounded-[10px] bg-white" />
              </FormField>
              {error && (
                <div role="alert" className="mb-4 flex items-start gap-2 rounded-[10px] bg-[#fbe9e7] px-3 py-3 text-[12.5px] text-[#a3221d]">
                  <AlertCircle size={15} className="mt-px shrink-0" />
                  {error}
                </div>
              )}
              <Button type="submit" variant="primary" loading={submitting} className="mt-1 h-12 w-full rounded-[10px] bg-[#7d2d20] text-[14px] hover:bg-[#642217]">
                Sign in
              </Button>
            </form>

            <p className="mt-6 text-center text-[11.5px] text-[#958879] lg:text-left">
              Authorized personnel only
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
