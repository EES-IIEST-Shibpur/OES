'use client';

import { useState, useEffect, Suspense } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import styles from '../login.module.css';

/**
 * PUBLIC ROUTE: Login Page
 * 
 * Behavior:
 * - If already authenticated → redirect to dashboard
 * - On successful login → redirect to ?redirect param or /dashboard
 * - Uses router.replace to avoid back button issues
 */
function getSafeRedirect(searchParams) {
  const raw = searchParams.get('redirect');
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/dashboard';
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isAuthenticated, isLoading: authLoading, error: authError } = useAdminAuth();
  
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [localError, setLocalError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);

  // Redirect if already authenticated
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace(getSafeRedirect(searchParams));
    }
  }, [isAuthenticated, authLoading, router, searchParams]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setLocalError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    // Validation
    if (!formData.email.trim()) {
      setLocalError('Email is required');
      return;
    }

    if (!formData.password.trim()) {
      setLocalError('Password is required');
      return;
    }

    setIsSubmitting(true);
    const slowTimer = setTimeout(() => setIsSlow(true), 5000);

    try {
      const result = await login(formData.email.trim(), formData.password);

      if (result?.success) {
        // Login updates context state synchronously
        // Now redirect (context will show isAuthenticated=true)
        router.replace(getSafeRedirect(searchParams));
      } else {
        // Login failed, error is set in context
        setLocalError(result?.error || 'Login failed');
      }
    } catch (err) {
      setLocalError('An unexpected error occurred');
    } finally {
      clearTimeout(slowTimer);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  // Don't show login form if already authenticated (will redirect)
  if (isAuthenticated) {
    return null;
  }

  const displayError = localError || authError;

  return (
    <div className={styles.loginContainer}>
      <div className={styles.loginCard}>
        <div className={styles.loginHeader}>
          <Image
            src="/images/apticrack-logo-color.svg"
            alt="AptiCrack"
            width={171}
            height={40}
            priority
            style={{ margin: '0 auto 1.25rem' }}
          />
          <h1>Admin login</h1>
          <p>For exam organisers. Students log in on the student site.</p>
        </div>

        {displayError && (
          <div className={`alert alert-error ${styles.error}`} role="alert">{displayError}</div>
        )}

        <form onSubmit={handleSubmit}>
          <div className={styles.formGroup}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              disabled={isSubmitting}
              autoComplete="username"
              placeholder="you@example.com"
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              value={formData.password}
              onChange={handleChange}
              disabled={isSubmitting}
              autoComplete="current-password"
            />
            <label className={styles.showPassword}>
              <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
              Show password
            </label>
          </div>

          <button
            type="submit"
            className={`btn btn-primary ${styles.loginButton}`}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Logging in…' : 'Log in'}
          </button>
          {isSlow && (
            <p className={styles.slowHint} role="status">The server is waking up. This can take up to a minute.</p>
          )}
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className={styles.loginContainer}>
        <div className={styles.loginCard}>
          <div className={styles.loginHeader}>
            <h1>Loading...</h1>
          </div>
        </div>
      </div>
    }>
      <LoginPageContent />
    </Suspense>
  );
}