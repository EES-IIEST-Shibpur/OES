import Link from 'next/link';
import InfoPage from '@/components/InfoPage';
import { SITE } from '@/constants/site';

export const metadata = {
  title: 'Terms of Use',
  description: 'The terms for using AptiCrack.',
};

const sections = [
  {
    title: 'About these terms',
    body: (
      <p>
        AptiCrack is an online exam platform run by the {SITE.society} (EES), {SITE.institute} (&quot;we&quot;,
        &quot;us&quot;). By creating an account or using AptiCrack, you agree to these terms, the{' '}
        <Link href="/rules">Exam Rules</Link> and the <Link href="/privacy">Privacy Policy</Link>. If you do not
        agree, please do not use the platform.
      </p>
    ),
  },
  {
    title: 'Your account',
    body: (
      <ul>
        <li>Give your real name, a working email address and correct academic details.</li>
        <li>Keep one account for yourself, keep your password private, and do not share your account.</li>
        <li>Tell us quickly if you think someone else has used your account.</li>
        <li>If you are under 18, use AptiCrack only with the permission of a parent or guardian.</li>
      </ul>
    ),
  },
  {
    title: 'Fair use',
    body: (
      <>
        <p>You must not:</p>
        <ul>
          <li>Cheat, impersonate someone or help another person do so</li>
          <li>Try to access questions, answers, accounts or admin areas you are not allowed to use</li>
          <li>Disrupt, overload, scrape or attack the platform</li>
          <li>Upload or send anything unlawful, abusive or harmful</li>
        </ul>
        <p>If you find a security problem, please report it to us privately and do not use it.</p>
      </>
    ),
  },
  {
    title: 'Exams and results',
    body: (
      <ul>
        <li>We may reschedule, change or cancel an exam, and may correct a question, answer key or score if we find a mistake.</li>
        <li>AptiCrack exams are for practice. Scores are not official {SITE.institute} grades and do not guarantee an internship, placement or admission.</li>
        <li>If you are among the top scorers, your name, department, year and score are shown publicly. See the <Link href="/privacy">Privacy Policy</Link>.</li>
      </ul>
    ),
  },
  {
    title: 'Content',
    body: (
      <p>
        The platform, questions and other material belong to EES or their respective owners. You may use them for your
        own learning. Please do not republish or sell them without permission.
      </p>
    ),
  },
  {
    title: 'Cost',
    body: <p>AptiCrack is free for students. There are no paid plans.</p>,
  },
  {
    title: 'Suspension and closing accounts',
    body: (
      <p>
        We may restrict or close an account that breaks these terms or puts the platform or other students at risk.
        You can stop using AptiCrack at any time and ask us to delete your account by email.
      </p>
    ),
  },
  {
    title: 'Availability and responsibility',
    body: (
      <p>
        AptiCrack is run by a student society and provided as it is. We work to keep it accurate and available, but we
        cannot promise it will always be free of errors or interruptions. As far as the law allows, we are not
        responsible for losses caused by downtime, connection problems or relying on a practice score. Nothing in these
        terms limits rights that cannot be limited by law.
      </p>
    ),
  },
  {
    title: 'Changes and governing law',
    body: (
      <p>
        We may update these terms. The date at the top shows the latest version, and using AptiCrack after a change
        means you accept it. These terms are governed by the laws of India.
      </p>
    ),
  },
  {
    title: 'Contact',
    body: (
      <p>
        Questions about these terms? Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a> or use the{' '}
        <Link href="/contact">contact page</Link>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <InfoPage
      path="/terms"
      title="Terms of Use"
      intro="These terms explain what you can expect from AptiCrack and what we expect from you."
      sections={sections}
    />
  );
}
