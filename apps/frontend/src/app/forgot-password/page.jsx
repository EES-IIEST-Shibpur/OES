'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/auth/AuthShell';
import { Field, Notice, SubmitButton, apiMessage, isValidEmail, linkClass } from '@/components/auth/AuthForm';
import { apiFetch } from '@/lib/api';

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email)) return setErrors({ email: 'Enter a valid email address.' });

    setErrors({});
    setPending(true);
    const cleanEmail = email.trim().toLowerCase();
    const res = await apiFetch('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: cleanEmail },
      skipAuthRedirect: true,
    });

    if (res?.status === 200) {
      sessionStorage.setItem('resetEmail', cleanEmail);
      router.push('/reset-password');
      return;
    }
    setPending(false);
    setErrors({ form: apiMessage(res, 'Could not send the code. Please try again.') });
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email you signed up with. We'll send you a 6-digit code."
      footer={<>Remembered it? <Link href="/login" className={linkClass}>Back to login</Link></>}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Notice>{errors.form}</Notice>
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          error={errors.email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <SubmitButton pending={pending} pendingText="Sending code...">Send code</SubmitButton>
      </form>
    </AuthShell>
  );
}
