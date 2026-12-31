import { AuthProvider } from '@/context/AuthContext';
import { ReactQueryProvider } from '@/providers/ReactQueryProvider';
import 'katex/dist/katex.min.css';
import './globals.css';
import { SITE } from '@/constants/site';
import { Toaster } from 'sonner';

export const metadata = {
  title: { default: 'AptiCrack | Aptitude Tests by EES, IIEST Shibpur', template: '%s | AptiCrack' },
  authors: [{ name: SITE.developer }],
  description:
    "Free timed aptitude tests for placements, internships and competitive exams, by the Electrical Engineers' Society, IIEST Shibpur.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <ReactQueryProvider>
          <AuthProvider>
            {children}
          </AuthProvider>
        </ReactQueryProvider>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}