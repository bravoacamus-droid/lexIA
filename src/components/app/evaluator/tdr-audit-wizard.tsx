'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, FileText, Loader2, Wand2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { PdfDropzone } from '@/components/app/evaluator/pdf-dropzone';
import { Processing } from '@/components/app/evaluator/processing';
import { LineaDeConsumo } from '@/components/app/billing/consumo-estimado';
import { avisoDePlan, creditosCambiaron } from '@/lib/billing/aviso-de-plan';
import { MAX_NOMBRE } from '@/lib/evaluacion/limite-del-nombre';
import type { LoGenerado } from '@/lib/generadores/evaluar-lo-generado';
import { cn } from '@/lib/utils';

/**
 * Contrato menor o procedimiento de selección. No es un detalle de
 * forma: el plan Consulta incluye la revisión de requerimientos de
 * contratos menores (≤ 8 UIT) pero no la de procedimientos de selección,
 * que va desde Profesional («PLANES DE A-LEXIA», 17/10/2026). El servidor
 * cobra una u otra herramienta según lo que se elija aquí y, desde el
 * 27/11/2026, el auditor revisa según el régimen y el objeto.
 */
type Regimen = 'menor_8uit' | 'seleccion';
const REGIMENES: Array<{ id: Regimen; titulo: string; detalle: string }> = [
  { id: 'menor_8uit', titulo: 'Contrato menor (≤ 8 UIT)', detalle: 'Contratación por monto igual o menor a 8 UIT.' },
  { id: 'seleccion', titulo: 'Procedimiento de selección', detalle: 'Licitación, concurso, comparación de precios u otro procedimiento.' },
];

type Objeto = 'bienes' | 'servicios' | 'consultoria_obras' | 'obras';
const OBJETOS: Array<{ id: Objeto; titulo: string }> = [
  { id: 'bienes', titulo: 'Bienes' },
  { id: 'servicios', titulo: 'Servicios' },
  { id: 'consultoria_obras', titulo: 'Consultoría de obras' },
  { id: 'obras', titulo: 'Ejecución de obras' },
];

interface UploadedFile {
  name: string;
  path: string;
  size: number;
}

/**
 * Reunión con César, 27/11/2026: primero se sube el documento y la
 * denominación se completa sola («me debería detectar ya de este
 * título»); después se eligen objeto y régimen, y se evalúa. Antes había
 * que escribir un nombre antes de subir nada.
 *
 * Documento 24 (14/12/2026): el objeto y el tipo de contratación también se
 * detectan. El tipo no se supone: si el documento no lo dice, se pide, porque
 * cambia las reglas con las que se revisa.
 *
 * `generado` es un requerimiento hecho en A-LexIA: llega con su Word y sus
 * datos puestos, que salen del formato y no hay que leer.
 */
