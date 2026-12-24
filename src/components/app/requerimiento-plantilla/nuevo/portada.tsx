'use client';

/**
 * La cabecera del prototipo de César (v5, 15/12/2026): se empieza contando la
 * necesidad o adjuntando un documento, y el robot recibe.
 */
import Image from 'next/image';
import { Paperclip, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function Portada({ onDescribir, onAdjuntar }: { onDescribir: () => void; onAdjuntar: () => void }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand-900 via-brand-700 to-brand-500 text-white">
      <div className="relative z-10 max-w-[620px] p-7 sm:p-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-[2.2rem]">Nuevo requerimiento</h1>
        <p className="mt-2 text-pretty text-[15.5px] leading-relaxed text-white/85">A-LexIA te guía paso a paso según tu contratación.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button size="lg" className="rounded-lg bg-white text-brand-700 hover:bg-brand-50 dark:bg-white dark:text-brand-700 dark:hover:bg-brand-50" onClick={onDescribir}>
            <Sparkles className="h-[18px] w-[18px]" />
            Describir mi necesidad
          </Button>
          <Button size="lg" variant="outline" className="rounded-lg border-white/50 bg-white/10 text-white hover:bg-white/20 hover:text-white" onClick={onAdjuntar}>
            <Paperclip className="h-[18px] w-[18px]" />
            Adjuntar documento
          </Button>
        </div>
      </div>
      <Image
        src="/marca/companero-redacta.webp"
        alt=""
        width={428}
        height={800}
        priority
        className="pointer-events-none absolute -bottom-1 right-14 hidden h-[98%] w-auto md:block"
      />
    </section>
  );
}
