import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Agent UI Harness',
  description: 'A POC for bidirectional agent-UI state sharing using the AG-UI protocol',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
