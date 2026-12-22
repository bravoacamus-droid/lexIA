import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PORTAL_DEL_SEACE } from '@/lib/consultas/seace';

/**
 * Lleva al SEACE para que la persona entre con su usuario y su clave (César,
 * doc 30, pregunta 6, 22/12/2026). A-LexIA no los pide ni los guarda.
 */
export function AbrirSeace({ size, className }: { size?: 'sm'; className?: string }) {
  return (
    <Button asChild variant="outline" size={size} className={className}>
      <a href={PORTAL_DEL_SEACE} target="_blank" rel="noopener noreferrer">
        <ExternalLink className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        Ir al SEACE
      </a>
    </Button>
  );
}
