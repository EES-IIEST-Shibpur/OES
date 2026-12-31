'use client';

import { useContext, useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AuthContext } from '@/context/AuthContext';
import { User, LayoutDashboard, LogIn, UserPlus, LogOut, ChevronDown, ChevronUp, ChartColumn } from 'lucide-react';

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isLoading, logout } = useContext(AuthContext);
  const firstName = user?.data?.fullName?.trim().split(/\s+/)[0];
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }

    const closeOnEscape = (event) => event.key === 'Escape' && setDropdownOpen(false);

    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', closeOnEscape);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [dropdownOpen]);

  return (
    <header className="w-full border-b bg-white print:hidden">
      <div className="max-w-7xl mx-auto flex justify-between items-center gap-3 py-3 px-4 sm:px-6">
        <Link href="/" aria-label="AptiCrack home" className="shrink-0">
          <Image
            src="/images/apticrack-logo-color.svg"
            alt="AptiCrack"
            width={1096}
            height={256}
            priority
            className="h-7 sm:h-8 w-auto"
          />
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          {!isLoading && (
            <>
              {isAuthenticated ? (
                <>
                  <nav aria-label="Main" className="hidden sm:flex items-center gap-1 mr-1">
                    {[['/dashboard', 'Exams'], ['/results', 'Results']].map(([href, label]) => (
                      <Link
                        key={href}
                        href={href}
                        aria-current={pathname === href ? 'page' : undefined}
                        className="px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 aria-[current=page]:text-(--color-primary) aria-[current=page]:bg-(--color-primary-light)"
                      >
                        {label}
                      </Link>
                    ))}
                  </nav>

                  {/* Dropdown Menu */}
                  <div className="relative" ref={dropdownRef}>
                    <button
                      type="button"
                      aria-label="Account menu"
                      aria-expanded={dropdownOpen}
                      onClick={() => setDropdownOpen(!dropdownOpen)}
                      className="flex items-center gap-2 h-10 px-3 rounded-lg border border-gray-300 text-sm font-medium text-gray-800 hover:bg-gray-50 transition cursor-pointer"
                    >
                      <User aria-hidden="true" className="w-4 h-4" />
                      {firstName && <span className="max-w-28 truncate">{firstName}</span>}
                      {dropdownOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    {/* Dropdown Content */}
                    {dropdownOpen && (
                      <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
                        {/* Profile */}
                        <button
                          onClick={() => {
                            router.push('/profile');
                            setDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 hover:bg-gray-100 transition border-b border-gray-100 cursor-pointer"
                        >
                          <User className="w-4 h-4" />
                          Profile
                        </button>

                        {/* Dashboard */}
                        <button
                          onClick={() => {
                            router.push('/dashboard');
                            setDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 hover:bg-gray-100 transition border-b border-gray-100 cursor-pointer"
                        >
                          <LayoutDashboard className="w-4 h-4" />
                          Exams
                        </button>
                        
                        {/* Results */}
                        <button
                          onClick={() => {
                            router.push('/results');
                            setDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 hover:bg-gray-100 transition border-b border-gray-100 cursor-pointer"
                        >
                          <ChartColumn className="w-4 h-4" />
                          Results
                        </button>

                        {/* Logout */}
                        <button
                          onClick={() => {
                            logout();
                            router.push('/');
                            setDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          Log out
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <button
                    onClick={() => router.push('/login')}
                    className="flex items-center gap-2 h-10 px-3 sm:px-4 rounded-lg text-sm font-medium text-gray-800 hover:bg-gray-100 transition cursor-pointer"
                  >
                    <LogIn aria-hidden="true" className="w-4 h-4 hidden sm:block" />
                    Log in
                  </button>
                  <button
                    onClick={() => router.push('/signup')}
                    className="flex items-center gap-2 h-10 px-3 sm:px-4 rounded-lg text-sm font-semibold bg-[#2E8540] text-white hover:bg-(--color-primary-hover) transition cursor-pointer"
                  >
                    <UserPlus aria-hidden="true" className="w-4 h-4 hidden sm:block" />
                    Sign up
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
