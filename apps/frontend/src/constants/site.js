export const SITE = {
  name: 'AptiCrack',
  society: "Electrical Engineers' Society",
  institute: 'IIEST Shibpur',
  email: 'aminulislam03905@gmail.com',
  developer: 'Aminul Islam',
  linkedin: 'https://www.linkedin.com/company/ees-iiests',
  instagram: 'https://instagram.com/ees_iiests',
  adminUrl:
    process.env.NEXT_PUBLIC_ADMIN_URL ||
    (process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : 'https://admin.apticrack.eesiiests.in'),
  // Update this date whenever the Privacy Policy, Terms or Exam Rules change
  legalUpdated: '31 December 2026',
};
