'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import AuthShell from '@/components/auth/AuthShell';
import { Field, Notice, ResendButton, apiMessage, isValidEmail, linkClass } from '@/components/auth/AuthForm';
import { useResendVerification, useVerifyEmail } from '@/hooks/useApi';

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<AuthShell title="Verifying your email" subtitle="This usually takes a few seconds." />}>
      <VerifyEmail />
    </Suspense>
  );
}

function VerifyEmail() {
  const token = useSearchParams().get('token');
  const router = useRouter();
  const verifyEmail = useVerifyEmail();
  const resendVerification = useResendVerification();
  const [status, setStatus] = useState(token ? 'loading' : 'error'); // loading | success | error
  const [message, setMessage] = useState(token ? '' : 'This link is incomplete. Open the full link from your email.');
  const [email, setEmail] = useState('');
  const startedRef = useRef(false);

  useEffect(() => {
    if (!token || startedRef.current) return;
    startedRef.current = true;

    verifyEmail.mutateAsync({ token, body: {} }).then((res) => {
      if (res?.ok) {
        setStatus('success');
        setTimeout(() => router.push('/login?verified=1'), 2000);
      } else {
        setStatus('error');
        setMessage(apiMessage(res, 'This link did not work. It may have expired.'));
      }
    });
  }, [token, router, verifyEmail]);

  if (status === 'loading') {
    return (
      <AuthShell title="Verifying your email" subtitle="This usually takes a few seconds. If the server is waking up, it can take up to a minute.">
        <div role="status" aria-label="Verifying" className="w-8 h-8 rounded-full border-[3px] border-gray-200 border-t-(--color-primary) animate-spin" />
      </AuthShell>
    );
  }

  if (status === 'success') {
    return (
      <AuthShell title="Email verified" subtitle="Your account is ready.">
        <Notice type="success">
          Taking you to login. <Link href="/login?verified=1" className="font-semibold underline">Go now</Link>
        </Notice>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="We couldn't verify your email"
      subtitle="Enter your email and we'll send you a new link."
      footer={<>Already verified? <Link href="/login" className={linkClass}>Log in</Link></>}
    >
      <div className="space-y-5">
        <Notice>{message}</Notice>
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <ResendButton
          label="Send a new link"
          sentText="If this account still needs verifying, a new link is on its way. Check your spam folder too."
          onResend={async () =>
            isValidEmail(email)
              ? resendVerification.mutateAsync({ email: email.trim().toLowerCase() })
              : { ok: false, data: { message: 'Enter a valid email address.' } }
          }
        />
      </div>
    </AuthShell>
  );
}
