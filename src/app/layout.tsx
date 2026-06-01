import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'FluxStats',
  description: 'Generate dynamic SVG cards for GitHub and Spotify.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
