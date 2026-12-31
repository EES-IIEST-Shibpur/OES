import Image from 'next/image';
import Link from 'next/link';
import { BarChart2, Clock, WifiOff } from 'lucide-react';
import { SITE } from '@/constants/site';

const POINTS = [
  { icon: Clock, text: 'Timed tests that feel like the real thing' },
  { icon: WifiOff, text: 'Saved answers are safe if you disconnect' },
  { icon: BarChart2, text: 'Review every answer after the exam' },
];

/** Page layout shared by login, signup, password reset and email verification. */
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-dvh grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] bg-white text-gray-900">
      <aside className="hidden lg:flex flex-col justify-between bg-[#0F172A] text-white p-12">
        <Link href="/" aria-label="AptiCrack home" className="self-start">
          <Image src="/images/apticrack-logo-on-dark.svg" alt="AptiCrack" width={171} height={40} priority />
        </Link>
        <div>
          <p className="text-3xl font-bold leading-tight max-w-sm">Practise today. Walk into test day ready.</p>
          <ul className="mt-8 space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-gray-200">
                <Icon aria-hidden="true" className="w-5 h-5 shrink-0 text-[#86CB80]" />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-gray-400">
          {SITE.society}, {SITE.institute}
        </p>
      </aside>

      <div className="flex flex-col">
        <header className="lg:hidden px-5 py-4 border-b">
          <Link href="/" aria-label="AptiCrack home" className="inline-block">
            <Image src="/images/apticrack-logo-color.svg" alt="AptiCrack" width={137} height={32} priority />
          </Link>
        </header>

        <main className="flex-1 flex items-start sm:items-center justify-center px-5 py-10">
          <div className="w-full max-w-sm">
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-2 text-gray-600 leading-relaxed break-words">{subtitle}</p>}
            <div className="mt-7">{children}</div>
            {footer && <div className="mt-7 pt-6 border-t text-sm text-gray-600">{footer}</div>}
          </div>
        </main>
      </div>
    </div>
  );
}
