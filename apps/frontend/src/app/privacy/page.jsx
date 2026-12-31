import Link from 'next/link';
import InfoPage from '@/components/InfoPage';
import { SITE } from '@/constants/site';

export const metadata = {
  title: 'Privacy Policy',
  description: 'What information AptiCrack collects, why, and the choices you have.',
};

const sections = [
  {
    title: 'Who we are',
    body: (
      <p>
        AptiCrack is run by the {SITE.society} (EES), {SITE.institute}. For anything about your data, email{' '}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    ),
  },
  {
    title: 'What we collect',
    body: (
      <ul>
        <li><strong>Account:</strong> your name, email address and password. Passwords are stored only in hashed form, so we cannot read them.</li>
        <li><strong>Academic profile:</strong> enrollment number, course, department, year and semester.</li>
        <li><strong>Exam activity:</strong> start and submission times, answers, marks and results.</li>
        <li><strong>Exam security records:</strong> IP address, browser and device details, and warnings such as leaving fullscreen or switching tabs.</li>
        <li><strong>Messages:</strong> what you send through the contact form.</li>
      </ul>
    ),
  },
  {
    title: 'What we do not collect',
    body: (
      <p>
        We do not use your camera, microphone, location services or screen recording, and we do not ask for payment
        details. The site has no advertising or analytics trackers.
      </p>
    ),
  },
  {
    title: 'How we use it',
    body: (
      <ul>
        <li>To create your account, sign you in and send essential emails such as verification links and password reset codes</li>
        <li>To run exams, calculate scores and show your results</li>
        <li>To keep exams fair and investigate suspected cheating</li>
        <li>To answer your messages, fix problems and protect the platform</li>
      </ul>
    ),
  },
  {
    title: 'Who can see it',
    body: (
      <>
        <ul>
          <li><strong>Everyone:</strong> if you are one of the top five scorers in the latest exam, your name, department, year and score appear on the public home page.</li>
          <li><strong>EES organisers:</strong> authorised administrators can see the information needed to run and monitor exams.</li>
          <li><strong>Service providers:</strong> companies that host our website and database, store question images and deliver email process data for us. Their servers may be outside India.</li>
          <li><strong>Authorities:</strong> only where the law requires it.</li>
        </ul>
        <p>We do not sell your personal information.</p>
      </>
    ),
  },
  {
    title: 'Cookies and browser storage',
    body: (
      <>
        <p>We use only what the site needs to work:</p>
        <ul>
          <li>A sign-in cookie that lasts up to 7 days</li>
          <li>Browser storage that remembers you are signed in, holds your email during a password reset, and keeps answers that are waiting to be sent if you go offline</li>
        </ul>
      </>
    ),
  },
  {
    title: 'How long we keep it',
    body: (
      <p>
        We keep your account, results and exam records while your account exists, so you can look back at past exams.
        If you ask us to delete your account, we will remove your personal data unless we need to keep something for
        legal reasons or to settle an open exam dispute.
      </p>
    ),
  },
  {
    title: 'Security',
    body: (
      <p>
        We use encrypted connections, hashed passwords and restricted admin access. No online service is completely
        secure, so please use a password you do not use anywhere else.
      </p>
    ),
  },
  {
    title: 'Your choices',
    body: (
      <ul>
        <li>View and update your profile details at any time from your profile page.</li>
        <li>
          Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a> from your registered address to ask for a copy of your
          data, a correction, removal from the public leaderboard, or deletion of your account.
        </li>
      </ul>
    ),
  },
  {
    title: 'Young people',
    body: (
      <p>
        AptiCrack is meant for college students. If you are under 18, please use it only with the permission of a
        parent or guardian.
      </p>
    ),
  },
  {
    title: 'Changes to this policy',
    body: (
      <p>
        If we change this policy, we will update the date at the top of this page. See also our{' '}
        <Link href="/terms">Terms of Use</Link>.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <InfoPage
      path="/privacy"
      title="Privacy Policy"
      intro="This policy explains what information AptiCrack collects, why we need it, who can see it and the choices you have."
      sections={sections}
    />
  );
}
