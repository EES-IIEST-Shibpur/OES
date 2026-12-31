'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { LayoutDashboard, FileQuestion, ClipboardList, Sparkles, LogOut, Menu, X } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import styles from './AdminLayout.module.css';

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Exams', href: '/exams', icon: ClipboardList },
  { label: 'Question bank', href: '/questions', icon: FileQuestion },
  { label: 'AI drafts', href: '/drafts', icon: Sparkles },
];

export function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { admin, logout } = useAdminAuth();
  const [menuOpen, setMenuOpen] = useState(false); // small screens only
  const email = admin?.email || admin?.data?.email || '';

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className={styles.adminLayout}>
      <a href="#main" className={styles.skipLink}>Skip to content</a>

      <div className={styles.mobileBar}>
        <button
          type="button"
          className={styles.menuButton}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="admin-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <Image src="/images/apticrack-logo-color.svg" alt="AptiCrack" width={120} height={28} priority />
        <span className={styles.adminTag}>Admin</span>
      </div>

      {menuOpen && <div className={styles.scrim} onClick={() => setMenuOpen(false)} />}

      <aside id="admin-menu" className={`${styles.sidebar} ${menuOpen ? styles.open : ''}`}>
        <div className={styles.brand}>
          <Image src="/images/apticrack-logo-color.svg" alt="AptiCrack" width={137} height={32} priority />
          <span className={styles.adminTag}>Admin</span>
        </div>

        <nav aria-label="Main">
          <ul className={styles.navMenu}>
            {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
              const isActive = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isActive ? 'page' : undefined}
                    className={`${styles.navLink} ${isActive ? styles.active : ''}`}
                    onClick={() => setMenuOpen(false)}
                  >
                    <Icon size={18} aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={styles.sidebarFooter}>
          <p className={styles.account} title={email}>
            <span>Signed in as</span>
            {email || 'Admin'}
          </p>
          <button type="button" className={styles.logoutBtn} onClick={handleLogout}>
            <LogOut size={17} aria-hidden="true" /> Log out
          </button>
          <p className={styles.version}>Version {process.env.NEXT_PUBLIC_APP_VERSION}</p>
        </div>
      </aside>

      <main id="main" className={styles.mainContent}>
        {children}
      </main>
    </div>
  );
}
