'use client';

import { Suspense, useContext, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import AuthShell from '@/components/auth/AuthShell';
import { Field, Notice, ResendButton, SubmitButton, apiMessage, isValidEmail, linkClass } from '@/components/auth/AuthForm';
import PasswordInput from '@/components/PasswordInput';
import { SITE } from '@/constants/site';
import { AuthContext } from '@/context/AuthContext';
import { useResendVerification } from '@/hooks/useApi';
import { apiFetch } from '@/lib/api';

/** Confirms the step that sent the student here. */
function ArrivalNotice() {
  const params = useSearchParams();
  if (params.has('verified')) return <Notice type="success">Your email is verified. You can log in now.</Notice>;
  if (params.has('reset')) return <Notice type="success">Your password is changed. Log in with the new one.</Notice>;
  return null;
}

export default function Login() {
  const { login } = useContext(AuthContext);
  const resendVerification = useResendVerification();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState({});
  const [unverifiedEmail, setUnverifiedEmail] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUnverifiedEmail('');

    const next = {};
    if (!isValidEmail(email)) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setPending(true);
    const cleanEmail = email.trim().toLowerCase();
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: cleanEmail, password },
      skipAuthRedirect: true,
    });

    if (res?.status === 200 && res.data?.user) {
      login(res.data.user);
      const redirect = new URLSearchParams(window.location.search).get('redirect');
      const isSafePath = redirect?.startsWith('/') && !redirect.startsWith('//');
      // Full page load so the middleware sees the new cookie
      window.location.href = isSafePath ? redirect : '/dashboard';
      return;
    }

    setPending(false);
    if (res?.status === 403) setUnverifiedEmail(cleanEmail);
    else setErrors({ form: apiMessage(res, 'Login failed. Please try again.') });
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to take exams and see your results."
      footer={
        <div className="space-y-2">
          <p>New to AptiCrack? <Link href="/signup" className={linkClass}>Create an account</Link></p>
          <p>Exam organiser? <a href={`${SITE.adminUrl}/login`} className={linkClass}>Admin login</a></p>
        </div>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Suspense fallback={null}>
          <ArrivalNotice />
        </Suspense>
        <Notice>{errors.form}</Notice>

        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="username"
          placeholder="you@example.com"
          value={email}
          error={errors.email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          id="password"
          label="Password"
          input={PasswordInput}
          autoComplete="current-password"
          value={password}
          error={errors.password}
          onChange={(e) => setPassword(e.target.value)}
          action={<Link href="/forgot-password" className={`text-sm ${linkClass}`}>Forgot password?</Link>}
        />
        <SubmitButton pending={pending} pendingText="Logging in...">Log in</SubmitButton>
      </form>

      {unverifiedEmail && (
        <div className="mt-5 space-y-3">
          <Notice>Verify your email before you log in. Open the link we sent to {unverifiedEmail}, or get a new one.</Notice>
          <ResendButton
            key={unverifiedEmail}
            label="Send a new link"
            sentText="Sent. Check your inbox and spam folder."
            onResend={() => resendVerification.mutateAsync({ email: unverifiedEmail })}
          />
        </div>
      )}
    </AuthShell>
  );
}
