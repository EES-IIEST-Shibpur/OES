'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { LayoutDashboard, FileQuestion, ClipboardList, Sparkles } from 'lucide-react';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import styles from './AdminLayout.module.css';

export function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { admin, logout } = useAdminAuth();

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const navItems = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Manage Questions', href: '/questions', icon: FileQuestion },
    { label: 'AI Question Drafts', href: '/drafts', icon: Sparkles },
    { label: 'Manage Exams', href: '/exams', icon: ClipboardList },
  ];

  const getInitials = () => {
    const email = admin?.email || admin?.data?.email;
    if (email) {
      return email.charAt(0).toUpperCase();
    }
    return 'A';
  };

  return (
    <div className={styles.adminLayout}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <h2>Admin Panel</h2>
          <p>OES Management</p>
        </div>

        <nav>
          <ul className={styles.navMenu}>
            {navItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
              const Icon = item.icon;
              return (
                <li key={item.href} className={styles.navItem}>
                  <Link
                    href={item.href}
                    className={`${styles.navLink} ${isActive ? styles.active : ''}`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.userInfo}>
            <div className={styles.userAvatar}>{getInitials()}</div>
            <div className={styles.userDetails}>
              <h4>Admin</h4>
              <p>{admin?.email || admin?.data?.email || 'admin@oes.com'}</p>
            </div>
          </div>
          <button className={styles.logoutBtn} onClick={handleLogout}>
            Logout
          </button>
        </div>
      </aside>

      <main className={styles.mainContent}>
        {children}
      </main>
    </div>
  );
}
