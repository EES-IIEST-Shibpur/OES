# Changelog

What changed in each AptiCrack release. Add new changes under "Unreleased" as you work.

## Unreleased

## 1.1.0 - 2026-12-31

### Student site

- New login, signup, password reset and email verification screens with clearer errors, laid out for phones and desktops.
- After signup, students see which address the link went to and can send it again. Unverified students can also get a new link from the login page.
- Login and signup say when the server is waking up or can't be reached.
- The dashboard puts live exams first and shows when each exam opens or closes.
- Results are easier to read and print cleanly.
- Exam buttons are arranged in even rows on phones.
- The login page and the footer link to the admin login.
- One brand green is used for buttons and links across both sites.

### Admin portal

- Exam questions and the live monitor show as cards on phones, so nothing is cut off.
- The login page says when the server is waking up or can't be reached.

## 1.0.0 - 2026-12-31

First public release.

### Students
- Timed exams with single-correct, multiple-correct and numerical questions
- Answers saved offline are sent when the connection returns
- Fullscreen exams with activity warnings and a one-device lock
- Results with a full answer review, printable report and top-five leaderboard
- Exam Rules, Terms of Use, Privacy Policy and updated FAQ
- Show or hide the password on the signup, login and reset pages

### Admins
- Redesigned admin portal for exams, the question bank and live monitoring
- AI-assisted question drafts with review before publishing
- Extra time, unlock, submit and disqualify controls during an exam

### Platform
- Email through Resend, with SMTP as a fallback
- Fewer database and Redis requests while no exam is running
- Login limits that count per student, so a full class can log in at once
- New AptiCrack logo and icons
