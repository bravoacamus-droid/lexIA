'use client';

import { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/**
 * Campo de contraseña con el «ojito» para verla. La pantalla de crear la
 * contraseña no lo tenía y el Sr. César no podía revisar lo que escribía
 * (16/12/2026).
 */
export const CampoDeClave = forwardRef<HTMLInputElement, Omit<React.ComponentProps<typeof Input>, 'type'>>(function CampoDeClave(
  { className, ...props },
  ref,
) {
  const [ver, setVer] = useState(false);
  return (
    <div className="relative">
      <Input ref={ref} {...props} type={ver ? 'text' : 'password'} className={cn('pr-10', className)} />
      <button
        type="button"
        onClick={() => setVer((v) => !v)}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-500 hover:text-slate-800"
        aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        aria-pressed={ver}
      >
        {ver ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
});
