'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KeyRound, Loader2, MailCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

/**
 * Pide el restablecimiento (aviso a los administradores y, si hay correo
 * propio configurado, enlace por correo) y recibe ese enlace: la sesión
 * viene en el fragmento (#access_token=…&type=recovery), se guarda y se va
 * a elegir la contraseña nueva.
 */
export function RecuperarClave({ conCorreo }: { conCorreo: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);

  useEffect(() => {
    const h = new URLSearchParams(window.location.hash.slice(1));
    if (h.get('error_code') || h.get('error')) {
      history.replaceState(null, '', window.location.pathname);
      setError('El enlace venció o ya se usó. Pide uno nuevo.');
      return;
    }
    const access_token = h.get('access_token');
    const refresh_token = h.get('refresh_token');
    if (!access_token || !refresh_token) return;
    setEntrando(true);
    history.replaceState(null, '', window.location.pathname);
    createClient()
      .auth.setSession({ access_token, refresh_token })
      .then(({ error: e }) => {
        if (e) {
          setEntrando(false);
          setError('El enlace venció o ya se usó. Pide uno nuevo.');
          return;
        }
        router.replace('/cuenta/clave?recuperar=1');
        router.refresh();
      });
  }, [router]);

  async function pedir(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const res = await fetch('/api/auth/recuperar', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: email.trim() }),
    });
    const r = (await res.json().catch(() => ({}))) as { message?: string };
    setEnviando(false);
    if (!res.ok) {
      setError(r.message ?? 'No se pudo enviar el pedido. Intenta de nuevo.');
      return;
    }
    setListo(true);
  }

  if (entrando) {
    return (
      <Card className="w-full max-w-md p-8 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
        <p className="mt-3 text-sm text-slate-600">Abriendo tu cuenta para que elijas una contraseña nueva…</p>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md p-8 shadow-2xl shadow-brand-900/10 border-slate-200 bg-white">
      <div className="mb-6 flex flex-col items-center text-center">
        <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          {listo ? <MailCheck className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">{listo ? 'Pedido enviado' : '¿Olvidaste tu contraseña?'}</h1>
        {!listo && (
          <p className="mt-1.5 text-sm text-slate-600 text-balance">
            {conCorreo
              ? 'Escribe el correo de tu cuenta. Te enviaremos un enlace para crear una contraseña nueva.'
              : 'Escribe el correo de tu cuenta. Avisaremos al administrador para que te dé una contraseña temporal.'}
          </p>
        )}
      </div>

      {listo ? (
        <div className="space-y-3 text-sm text-slate-700">
          {conCorreo ? (
            <>
              <p>Si el correo tiene una cuenta en A-LexIA, en unos minutos te llegará un enlace para crear una contraseña nueva. Revisa también la carpeta de spam.</p>
              <p className="text-slate-500">Si no te llega, el administrador ya recibió tu pedido y te dará una contraseña temporal.</p>
            </>
          ) : (
            <p>
              Si el correo tiene una cuenta en A-LexIA, el administrador ya recibió tu pedido. Te dará una contraseña temporal; al entrar con ella elegirás
              una propia.
            </p>
          )}
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">Volver a ingresar</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={pedir} className="space-y-3" noValidate>
          <div className="space-y-1.5 text-left">
            <Label htmlFor="recuperar-email">Correo</Label>
            <Input
              id="recuperar-email"
              type="email"
              inputMode="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nombre@entidad.gob.pe"
            />
          </div>
          {error && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-left text-xs text-red-700">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={enviando || !email.includes('@')} aria-busy={enviando}>
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            {conCorreo ? 'Enviarme el enlace' : 'Pedir una contraseña nueva'}
          </Button>
        </form>
      )}
    </Card>
  );
}
