import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/sora';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'autocm — Votre agent IA WhatsApp disponible 24h/24',
    template: '%s · autocm',
  },
  description:
    'autocm connecte votre WhatsApp Business à Google Gemini : un agent IA qui répond à vos clients 24h/24, connaît vos offres et vos tarifs, et ne rate plus aucune demande.',
  applicationName: 'autocm',
  keywords: ['agent IA WhatsApp', 'WhatsApp Business', 'Gemini', 'automatisation', 'SaaS', 'autocm'],
  openGraph: {
    title: 'autocm — Votre agent IA WhatsApp 24h/24',
    description:
      'Connectez votre WhatsApp Business, décrivez votre activité et laissez Gemini répondre à vos clients jour et nuit.',
    type: 'website',
    locale: 'fr_FR',
    siteName: 'autocm',
  },
};

export const viewport: Viewport = {
  themeColor: '#f8f6f0',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
