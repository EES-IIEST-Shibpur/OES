import { NextResponse } from 'next/server';

// Define protected routes
const protectedRoutes = [
  '/dashboard',
  '/exam',
  '/results',
  '/profile',
];

// Define public routes (no auth needed)
const publicRoutes = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/about',
  '/contact',
  '/faq',
  '/rules',
  '/terms',
  '/privacy',
];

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

function isTokenUnexpired(cookie) {
  if (!cookie?.value) return false;
  const payload = decodeJwtPayload(cookie.value);
  if (!payload) return false;
  if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
    return false;
  }
  return true;
}

export function middleware(request) {
  const { pathname } = request.nextUrl;

  // Check if user has a structurally valid, unexpired authentication cookie
  const tokenCookie = request.cookies.get('accessToken');
  const hasValidToken = isTokenUnexpired(tokenCookie);

  // Check if route is protected
  const isProtectedRoute = protectedRoutes.some(route =>
    pathname.startsWith(route)
  );

  // Check if route is public
  const isPublicRoute = publicRoutes.some(route =>
    pathname.startsWith(route)
  );

  // Allow root and public routes
  if (pathname === '/' || isPublicRoute) {
    // If user is already logged in and accessing login/signup, redirect to dashboard
    if (hasValidToken && (pathname === '/login' || pathname === '/signup')) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    const response = NextResponse.next();
    if (tokenCookie && !hasValidToken) {
      response.cookies.delete('accessToken');
    }
    return response;
  }

  // Protect routes that require authentication
  if (isProtectedRoute) {
    if (!hasValidToken) {
      // Redirect to login with return URL and clear expired cookie to prevent redirect loops
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      const response = NextResponse.redirect(loginUrl);
      if (tokenCookie) {
        response.cookies.delete('accessToken');
      }
      return response;
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|images/).*)',
  ],
};
