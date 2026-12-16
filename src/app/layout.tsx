import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Instrument_Serif, JetBrains_Mono } from 'next/font/google';
import { Providers } from '@/components/providers';
import { EnlaceDeRecuperacion } from '@/components/auth/enlace-de-recuperacion';
import './globals.css';

// Plus Jakarta Sans — tipografía principal del producto v2.
// Cálida, geométrica, excelente legibilidad en pantallas. Reemplaza a Inter.
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

// Instrument Serif se conserva para títulos editoriales decorativos
// (hero del landing, headings de marca en marketing).
const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'A-LexIA · Inteligencia artificial en Contrataciones del Estado',
    template: '%s · A-LexIA',
  },
  description:
    'A-LexIA es la primera inteligencia artificial especializada en Contrataciones del Estado del Perú. Fundamentada en la Ley N° 32069, su Reglamento, Opiniones del OSCE y Resoluciones del Tribunal.',
  keywords: [
    'Contrataciones del Estado',
    'OSCE',
    'Tribunal de Contrataciones',
    'Ley 32069',
    'IA legal Perú',
    'Licitaciones públicas',
    'A-LexIA',
  ],
  authors: [{ name: 'Promptive', url: 'https://promptive.pe' }],
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  ),
  openGraph: {
    type: 'website',
    locale: 'es_PE',
    title: 'A-LexIA · IA especializada en Contrataciones del Estado',
    description:
      'Consulta normativa, evalúa ofertas y genera documentos con IA fundamentada en el marco legal peruano.',
    siteName: 'A-LexIA',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${jakarta.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-background font-sans">
        <Providers>{children}</Providers>
        <EnlaceDeRecuperacion />
      </body>
    </html>
  );
}
