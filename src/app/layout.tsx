import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'pmPLUS · Job jackets', description: 'Shared job jackets for the flooring trial.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
