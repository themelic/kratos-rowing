import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'Kratos Ayvalık Kürek Kulübü | Performans Takip',
  description: 'Sporcu antrenman ve WRM 1x handikap takip sistemi',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>
        <Navbar />
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
