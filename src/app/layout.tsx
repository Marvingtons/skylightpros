import type { Metadata, Viewport } from 'next';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { StickyCallBar } from '@/components/layout/StickyCallBar';
import { UIProvider } from '@/components/layout/UIContext';
import { PageTransition } from '@/components/motion/PageTransition';
import { SmoothScroll } from '@/components/motion/SmoothScroll';
import { ScrollReset } from '@/components/motion/ScrollReset';
import { ViewCursor } from '@/components/motion/ViewCursor';
import { PlaceholderWarning } from '@/components/dev/PlaceholderWarning';
import { site } from '@/content/site';
import { fontVariables } from '@/lib/fonts';
import { preloaderHeadScript } from '@/lib/preloader-key';
import { siteUrl } from '@/lib/seo';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Skylight Installation, Replacement & Repair | Skylight Pros San Diego',
    template: '%s | Skylight Pros San Diego',
  },
  description:
    'Family-run skylight company serving San Diego County. Custom skylight design, installation, replacement and repair by our own in-house team.',
  applicationName: site.name,
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: '#211A19', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* reveal targets start hidden only when scripts run (CSS fallback shows them after 3s) */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        {/* arms the preloader before first paint: once per session, sessions that start on Home */}
        <script dangerouslySetInnerHTML={{ __html: preloaderHeadScript }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SmoothScroll>
          <UIProvider>
            <ScrollReset />
            <Header />
            {children}
            <Footer />
            <StickyCallBar />
            <ViewCursor />
            <PageTransition />
            <div className="grain" aria-hidden="true" />
            {process.env.NODE_ENV === 'development' && <PlaceholderWarning />}
          </UIProvider>
        </SmoothScroll>
      </body>
    </html>
  );
}
