'use client';

import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/auth/AuthShell';
import { Field, Notice, ResendButton, SubmitButton, apiMessage, isValidEmail, linkClass } from '@/components/auth/AuthForm';
import PasswordInput from '@/components/PasswordInput';
import { useResendVerification, useSignup } from '@/hooks/useApi';

export default function Signup() {
  const signup = useSignup();
  const resendVerification = useResendVerification();
  const [form, setForm] = useState({ fullName: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [sentTo, setSentTo] = useState('');

  const setField = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.fullName.trim().length < 3) next.fullName = 'Enter your full name (at least 3 characters).';
    if (!isValidEmail(form.email)) next.email = 'Enter a valid email address.';
    if (form.password.length < 6) next.password = 'Use at least 6 characters.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const email = form.email.trim().toLowerCase();
    const res = await signup.mutateAsync({ fullName: form.fullName.trim(), email, password: form.password });

    if (res?.ok) setSentTo(email);
    else if (res?.status === 409) setErrors({ taken: true });
    else setErrors({ form: apiMessage(res, 'Signup failed. Please try again.') });
  };

  if (sentTo) {
    return (
      <AuthShell
        title="Check your email"
        subtitle={<>We sent a verification link to <strong className="text-gray-900">{sentTo}</strong>. Open it within 24 hours to finish signing up.</>}
        footer={<>Already verified? <Link href="/login" className={linkClass}>Log in</Link></>}
      >
        <p className="mb-4 text-sm text-gray-600">Can&apos;t find it? Look in your spam folder, or send it again.</p>
        <ResendButton
          startWaiting
          label="Send the link again"
          sentText="Sent. Check your inbox and spam folder."
          onResend={() => resendVerification.mutateAsync({ email: sentTo })}
        />
        <button
          type="button"
          onClick={() => { setSentTo(''); setForm((prev) => ({ ...prev, password: '' })); }}
          className={`mt-5 text-sm cursor-pointer ${linkClass}`}
        >
          Wrong address? Sign up with another email
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="It's free for students and takes a minute."
      footer={<>Already have an account? <Link href="/login" className={linkClass}>Log in</Link></>}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Notice>{errors.form}</Notice>
        {errors.taken && (
          <Notice>
            This email already has an account. <Link href="/login" className="font-semibold underline">Log in</Link> or{' '}
            <Link href="/forgot-password" className="font-semibold underline">reset your password</Link>.
          </Notice>
        )}

        <Field
          id="fullName"
          label="Full name"
          autoComplete="name"
          hint="Shown to organisers and on the leaderboard."
          value={form.fullName}
          error={errors.fullName}
          onChange={setField}
        />
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          error={errors.email}
          onChange={setField}
        />
        <Field
          id="password"
          label="Password"
          input={PasswordInput}
          autoComplete="new-password"
          hint="At least 6 characters."
          value={form.password}
          error={errors.password}
          onChange={setField}
        />
        <SubmitButton pending={signup.isPending} pendingText="Creating account...">Create account</SubmitButton>

        <p className="text-xs text-gray-600 leading-relaxed">
          By creating an account, you agree to the{' '}
          <a href="/terms" target="_blank" className="underline">Terms of Use</a>,{' '}
          <a href="/rules" target="_blank" className="underline">Exam Rules</a> and{' '}
          <a href="/privacy" target="_blank" className="underline">Privacy Policy</a>.
        </p>
      </form>
    </AuthShell>
  );
}
