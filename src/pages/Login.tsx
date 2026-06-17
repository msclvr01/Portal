import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';

export function Login() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  const { login, signup, resetPassword, user } = useAppContext();
  const navigate = useNavigate();

  useEffect(() => {
    const savedEmail = localStorage.getItem('promonitor_remembered_email');
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const clearFormMessage = () => setError('');

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setPassword('');
    setConfirmPassword('');
    clearFormMessage();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    clearFormMessage();

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must contain at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setIsSubmitting(true);

    try {
      if (mode === 'signup') {
        const success = await signup(fullName, email, password);
        if (success) {
          setFullName('');
          setPassword('');
          setConfirmPassword('');
          setMode('login');
        }
        return;
      }

      const success = await login(email, password);
      if (!success) return;

      if (rememberMe) {
        localStorage.setItem('promonitor_remembered_email', email.trim());
      } else {
        localStorage.removeItem('promonitor_remembered_email');
      }

      navigate('/');
    } catch (submissionError) {
      console.error(submissionError);
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!forgotEmail.trim()) return;

    const success = await resetPassword(forgotEmail);
    if (success) {
      setForgotEmail('');
      setIsForgotModalOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm">
            <Building2 className="w-7 h-7 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-slate-900">
          {mode === 'login' ? 'Sign in to ProMonitor' : 'Create your account'}
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          Project intelligence for your organization
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="shadow-lg border-slate-200/60">
          <CardContent className="px-6 py-8 sm:px-10">
            <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-md px-3 py-2 text-sm font-medium ${
                  mode === 'login' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`rounded-md px-3 py-2 text-sm font-medium ${
                  mode === 'signup' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                Sign up
              </button>
            </div>

            <form className="space-y-5" onSubmit={handleSubmit}>
              {mode === 'signup' && (
                <Input
                  id="full-name"
                  type="text"
                  label="Full name"
                  autoComplete="name"
                  placeholder="Juan Dela Cruz"
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    clearFormMessage();
                  }}
                  required
                />
              )}

              <Input
                id="email"
                type="email"
                label="Email address"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  clearFormMessage();
                }}
                required
              />

              <Input
                id="password"
                type="password"
                label="Password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="••••••••"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearFormMessage();
                }}
                required
              />

              {mode === 'signup' && (
                <Input
                  id="confirm-password"
                  type="password"
                  label="Confirm password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    clearFormMessage();
                  }}
                  required
                />
              )}

              {error && (
                <div role="alert" className="rounded-md border border-red-100 bg-red-50 p-3 text-sm text-red-600">
                  {error}
                </div>
              )}

              {mode === 'login' && (
                <div className="flex items-center justify-between">
                  <label className="flex cursor-pointer items-center text-sm text-slate-900">
                    <input
                      id="remember-me"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(event) => setRememberMe(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="ml-2">Remember email</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setIsForgotModalOpen(true);
                    }}
                    className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              <Button type="submit" className="w-full py-3 text-base" disabled={isSubmitting}>
                {isSubmitting
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
              </Button>
            </form>

            {mode === 'signup' && (
              <p className="mt-5 rounded-md bg-amber-50 p-3 text-center text-xs text-amber-800">
                New accounts are created with Pending status and must be approved by an administrator before login.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal
        isOpen={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
        title="Reset Password"
      >
        <form onSubmit={handleForgotPassword} className="space-y-4">
          <p className="text-sm text-slate-600">
            Enter your email address to receive a password reset link.
          </p>
          <Input
            label="Email address"
            type="email"
            required
            value={forgotEmail}
            onChange={(event) => setForgotEmail(event.target.value)}
            placeholder="you@company.com"
          />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => setIsForgotModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Send Reset Link</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
