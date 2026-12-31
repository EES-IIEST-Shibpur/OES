import { AdminAuthProvider } from '@/context/AdminAuthContext';
import 'katex/dist/katex.min.css';
import './globals.css';

export const metadata = {
  title: 'OES Admin | Online Examination System',
  description: 'Admin panel for Online Examination System',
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
