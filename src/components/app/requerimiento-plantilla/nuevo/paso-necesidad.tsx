'use client';

import { useId, useRef, type ReactNode } from 'react';
import {
  Building2,
  CalendarDays,
  ClipboardPenLine,
  FileUp,
  Landmark,
  Lightbulb,
  ListChecks,
  Loader2,
  MapPin,
  NotebookPen,
  Paperclip,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { preguntaDelEncargo } from '@/lib/generadores/consultoria-de-obra';
import { tipoPorId, type Objeto } from '@/lib/generadores/rutas';
import { preguntaDeSeguimiento } from '@/lib/generadores/clasificar';
import type { Expediente } from '@/lib/generadores/fichas/tipos';
import { cn } from '@/lib/utils';
import { Panel } from './piezas';

/** Los ejemplos del prototipo de César, uno por objeto. */
const EJEMPLOS: Record<Objeto, Partial<Expediente>> = {
  bienes: {
    que: 'Adquisición de uniformes institucionales',
    paraQue: 'Dotar al personal de atención al ciudadano de indumentaria institucional.',
    resultado: 'Recibir juegos de uniformes por talla, según la distribución aprobada.',
    lugar: 'Almacén central',
    plazo: '30 días calendario',
  },
  servicios: {
    que: 'Servicio de limpieza de oficinas',
    paraQue: 'Mantener ambientes adecuados para la atención a los usuarios y el trabajo del personal.',
    resultado: 'Oficinas y áreas comunes limpias, con registro de las actividades y frecuencias cumplidas.',
    lugar: 'Oficinas de la sede central',
    plazo: '12 meses',
  },
  consultoria: {
    que: 'Consultoría para el diagnóstico de procesos',
    paraQue: 'Identificar los factores que retrasan la atención de solicitudes.',
    resultado: 'Contar con un diagnóstico sustentado y un plan de mejora priorizado.',
    lugar: 'Sede central',
    plazo: '45 días calendario',
  },
  obras: {
    que: 'Construcción de un módulo de atención',
    paraQue: 'Ampliar la capacidad de atención de la sede.',
    resultado: 'Disponer de un módulo operativo conforme al expediente aprobado.',
    lugar: 'Sede central',
    plazo: 'Por definir',
  },
};

export interface DocumentoDeApoyo {
  nombre: string;
  texto: string;
  paginas?: number;
}

function Campo({
  icono: Icono,
  rotulo,
  obligatorio,
  error,
  children,
}: {
  icono: LucideIcon;
  rotulo: string;
  obligatorio?: boolean;
  error?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <Label htmlFor={id} className="mb-2 flex items-center gap-2 text-[14px] font-semibold">
        <Icono className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
        <span>
          {rotulo}
          {obligatorio && <span className="text-destructive"> *</span>}
        </span>
      </Label>
      {children(id)}
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

const AREA = 'text-[14.5px]';

export function PasoNecesidad({
  expediente: ex,
  onCambio,
  falta,
  documento,
  leyendo,
  onSubir,
  onQuitarDocumento,
  bajada = 'Usa tus propias palabras. Puedes continuar sin antecedentes ni documentos adjuntos.',
}: {
  expediente: Expediente;
  onCambio: (c: Partial<Expediente>) => void;
  /** Se intentó seguir sin decir qué se necesita. */
  falta?: boolean;
  documento?: DocumentoDeApoyo | null;
  leyendo?: boolean;
  /** Sin esto no se ofrece adjuntar (en el editor ya hay otra carga). */
  onSubir?: (f: File) => void;
  onQuitarDocumento?: () => void;
  bajada?: string;
}) {
  const archivo = useRef<HTMLInputElement>(null);
  const seguimiento = preguntaDeSeguimiento(ex.que, ex.objeto);
  const tipo = tipoPorId(ex.tipo);
  const enBlanco = !ex.que.trim() && !ex.paraQue.trim() && !ex.resultado.trim();

  return (
    <Panel className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Cuéntanos qué necesitas</h2>
          <p className="mt-1 text-[14.5px] text-muted-foreground">{bajada}</p>
        </div>
        {enBlanco && (
          <Button
            variant="link"
            size="sm"
            className="h-auto px-0 text-[13.5px]"
            onClick={() => onCambio(EJEMPLOS[ex.objeto ?? 'servicios'])}
          >
            <Lightbulb className="h-4 w-4" />
            Usar ejemplo
          </Button>
        )}
      </header>

      <Campo
        icono={ClipboardPenLine}
        rotulo="¿Qué necesita contratar tu área?"
        obligatorio
        error={falta ? 'Indica qué necesita el área usuaria.' : undefined}
      >
        {(id) => (
          <Textarea
            id={id}
            rows={3}
            value={ex.que}
            maxLength={3000}
            onChange={(e) => onCambio({ que: e.target.value })}
            placeholder="Describe el bien, el servicio o el problema que necesitas resolver."
            aria-invalid={falta}
            className={AREA}
          />
        )}
      </Campo>

      <div className="grid gap-5 md:grid-cols-2">
        <Campo icono={Landmark} rotulo="¿Para qué lo necesita?">
          {(id) => (
            <Textarea
              id={id}
              rows={3}
              value={ex.paraQue}
              maxLength={2000}
              onChange={(e) => onCambio({ paraQue: e.target.value })}
              placeholder="La finalidad pública y a quién beneficia."
              className={AREA}
            />
          )}
        </Campo>
        <Campo icono={ListChecks} rotulo="¿Qué resultado espera obtener?">
          {(id) => (
            <Textarea
              id={id}
              rows={3}
              value={ex.resultado}
              maxLength={2000}
              onChange={(e) => onCambio({ resultado: e.target.value })}
              placeholder="Cómo sabrás que se cumplió el objetivo."
              className={AREA}
            />
          )}
        </Campo>
      </div>

      {onSubir && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-brand-300 bg-brand-50/60 px-5 py-4 dark:border-brand-800 dark:bg-brand-950/30">
          <FileUp className="h-6 w-6 shrink-0 text-brand-600 dark:text-brand-400" />
          <div className="min-w-0 flex-1 basis-60">
            <p className="truncate text-[14px] font-semibold">{documento ? documento.nombre : 'Documento de apoyo'}</p>
            <p className="text-[13px] text-muted-foreground">
              {documento
                ? `Leído${documento.paginas ? `, ${documento.paginas} ${documento.paginas === 1 ? 'página' : 'páginas'}` : ''}. Al crear el borrador, A-LexIA te propone cómo repartirlo en el formato.`
                : 'Un requerimiento anterior, un informe o un inventario. Word, PDF con texto o TXT.'}
            </p>
          </div>
          <input
            ref={archivo}
            type="file"
            accept=".pdf,.docx,.txt"
            className="sr-only"
            aria-label="Elegir documento de apoyo"
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onSubir(f);
              e.target.value = '';
            }}
          />
          <Button variant="outline" onClick={() => archivo.current?.click()} disabled={leyendo}>
            {leyendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
            {leyendo ? 'Leyendo…' : documento ? 'Cambiar' : 'Elegir archivo'}
          </Button>
          {documento && onQuitarDocumento && (
            <Button variant="ghost" size="icon" aria-label="Quitar el documento" onClick={onQuitarDocumento}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      )}

      {seguimiento && (
        <div className="rounded-xl border border-border bg-secondary/40 p-5">
          <p className="text-[15px] font-semibold" id="pregunta-seguimiento">
            {seguimiento.pregunta}
          </p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby="pregunta-seguimiento">
            {seguimiento.opciones.map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={ex.respuesta === o}
                onClick={() => onCambio({ respuesta: ex.respuesta === o ? '' : o })}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  ex.respuesta === o
                    ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-500 dark:bg-brand-500'
                    : 'border-border bg-background hover:border-brand-400',
                )}
              >
                {o}
              </button>
            ))}
          </div>
          <Input
            value={seguimiento.opciones.includes(ex.respuesta) ? '' : ex.respuesta}
            maxLength={800}
            onChange={(e) => onCambio({ respuesta: e.target.value })}
            aria-label="Otra respuesta o precisión"
            placeholder="Otra respuesta o precisión"
            className="mt-3 bg-background"
          />
        </div>
      )}

      <div>
        <h3 className="mb-4 text-base font-semibold">Datos adicionales</h3>
        <div className="grid gap-5 md:grid-cols-2">
          <Campo icono={Building2} rotulo="Área usuaria">
            {(id) => (
              <Input id={id} value={ex.area} maxLength={300} onChange={(e) => onCambio({ area: e.target.value })} placeholder="Unidad o dependencia solicitante" />
            )}
          </Campo>
          <Campo icono={Wallet} rotulo="Monto total estimado (S/)">
            {(id) => (
              <Input id={id} inputMode="decimal" value={ex.monto} maxLength={60} onChange={(e) => onCambio({ monto: e.target.value })} placeholder="Opcional" />
            )}
          </Campo>
          <Campo icono={MapPin} rotulo="Lugar de entrega o prestación">
            {(id) => (
              <Input id={id} value={ex.lugar} maxLength={500} onChange={(e) => onCambio({ lugar: e.target.value })} placeholder="Sede, dirección o ámbito" />
            )}
          </Campo>
          <Campo icono={CalendarDays} rotulo="Plazo previsto">
            {(id) => (
              <Input id={id} value={ex.plazo} maxLength={300} onChange={(e) => onCambio({ plazo: e.target.value })} placeholder="Duración y desde cuándo se cuenta" />
            )}
          </Campo>
        </div>
      </div>

      {tipo && (
        <Campo icono={NotebookPen} rotulo={preguntaDelEncargo(tipo, ex.que).pregunta}>
          {(id) => (
            <Textarea
              id={id}
              rows={2}
              value={ex.detalle}
              maxLength={2000}
              onChange={(e) => onCambio({ detalle: e.target.value })}
              placeholder="Precisa lo que ya conoces. Lo demás se completa después."
              className={AREA}
            />
          )}
        </Campo>
      )}
    </Panel>
  );
}
