import { NextResponse } from 'next/server';

/**
 * MIDDLEWARE: First-pass route protection hint
 * 
 * Purpose: Fast server-side redirect BEFORE React loads
 * 
 * Important:
 * - This is a HINT, not the final guard
 * - Client-side ProtectedAdminRoute is the real guard
 * - Middleware checks cookie presence (not validity)
 * - Prevents flash of protected content for unauthenticated users
 * 
 * Flow:
 * 1. If accessing /login WITH cookie → redirect to /dashboard
 * 2. If accessing protected route WITHOUT cookie → redirect to /login?redirect=path
 * 3. Otherwise → allow request through
 */

// Public routes that don't need authentication
const publicRoutes = ['/login'];

// Protected routes that require authentication
const protectedRoutes = ['/dashboard', '/exams', '/questions', '/drafts'];

function decodeJwtPayload(tokenValue) {
  try {
    const parts = tokenValue.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isAdminTokenUnexpired(cookie) {
  if (!cookie?.value) return false;
  const payload = decodeJwtPayload(cookie.value);
  if (!payload) return false;
  if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
    return false;
  }
  return payload.role === 'ADMIN';
}

export function middleware(request) {
  const { pathname } = request.nextUrl;

  const tokenCookie = request.cookies.get('accessToken');
  const hasValidAdminToken = isAdminTokenUnexpired(tokenCookie);

  const isPublicRoute = publicRoutes.some(route => pathname.startsWith(route));
  const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route));

  // CASE 1: Valid admin token accessing login -> redirect to dashboard
  if (hasValidAdminToken && pathname === '/login') {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // CASE 2: No valid admin token accessing protected route -> redirect to login
  if (!hasValidAdminToken && isProtectedRoute) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    const response = NextResponse.redirect(loginUrl);
    if (tokenCookie) {
      response.cookies.delete('accessToken');
    }
    return response;
  }

  // CASE 3: Allow everything else (root, public routes, static assets)
  const response = NextResponse.next();
  if (isPublicRoute && tokenCookie && !hasValidAdminToken) {
    response.cookies.delete('accessToken');
  }
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico, images folder
     */
    '/((?!_next/static|_next/image|favicon.ico|images/).*)',
  ],
};
