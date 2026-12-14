'use client';

/**
 * El documento que sustenta lo que se registra: se elige el PDF o se escribe
 * su número. Solo se anota el nombre, para el acta. El archivo no se sube:
 * «los documentos que se cargan no se almacenan» (César, 18/10/2026). Los
 * que sí hay que leer van por `PdfDropzone`.
 */
import { useRef } from 'react';
import { FileUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Opciones } from './piezas';
import { Campo } from './datos-del-expediente';

export function Adjunto({
  id,
  etiqueta,
  ayuda,
  valor,
  alCambiar,
  alTerminar,
  alElegir,
  placeholder,
  className = 'max-w-xl',
}: {
  id: string;
  etiqueta: string;
  ayuda?: string;
  valor: string;
  alCambiar: (v: string) => void;
  /** Al salir del campo o elegir el archivo, si hay que guardarlo en ese momento. */
  alTerminar?: (v: string) => void;
  alElegir?: (f: File) => void;
  placeholder?: string;
  className?: string;
}) {
  const archivo = useRef<HTMLInputElement>(null);
  return (
    <Campo etiqueta={etiqueta} htmlFor={id} ayuda={ayuda} className={className}>
      <div className="flex gap-2">
        <Input id={id} autoComplete="off" className="h-10 min-w-0 flex-1" value={valor} onChange={(e) => alCambiar(e.target.value)} onBlur={() => alTerminar?.(valor.trim())} placeholder={placeholder ?? 'Número del documento'} maxLength={200} />
        <Button type="button" variant="outline" className="h-10 shrink-0" onClick={() => archivo.current?.click()}>
          <FileUp className="h-4 w-4" /> Elegir PDF
        </Button>
      </div>
      <input
        ref={archivo}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          const nombre = f.name.replace(/\.pdf$/i, '').slice(0, 200);
          alCambiar(nombre);
          alTerminar?.(nombre);
          alElegir?.(f);
        }}
      />
    </Campo>
  );
}

/** Una pregunta de sí o no. */
export function SiNo({ pregunta, ayuda, valor, alElegir, disabled }: { pregunta: string; ayuda?: string; valor?: boolean | null; alElegir: (v: boolean) => void; disabled?: boolean }) {
  return (
    <Campo etiqueta={pregunta} ayuda={ayuda} className="max-w-[75ch]">
      <Opciones
        etiqueta={pregunta}
        valor={valor == null ? null : valor ? 'si' : 'no'}
        opciones={[
          ['si', 'Sí'],
          ['no', 'No'],
        ]}
        alElegir={(v) => alElegir(v === 'si')}
        disabled={disabled}
      />
    </Campo>
  );
}
