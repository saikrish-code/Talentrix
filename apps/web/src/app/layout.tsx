import type { Metadata } from 'next';
import { Inter, Schibsted_Grotesk } from 'next/font/google';
import { Providers } from '@/components/providers';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const display = Schibsted_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    template: '%s | Talentrix',
    default: 'Talentrix: recruitment platform',
  },
  description:
    'Post jobs, review applicants, schedule interviews and hire in one place.',
  keywords: ['recruitment', 'ATS', 'AI', 'hiring', 'talent acquisition', 'HR'],
  authors: [{ name: 'Talentrix' }],
  openGraph: {
    type: 'website',
    title: 'Talentrix: recruitment platform',
    description: 'Post jobs, review applicants, schedule interviews and hire in one place.',
    siteName: 'Talentrix',
  },
  robots: { index: false }, // a demo with made-up companies and candidates
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${display.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
