import Link from 'next/link';
import { BarChart2, Clock, ListChecks, ShieldCheck, Sigma, WifiOff } from 'lucide-react';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import { SITE } from '@/constants/site';

export const metadata = {
  title: 'About',
  description: "AptiCrack is an online aptitude test platform by the Electrical Engineers' Society, IIEST Shibpur.",
};

const FEATURES = [
  { icon: Clock, title: 'Real exam timing', text: 'The server keeps the time, so everyone gets a fair test. Exams are submitted automatically when time ends.' },
  { icon: ListChecks, title: 'Three question types', text: 'Practise single-correct, multiple-correct and numerical questions, with negative marking where it applies.' },
  { icon: Sigma, title: 'Maths and diagrams', text: 'Equations are easy to read, and you can zoom in on charts and figures.' },
  { icon: WifiOff, title: 'Safe if you disconnect', text: 'Answers you save offline wait in your browser and are sent when your connection returns.' },
  { icon: ShieldCheck, title: 'Fair for everyone', text: 'Question order varies between students, and leaving the exam window is recorded.' },
  { icon: BarChart2, title: 'Full answer review', text: 'After the exam closes, compare your answers with the correct ones and download your report.' },
];

export default function AboutPage() {
  return (
    <div className="flex flex-col min-h-screen bg-white text-gray-900">
      <Navbar />
      <main className="flex-1">
        <section className="bg-linear-to-b from-[#ECFAE5] to-white px-6 py-16 text-center">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">About AptiCrack</h1>
          <p className="mt-4 max-w-2xl mx-auto text-gray-700 leading-relaxed">
            AptiCrack helps students practise aptitude tests under real exam conditions. It is run by the
            Electrical Engineers&apos; Society (EES) at IIEST Shibpur.
          </p>
        </section>

        <section className="max-w-3xl mx-auto px-6 py-10">
          <h2 className="text-2xl font-bold">Why we built it</h2>
          <p className="mt-3 text-gray-700 leading-relaxed">
            Many placements and internships begin with a timed online test. Knowing the topics is only part of it. You
            also need to manage time, choose which questions to attempt and stay calm under pressure. AptiCrack gives
            students a free place to practise that regularly, then learn from their mistakes.
          </p>
        </section>

        <section className="bg-gray-50 border-y border-gray-200 px-6 py-14">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-2xl font-bold text-center">What you get</h2>
            <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="bg-white rounded-xl border border-gray-200 p-6">
                  <Icon aria-hidden="true" className="w-6 h-6 text-[#2E8540]" />
                  <h3 className="mt-3 font-semibold">{title}</h3>
                  <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="max-w-3xl mx-auto px-6 pt-14 text-center">
          <h2 className="text-2xl font-bold">Who made it</h2>
          <p className="mt-3 text-gray-700 leading-relaxed">
            AptiCrack was designed and developed by <strong>{SITE.developer}</strong> for the {SITE.society},{' '}
            {SITE.institute}. Have feedback or found a bug? Write to{' '}
            <a href={`mailto:${SITE.email}`} className="text-[#2E8540] underline break-all">{SITE.email}</a>.
          </p>
        </section>

        <section className="max-w-3xl mx-auto px-6 py-14 text-center">
          <h2 className="text-2xl font-bold">Ready to practise?</h2>
          <p className="mt-3 text-gray-600">Create a free account, or read the rules before your first exam.</p>
          <div className="mt-6 flex flex-wrap gap-3 justify-center">
            <Link href="/signup" className="px-6 py-3 rounded-lg bg-[#2E8540] text-white text-sm font-semibold hover:bg-[#256B33] transition">
              Create Free Account
            </Link>
            <Link href="/rules" className="px-6 py-3 rounded-lg border border-gray-300 text-sm font-semibold hover:bg-gray-50 transition">
              Read Exam Rules
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
