'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/auth/AuthShell';
import { Field, Notice, ResendButton, SubmitButton, apiMessage, linkClass } from '@/components/auth/AuthForm';
import PasswordInput from '@/components/PasswordInput';
import { useResetPassword } from '@/hooks/useApi';
import { apiFetch } from '@/lib/api';

export default function ResetPassword() {
  const router = useRouter();
  const resetPassword = useResetPassword();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const storedEmail = sessionStorage.getItem('resetEmail');
    if (!storedEmail) {
      router.replace('/forgot-password');
      return;
    }
    let active = true;
    queueMicrotask(() => {
      if (active) setEmail(storedEmail);
    });
    return () => { active = false; };
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (otp.length !== 6) next.otp = 'Enter the 6-digit code from the email.';
    if (newPassword.length < 6) next.newPassword = 'Use at least 6 characters.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const res = await resetPassword.mutateAsync({ email, otp, newPassword });
    if (res?.status === 200) {
      sessionStorage.removeItem('resetEmail');
      router.push('/login?reset=1');
    } else {
      setErrors({ form: apiMessage(res, 'Could not reset your password. Please try again.') });
    }
  };

  return (
    <AuthShell
      title="Enter your code"
      subtitle={<>If <strong className="text-gray-900">{email || 'your email'}</strong> has an account, we sent it a 6-digit code. It works for 15 minutes.</>}
      footer={<>Wrong email? <Link href="/forgot-password" className={linkClass}>Use a different one</Link></>}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Notice>{errors.form}</Notice>
        <Field
          id="otp"
          label="6-digit code"
          inputMode="numeric"
          autoComplete="one-time-code"
          className="tracking-[0.4em] font-mono"
          value={otp}
          error={errors.otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
        <Field
          id="newPassword"
          label="New password"
          input={PasswordInput}
          autoComplete="new-password"
          hint="At least 6 characters."
          value={newPassword}
          error={errors.newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <SubmitButton pending={resetPassword.isPending} pendingText="Changing password...">Change password</SubmitButton>
      </form>
      <div className="mt-3">
        <ResendButton
          startWaiting
          label="Send a new code"
          sentText="Sent. Use the newest code; older ones no longer work."
          onResend={() => apiFetch('/api/auth/forgot-password', { method: 'POST', body: { email }, skipAuthRedirect: true })}
        />
      </div>
    </AuthShell>
  );
}
