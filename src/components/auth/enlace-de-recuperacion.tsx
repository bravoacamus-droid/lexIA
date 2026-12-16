'use client';

import { useEffect } from 'react';

/**
 * Si Supabase no acepta /auth/recuperar como destino del enlace, lo manda a
 * la URL del sitio con la sesión en el fragmento. Desde cualquier página se
 * reenvía a /auth/recuperar para que no se pierda.
 */
export function EnlaceDeRecuperacion() {
  useEffect(() => {
    const h = window.location.hash;
    if (h.includes('type=recovery') && window.location.pathname !== '/auth/recuperar') {
      window.location.replace(`/auth/recuperar${h}`);
    }
  }, []);
  return null;
}
