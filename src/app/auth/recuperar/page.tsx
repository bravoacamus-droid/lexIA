import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { LogoMark } from '@/components/brand';
import { RecuperarClave } from '@/components/auth/recuperar-clave';
import { correoDeRecuperacionActivo } from '@/lib/usuarios/recuperacion';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Recuperar contraseña' };

/** «Olvidé mi contraseña» y destino del enlace que llega por correo. */
export default function RecuperarPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="container py-6 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center">
          <LogoMark height={48} />
        </Link>
        <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Volver a ingresar
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Suspense fallback={null}>
          <RecuperarClave conCorreo={correoDeRecuperacionActivo()} />
        </Suspense>
      </main>
    </div>
  );
}
