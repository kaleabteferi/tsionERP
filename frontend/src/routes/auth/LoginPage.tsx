import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Wheat, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { FormField, Input } from '../../components/ui/Field';
import { ApiError } from '../../api/client';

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
      setError(err instanceof ApiError ? err.message : 'Could not sign in. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-surface-900 px-4 relative overflow-hidden">
      <div
        className="absolute inset-0 opacity-40"
        style={{
          background: 'radial-gradient(circle at 20% 20%, var(--brand-800) 0%, transparent 45%), radial-gradient(circle at 85% 75%, var(--brand-900) 0%, transparent 40%)',
        }}
        aria-hidden="true"
      />

      <div className="w-full max-w-sm relative">
        <div className="flex flex-col items-center mb-7">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-lg mb-4">
            <Wheat size={22} strokeWidth={2} />
          </div>
          <div className="text-lg font-semibold text-surface-text">Tsion Rice ERP</div>
          <div className="text-xs text-surface-text-tertiary mt-0.5">Distribution & Credit Management</div>
        </div>

        <form onSubmit={onSubmit} className="bg-bg-primary rounded-xl shadow-lg p-6">
          <FormField label="Email" required>
            <Input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
          </FormField>
          <FormField label="Password" required>
            <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </FormField>
          {error && (
            <div className="flex items-center gap-2 text-[12px] text-danger-text mb-3.5 bg-danger-bg border border-danger-border/60 rounded-md px-2.5 py-2">
              <AlertCircle size={14} className="shrink-0" />
              {error}
            </div>
          )}
          <Button type="submit" variant="primary" size="md" loading={submitting} className="w-full">
            Sign in
          </Button>
        </form>
      </div>
    </div>
  );
}
