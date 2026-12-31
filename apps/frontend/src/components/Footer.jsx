import Image from 'next/image';
import Link from 'next/link';
import { SITE } from '@/constants/site';

const ADMIN_URL =
  process.env.NEXT_PUBLIC_ADMIN_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : null);

const COLUMNS = [
  {
    title: 'Platform',
    links: [
      { href: '/dashboard', label: 'Dashboard' },
      { href: '/results', label: 'Results' },
      { href: '/about', label: 'About' },
      { href: '/faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Rules & Legal',
    links: [
      { href: '/rules', label: 'Exam Rules' },
      { href: '/terms', label: 'Terms of Use' },
      { href: '/privacy', label: 'Privacy Policy' },
    ],
  },
];

const linkClass = 'hover:text-white hover:underline transition';

export default function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-300 mt-auto">
      <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-2 lg:grid-cols-5 gap-x-8 gap-y-10">
        <div className="col-span-2">
          <Image
            src="/images/apticrack-logo-on-dark.svg"
            alt={SITE.name}
            width={1096}
            height={256}
            className="h-9 w-auto"
          />
          <p className="text-sm mt-3 max-w-sm leading-relaxed">
            Timed aptitude practice for placements, internships and competitive exams. Run by the {SITE.society},{' '}
            {SITE.institute}.
          </p>
        </div>

        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="text-sm font-semibold text-white">{column.title}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} prefetch={false} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div className="col-span-2 lg:col-span-1">
          <h2 className="text-sm font-semibold text-white">Get in Touch</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/contact" prefetch={false} className={linkClass}>Contact Us</Link></li>
            <li><a href={`mailto:${SITE.email}`} className={`${linkClass} break-all`}>{SITE.email}</a></li>
            <li><a href={SITE.linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>LinkedIn</a></li>
            <li><a href={SITE.instagram} target="_blank" rel="noopener noreferrer" className={linkClass}>Instagram</a></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-gray-700">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap justify-center sm:justify-between gap-x-6 gap-y-2 text-xs text-gray-400">
          <p>© {new Date().getFullYear()} {SITE.society}, {SITE.institute}. All rights reserved.</p>
          <p className="flex flex-wrap justify-center gap-x-4 gap-y-1">
            <span>
              Designed and developed by{' '}
              <a href={`mailto:${SITE.email}`} className={`${linkClass} font-medium text-gray-200`}>{SITE.developer}</a>
            </span>
            {ADMIN_URL && (
              <a href={ADMIN_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>Admin</a>
            )}
            <span>v{process.env.NEXT_PUBLIC_APP_VERSION}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