export function TdrAuditWizard({ enDialogo = false, generado }: { enDialogo?: boolean; generado?: LoGenerado } = {}) {
  const router = useRouter();
  const [procesando, setProcesando] = useState(false);
  const [title, setTitle] = useState(generado?.titulo.slice(0, MAX_NOMBRE) ?? '');
  const [tituloEditado, setTituloEditado] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [detectada, setDetectada] = useState(false);
  const [tdr, setTdr] = useState<UploadedFile | null>(generado?.archivo ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [regimen, setRegimen] = useState<Regimen | null>(generado?.regimen ?? null);
  const [objeto, setObjeto] = useState<Objeto | null>(generado?.objeto ?? null);
  // Lo que eligió el usuario no lo pisa la lectura de otro archivo.
  const [elegidos, setElegidos] = useState({ objeto: false, regimen: false });
  // Puede elegirlos mientras se lee: la lectura mira lo último, no lo que había al empezar.
  const yaElegidos = useRef(elegidos);
  yaElegidos.current = elegidos;
  const lectura = useRef(0);

  const esElGenerado = !!generado && tdr?.path === generado.archivo.path;

  async function alSubir(f: UploadedFile | null) {
    setTdr(f);
    setDetectada(false);
    if (!f) return;
    const turno = ++lectura.current;
    setLeyendo(true);
    try {
      const r = await fetch('/api/evaluations/denominacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: f.path, tipo: 'requerimiento' }),
      });
      const j = (await r.json().catch(() => ({}))) as { denominacion?: string | null; objetoDelRequerimiento?: Objeto; regimen?: Regimen };
      if (turno !== lectura.current) return;
      if (!yaElegidos.current.objeto) setObjeto(j.objetoDelRequerimiento ?? null);
      if (!yaElegidos.current.regimen) setRegimen(j.regimen ?? null);
      if (j.denominacion && !tituloEditado) {
        setTitle(j.denominacion.slice(0, MAX_NOMBRE));
        setDetectada(true);
      } else if (!title.trim()) {
        setTitle(f.name.replace(/\.(pdf|docx)$/i, '').slice(0, MAX_NOMBRE));
      }
    } finally {
      if (turno === lectura.current) setLeyendo(false);
    }
  }

  async function startAudit() {
    if (!tdr || !regimen || title.trim().length < 3) return;
    setSubmitting(true);
    try {
      const createRes = await fetch('/api/evaluations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          bases_file_path: tdr.path,
          // tdr_audit no usa offer_files; el endpoint ya permite array vacío
          offer_files: [],
          mode: 'tdr_audit',
          regimen,
          ...(objeto ? { objeto_contratacion: objeto } : {}),
        }),
      });
      if (!createRes.ok) {
        const j = await createRes.json().catch(() => ({}));
        if (avisoDePlan(j)) {
          setSubmitting(false);
          return;
        }
        throw new Error(j.message || j.error || 'No se pudo crear la evaluación');
      }
      const { evaluation } = await createRes.json();
      creditosCambiaron();
      setProcesando(true);
      // Fire-and-forget el process
      fetch(`/api/evaluations/${evaluation.id}/process`, { method: 'POST' }).catch(() => null);

      // Poll para detectar fin
      const pollId = setInterval(async () => {
        try {
          const r = await fetch(`/api/evaluations/${evaluation.id}`);
          const j = await r.json();
          const status = j?.evaluation?.status;
          if (status === 'done' || status === 'failed') {
            clearInterval(pollId);
            router.push(`/revisor-tdr/${evaluation.id}`);
          }
        } catch {
          /* keep polling */
        }
      }, 3500);
    } catch (e) {
      toast.error((e as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence mode="wait">
      {procesando ? (
        <motion.div key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Processing
            etapas={[
              { label: 'Leyendo el requerimiento página por página', duration: 8 },
              { label: 'Revisando alcance, plazos, conformidad, pago, penalidades y garantías', duration: 50 },
              { label: 'Contrastando cada hallazgo con la Biblioteca Normativa', duration: 45 },
              { label: 'Redactando el diagnóstico', duration: 8 },
            ]}
          />
        </motion.div>
      ) : (
        <motion.div key="form" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>
          <Card className={enDialogo ? 'rounded-none border-0 bg-transparent p-0 !shadow-none' : 'p-5 sm:p-8'}>
            <div className={enDialogo ? 'mb-4' : 'mb-6'}>
              {!enDialogo && <h2 className="mb-1 text-2xl font-semibold tracking-tight">Evaluar requerimiento</h2>}
              <p className={cn('text-sm text-muted-foreground', generado && 'hidden')}>
                Sube los términos de referencia o especificaciones técnicas, en Word o PDF (hasta 50 MB). Súbelo en{' '}
                <strong className="text-foreground">Word</strong> si quieres recibir la versión mejorada con control
                de cambios sobre tu propio documento.
              </p>
            </div>

            <PdfDropzone
              folder="tdr-audit"
              value={tdr}
              onChange={alSubir}
              tipos={{
                'application/pdf': ['.pdf'],
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
              }}
              label="Arrastra el requerimiento o haz clic para subir"
            />

            <Label
              htmlFor="denominacion"
              className="mt-6 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Denominación de la contratación
            </Label>
            <div className="relative mt-1.5">
              <Textarea
                rows={2}
                id="denominacion"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value.replace(/\s*\n\s*/g, ' '));
                  setTituloEditado(true);
                  setDetectada(false);
                }}
                placeholder={tdr ? '' : 'Se completa sola al subir el documento'}
                maxLength={MAX_NOMBRE}
                className="min-h-11 pr-10"
                aria-describedby="denominacion-ayuda"
              />
              {leyendo && (
                <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-muted-foreground" />
              )}
            </div>
            <p id="denominacion-ayuda" className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground" aria-live="polite">
              {leyendo ? (
                'Leyendo la denominación, el objeto y el tipo de contratación…'
              ) : detectada ? (
                <>
                  <Wand2 className="h-3 w-3" /> Detectada del documento. Puedes corregirla.
                </>
              ) : (
                'Puedes editarla.'
              )}
            </p>

            <Label className="mt-6 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Objeto de la contratación
            </Label>
            <div role="radiogroup" aria-label="Objeto de la contratación" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {OBJETOS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={objeto === o.id}
                  onClick={() => {
                    setObjeto(o.id);
                    setElegidos((x) => ({ ...x, objeto: true }));
                  }}
                  className={cn(
                    'min-h-11 rounded-lg border bg-card px-3 py-2 text-sm font-medium transition-all',
                    objeto === o.id ? 'border-brand-500 ring-2 ring-brand-500/20' : 'border-border hover:border-brand-400',
                  )}
                >
                  {o.titulo}
                </button>
              ))}
            </div>

            <Label className="mt-6 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Tipo de contratación
            </Label>
            <div role="radiogroup" aria-label="Tipo de contratación" className="mt-2 grid gap-3 sm:grid-cols-2">
              {REGIMENES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={regimen === r.id}
                  onClick={() => {
                    setRegimen(r.id);
                    setElegidos((x) => ({ ...x, regimen: true }));
                  }}
                  className={cn(
                    'rounded-xl border bg-card p-4 text-left transition-all',
                    regimen === r.id ? 'border-brand-500 ring-2 ring-brand-500/20' : 'border-border hover:border-brand-400',
                  )}
                >
                  <span className="text-sm font-semibold">{r.titulo}</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">{r.detalle}</span>
                </button>
              ))}
            </div>

            {tdr && !leyendo && (
              <p className="mt-2 flex items-center gap-1 text-[12px] text-muted-foreground" aria-live="polite">
                {!regimen ? (
                  <span className="font-medium text-amber-800 dark:text-amber-300">
                    {esElGenerado ? 'En una compra por catálogo electrónico se elige aquí con qué reglas se revisa: las de un contrato menor o las de un procedimiento de selección.' : 'El documento no dice si es un contrato menor o un procedimiento de selección. Elígelo para continuar.'}
                  </span>
                ) : elegidos.regimen || esElGenerado ? null : (
                  <>
                    <Wand2 className="h-3 w-3 shrink-0" aria-hidden /> {objeto && !elegidos.objeto ? 'El objeto y el tipo de contratación se detectaron' : 'El tipo de contratación se detectó'} en el documento. Puedes corregirlos.
                  </>
                )}
              </p>
            )}

            {tdr && (
              <div className="mt-5 flex items-start gap-3 rounded-lg border border-border bg-secondary/30 p-4">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                <div className="text-xs leading-relaxed text-foreground/80">
                  A-LexIA revisa el alcance, los plazos, lo exigido al proveedor, la conformidad, la forma de pago, las
                  penalidades y las garantías, y contrasta cada hallazgo con la Biblioteca Normativa. Cada hallazgo
                  trae su ubicación (página, numeral, literal), el fundamento, lo que se solicita y el marco normativo.
                </div>
              </div>
            )}

            {/* Las dos modalidades cuestan lo mismo; la que se elige decide si el plan la incluye. */}
            <LineaDeConsumo
              className="mt-4"
              estimacion={{
                herramienta:
                  regimen === 'menor_8uit' ? 'evaluacion_requerimiento_menor' : 'evaluacion_requerimiento_seleccion',
                que: 'Esta revisión',
              }}
            />
            {/* César, documento 24: «¿es un costo fijo, independientemente de la cantidad de páginas?». Sí. */}
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">Es un costo fijo por requerimiento: no depende de sus páginas. Se descuenta al pulsar «Evaluar».</p>

            <div className="mt-7 flex justify-end">
              <Button
                onClick={startAudit}
                disabled={!tdr || !regimen || leyendo || submitting || title.trim().length < 3}
                loading={submitting}
                size="lg"
                variant="glow"
              >
                <Sparkles className="h-4 w-4" />
                Evaluar
              </Button>
            </div>
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
