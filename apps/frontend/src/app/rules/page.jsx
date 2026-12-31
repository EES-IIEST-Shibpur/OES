import InfoPage from '@/components/InfoPage';
import { SITE } from '@/constants/site';

export const metadata = {
  title: 'Exam Rules',
  description: 'How AptiCrack exams work: timing, saving answers, marking, warnings and results.',
};

const sections = [
  {
    title: 'Before you start',
    body: (
      <ul>
        <li>Verify your email and complete your profile before exam day.</li>
        <li>Use a laptop or desktop with an up-to-date browser. Exams run in fullscreen, which some phones do not support.</li>
        <li>Charge your device, use a stable connection, and close other apps and notifications.</li>
        <li>You can start only while the exam window is open, and you get <strong>one attempt</strong> per exam.</li>
      </ul>
    ),
  },
  {
    title: 'Timing',
    body: (
      <ul>
        <li>Your time starts when you start the exam and is kept by our server. Refreshing the page or closing the browser does not pause it.</li>
        <li>The exam ends when your time runs out or when the exam window closes, whichever comes first. If you start late, you may get less than the full duration.</li>
        <li>When time ends, your exam is submitted automatically with the answers you have saved.</li>
      </ul>
    ),
  },
  {
    title: 'Saving your answers',
    body: (
      <ul>
        <li>Click <strong>Save &amp; Next</strong> to save an answer. An option that is selected but not saved is not counted.</li>
        <li>You can move between questions and change saved answers until you submit.</li>
        <li>If your connection drops, answers you save are kept in your browser and sent when you are back online. Stay on the same device and browser, and reconnect before time ends.</li>
        <li>Submission is final. You cannot reopen the exam or change answers afterwards.</li>
      </ul>
    ),
  },
  {
    title: 'Marking',
    body: (
      <ul>
        <li><strong>Single correct:</strong> full marks for the correct option.</li>
        <li><strong>Multiple correct:</strong> full marks only if you select every correct option and no wrong one. There are no partial marks.</li>
        <li><strong>Numerical:</strong> full marks if your answer is within the accepted range.</li>
        <li>A wrong answer loses marks if the question has negative marking. An unanswered question scores zero.</li>
      </ul>
    ),
  },
  {
    title: 'What is not allowed',
    body: (
      <ul>
        <li>Getting help from another person, website, app, AI tool, notes or device, unless the organisers allow it for that exam.</li>
        <li>Taking an exam for someone else, or letting someone use your account.</li>
        <li>Copying, photographing, recording or sharing questions while the exam window is open.</li>
        <li>Trying to bypass the timer, fullscreen or any other exam control.</li>
      </ul>
    ),
  },
  {
    title: 'Monitoring and warnings',
    body: (
      <>
        <p>These actions are recorded and count as warnings during an exam:</p>
        <ul>
          <li>Leaving fullscreen, switching tabs, minimising the browser or clicking outside the exam window</li>
          <li>Trying to copy, cut, paste, right-click, print, save the page, take a screenshot or open developer tools</li>
          <li>Opening the same exam in more than one tab, or from another sign-in or device</li>
        </ul>
        <p>
          Your warning count and the limit are shown during the exam. When you reach the limit,
          normally 5, <strong>your exam is submitted automatically</strong>.
        </p>
        <p>
          We also record changes of network address or browser. These do not count towards the limit,
          but the organisers may review them. AptiCrack does not use your camera, microphone or screen recording.
        </p>
      </>
    ),
  },
  {
    title: 'One device at a time',
    body: (
      <p>
        Your account can be signed in on one device at a time, and an exam is locked to the sign-in you started it
        with. <strong>Do not log out or sign in anywhere else during an exam.</strong> If you do, the exam stays locked
        until an organiser unlocks it, and each attempt to open it counts as a warning.
      </p>
    ),
  },
  {
    title: 'Results and leaderboard',
    body: (
      <ul>
        <li>Your score and answer review open on the Results page after the exam window closes for everyone and scoring is complete.</li>
        <li>The top five scorers of the latest exam appear on the public home page. Equal scores are ranked by earlier submission.</li>
        <li>Disqualified attempts are not ranked.</li>
      </ul>
    ),
  },
  {
    title: 'Breaking the rules',
    body: (
      <p>
        The organisers can review recorded warnings, submit an attempt, or disqualify a student who breaks these rules.
        If you think a decision or a question is wrong, email{' '}
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a> with your name, enrollment number and the exam title.
      </p>
    ),
  },
  {
    title: 'If something goes wrong',
    body: (
      <ul>
        <li><strong>The page or browser closed:</strong> open the same browser and return to the exam from your dashboard. Your saved answers will be there, but the timer keeps running.</li>
        <li><strong>You were signed out or need another device:</strong> contact the organisers before you reopen the exam, so they can unlock it.</li>
        <li><strong>You lost time because of a problem on our side:</strong> tell the organisers straight away. They can add extra time while your exam is still in progress.</li>
      </ul>
    ),
  },
];

export default function RulesPage() {
  return (
    <InfoPage
      path="/rules"
      title="Exam Rules"
      intro="Please read these rules before your first exam. They apply to every exam on AptiCrack, along with any instructions given for that exam."
      sections={sections}
    />
  );
}
