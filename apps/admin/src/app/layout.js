import { AdminAuthProvider } from '@/context/AdminAuthContext';
import 'katex/dist/katex.min.css';
import './globals.css';

export const metadata = {
  title: 'AptiCrack Admin',
  description: 'Admin panel for AptiCrack',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AdminAuthProvider>
          {children}
        </AdminAuthProvider>
      </body>
    </html>
  );
}
