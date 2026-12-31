import Link from 'next/link';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import { SITE } from '@/constants/site';

const RELATED = [
  { href: '/rules', label: 'Exam Rules' },
  { href: '/terms', label: 'Terms of Use' },
  { href: '/privacy', label: 'Privacy Policy' },
];

const slug = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Shared layout for the Privacy Policy, Terms of Use and Exam Rules pages. */
export default function InfoPage({ path, title, intro, sections }) {
  return (
    <div className="flex flex-col min-h-screen bg-gray-50 text-gray-900">
      <Navbar />
      <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-12">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-gray-500">Last updated: {SITE.legalUpdated}</p>
        <p className="mt-5 text-gray-700 leading-relaxed">{intro}</p>

        <nav aria-label="On this page" className="mt-8 rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-gray-900">On this page</h2>
          <ol className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm list-decimal list-inside text-gray-500">
            {sections.map((section) => (
              <li key={section.title}>
                <a href={`#${slug(section.title)}`} className="text-[#4a7d45] hover:underline">
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {sections.map((section) => (
          <section key={section.title} id={slug(section.title)} className="mt-10 scroll-mt-6">
            <h2 className="text-xl font-semibold">{section.title}</h2>
            <div className="mt-3 space-y-3 text-gray-700 leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_a]:text-[#4a7d45] [&_a]:underline">
              {section.body}
            </div>
          </section>
        ))}

        <div className="mt-12 pt-6 border-t border-gray-200 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <span className="text-gray-500">See also:</span>
          {RELATED.filter((link) => link.href !== path).map((link) => (
            <Link key={link.href} href={link.href} className="text-[#4a7d45] hover:underline">
              {link.label}
            </Link>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
