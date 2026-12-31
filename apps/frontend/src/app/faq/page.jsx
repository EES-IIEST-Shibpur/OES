import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';

export const metadata = {
  title: 'FAQ',
  description: 'Answers to common questions about AptiCrack accounts, exams and results.',
};

const GROUPS = [
  {
    title: 'Getting started',
    items: [
      ['What is AptiCrack?', "AptiCrack is an online exam platform run by the Electrical Engineers' Society, IIEST Shibpur. It hosts timed aptitude tests that help students prepare for placements, internships and competitive exams."],
      ['Is it free?', 'Yes. AptiCrack is free for students, and there are no paid plans.'],
      ['How do I create an account?', 'Click Signup, enter your name, email and a password, then open the verification link we email you. The link works for 24 hours. After you log in, complete your academic profile.'],
      ['I did not get the verification email. What should I do?', 'Check your spam folder first. Then use the resend button on the screen shown after signup. If it still does not arrive, contact us.'],
      ['I forgot my password. How do I reset it?', 'Click "Forgot password?" on the login page and enter your email. We will send you a 6-digit code that works for 15 minutes. Use it to set a new password.'],
    ],
  },
  {
    title: 'Taking an exam',
    items: [
      ['What types of questions are there?', 'Single-correct, multiple-correct and numerical questions. Some include diagrams, charts or mathematical notation.'],
      ['Can I retake an exam?', 'No. You get one attempt per exam, so start only when you are ready.'],
      ['Are my answers saved automatically?', 'An answer is saved when you click Save & Next. If an option is selected but not saved, it is not counted.'],
      ['What if my internet disconnects or I refresh the page?', 'Your saved answers stay safe. Answers you save while offline are kept in your browser and sent when you reconnect. The timer keeps running, so get back online as soon as you can.'],
      ['Can I switch devices during an exam?', 'Not on your own. The exam is locked to the sign-in you started it with. If your device fails, contact the organisers first so they can unlock it.'],
      ['Is there negative marking?', 'It depends on the question. A wrong answer loses marks only if that question has negative marking. Unanswered questions score zero.'],
      ['Why did I get a warning?', 'Leaving fullscreen, switching tabs, copying and similar actions are recorded as warnings. When you reach the limit, your exam is submitted automatically. See the Exam Rules for details.'],
      ['Can I use my phone?', 'You can browse the site and check results on a phone. For exams, use a laptop or desktop, because fullscreen mode does not work on some phones.'],
    ],
  },
  {
    title: 'Results and privacy',
    items: [
      ['When can I see my result?', 'After the exam window closes for everyone and scoring is complete. Open the Results page to see your score. We do not send a notification.'],
      ['What does the answer review show?', 'Your answer, the correct answer and the marks for every question. You can also print or download your report.'],
      ['Who appears on the leaderboard?', 'The top five scorers of the latest exam. Their name, department, year and score are shown on the public home page.'],
      ['How is my personal data used?', 'We use it to run your account and exams, and we do not sell it. The Privacy Policy explains what we collect and how to ask for deletion.'],
    ],
  },
];

export default function FAQPage() {
  return (
    <div className="flex flex-col min-h-screen bg-gray-50 text-gray-900">
      <Navbar />
      <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-12">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Frequently Asked Questions</h1>
        <p className="mt-3 text-gray-600">
          Quick answers about accounts, exams and results. For the full exam rules, see the{' '}
          <Link href="/rules" className="text-[#4a7d45] underline">Exam Rules</Link>.
        </p>

        {GROUPS.map((group) => (
          <section key={group.title} className="mt-10">
            <h2 className="text-lg font-semibold mb-3">{group.title}</h2>
            <div className="space-y-3">
              {group.items.map(([question, answer]) => (
                <details key={question} className="group bg-white rounded-lg border border-gray-200">
                  <summary className="flex items-center justify-between gap-4 p-4 cursor-pointer list-none font-medium [&::-webkit-details-marker]:hidden">
                    {question}
                    <ChevronDown aria-hidden="true" className="w-5 h-5 shrink-0 text-[#5a9454] transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="px-4 pb-4 text-gray-600 leading-relaxed">{answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}

        <div className="mt-12 p-6 rounded-xl bg-[#ECFAE5] border border-green-200">
          <h2 className="font-semibold">Still need help?</h2>
          <p className="mt-1 text-sm text-gray-700">Send us a message and include the exam title if it is about an exam.</p>
          <Link href="/contact" className="mt-4 inline-block px-5 py-2.5 rounded-lg bg-[#4a7d45] text-white text-sm font-semibold hover:bg-[#3d6839] transition">
            Contact Us
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
