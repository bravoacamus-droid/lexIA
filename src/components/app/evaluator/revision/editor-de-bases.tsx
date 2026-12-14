'use client';

/**
 * «Editar propuesta» y «Añadir consulta» en la evaluación de bases, del
 * prototipo de César (pantalla de bases, 05/12/2026).
 *
 * Editar no pisa el hallazgo de la IA: la edición se guarda aparte y se
 * puede volver al original (`bases/del-usuario.ts`). Lo editado y lo
 * añadido salen en el Word y en el pliego de consultas.
 */
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { CamposEditablesDeBases, HallazgoBases } from '@/lib/evaluacion/bases/tipos';
import type { DatosDePropia } from '@/lib/evaluacion/bases/del-usuario';
import { SEVERIDAD, SEVERIDADES } from './bloques';

const SELECT =
  'h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export const camposDeBases = (h: HallazgoBases): CamposEditablesDeBases => ({
  titulo: h.titulo,
  severidad: h.severidad,
  analisis: h.analisis,
  paraLaEntidad: h.paraLaEntidad,
  tipoDeSolicitud: h.paraElProveedor.tipo,
  solicitud: h.paraElProveedor.solicitud,
});

type Modo = { tipo: 'editar'; hallazgo: HallazgoBases } | { tipo: 'anadir'; seccion: string };

interface Props {
  evaluacionId: string;
  modo: Modo | null;
  /** Las secciones que se pueden elegir al añadir: «Sección General» y los capítulos. */
  secciones: string[];
  onCerrar: () => void;
  /** Lo guardado: la edición o la consulta nueva. */
  onGuardado: (cambio: { tipo: 'editar'; id: string; campos: CamposEditablesDeBases } | { tipo: 'anadir'; hallazgo: HallazgoBases }) => void;
}

const VACIO: DatosDePropia = {
  titulo: '',
  severidad: 'medio',
  analisis: '',
  paraLaEntidad: '',
  tipoDeSolicitud: 'consulta',
  solicitud: '',
  seccion: 'Sección General',
  numeral: '',
  pagina: '',
  enLasBases: '',
  norma: '',
};

export function EditorDeBases({ evaluacionId, modo, secciones, onCerrar, onGuardado }: Props) {
  const [d, setD] = useState<DatosDePropia>(VACIO);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!modo) return;
    setD(modo.tipo === 'editar' ? { ...VACIO, ...camposDeBases(modo.hallazgo) } : { ...VACIO, seccion: modo.seccion });
  }, [modo]);

  const pon = <K extends keyof DatosDePropia>(k: K, v: DatosDePropia[K]) => setD((x) => ({ ...x, [k]: v }));
  const anadiendo = modo?.tipo === 'anadir';
  const listo = d.titulo.trim().length >= 3 && (d.solicitud.trim().length >= 10 || d.paraLaEntidad.trim().length >= 10);

  async function guardar() {
    if (!modo || !listo) return;
    setGuardando(true);
    try {
      const campos: CamposEditablesDeBases = {
        titulo: d.titulo,
        severidad: d.severidad,
        analisis: d.analisis,
        paraLaEntidad: d.paraLaEntidad,
        tipoDeSolicitud: d.tipoDeSolicitud,
        solicitud: d.solicitud,
      };
      const res =
        modo.tipo === 'editar'
          ? await fetch(`/api/evaluations/${evaluacionId}/bases/hallazgos/${encodeURIComponent(modo.hallazgo.id)}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ campos }),
            })
          : await fetch(`/api/evaluations/${evaluacionId}/bases/propias`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ hallazgo: d }),
            });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.message || j.error || `Error ${res.status}`);
      onGuardado(modo.tipo === 'editar' ? { tipo: 'editar', id: modo.hallazgo.id, campos } : { tipo: 'anadir', hallazgo: j.hallazgo as HallazgoBases });
      toast.success(modo.tipo === 'editar' ? 'Propuesta guardada' : 'Consulta añadida');
      onCerrar();
    } catch (e) {
      toast.error(`No se pudo guardar: ${(e as Error).message}`);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open={!!modo} onOpenChange={(v) => !v && !guardando && onCerrar()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{anadiendo ? 'Añadir consulta u observación' : 'Editar propuesta'}</DialogTitle>
          <DialogDescription>
            {anadiendo
              ? 'Se suma a la evaluación y sale en el Word y en el pliego de consultas.'
              : 'El hallazgo original de A-LexIA se conserva: puedes volver a él cuando quieras.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {anadiendo && (
            <div className="grid gap-3 sm:grid-cols-[1fr_120px_100px]">
              <div className="space-y-1.5">
                <Label htmlFor="eb-seccion">Sección de las bases</Label>
                <select id="eb-seccion" className={SELECT} value={d.seccion} onChange={(e) => pon('seccion', e.target.value)}>
                  {secciones.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="eb-numeral">Numeral</Label>
                <Input id="eb-numeral" value={d.numeral} onChange={(e) => pon('numeral', e.target.value)} placeholder="3.2" maxLength={60} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="eb-pagina">Página</Label>
                <Input id="eb-pagina" value={d.pagina} onChange={(e) => pon('pagina', e.target.value)} placeholder="25" maxLength={20} />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="eb-titulo">Título</Label>
            <Input id="eb-titulo" value={d.titulo} onChange={(e) => pon('titulo', e.target.value)} maxLength={300} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="eb-prioridad">Prioridad</Label>
              <select id="eb-prioridad" className={SELECT} value={d.severidad} onChange={(e) => pon('severidad', e.target.value as DatosDePropia['severidad'])}>
                {SEVERIDADES.map((s) => (
                  <option key={s} value={s}>
                    {SEVERIDAD[s].nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="eb-tipo">Para el proveedor, es una</Label>
              <select id="eb-tipo" className={SELECT} value={d.tipoDeSolicitud} onChange={(e) => pon('tipoDeSolicitud', e.target.value as DatosDePropia['tipoDeSolicitud'])}>
                <option value="consulta">Consulta</option>
                <option value="observacion">Observación</option>
              </select>
            </div>
          </div>

          {anadiendo && (
            <div className="space-y-1.5">
              <Label htmlFor="eb-texto">Texto de las bases</Label>
              <Textarea id="eb-texto" rows={3} value={d.enLasBases} onChange={(e) => pon('enLasBases', e.target.value)} placeholder="Copia el texto tal como está en las bases" maxLength={4_000} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="eb-analisis">Por qué importa</Label>
            <Textarea id="eb-analisis" rows={anadiendo ? 4 : 10} value={d.analisis} onChange={(e) => pon('analisis', e.target.value)} maxLength={12_000} />
            <p className="text-[11.5px] text-muted-foreground">Deja una línea en blanco entre las partes. Un renglón corto al inicio de una parte sale como subtítulo.</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="eb-solicitud">{d.tipoDeSolicitud === 'consulta' ? 'Pregunta al comité' : 'Solicitud al comité'}</Label>
            <Textarea id="eb-solicitud" rows={anadiendo ? 3 : 6} value={d.solicitud} onChange={(e) => pon('solicitud', e.target.value)} maxLength={6_000} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="eb-entidad">Qué corregir antes de publicar (para la entidad)</Label>
            <Textarea id="eb-entidad" rows={3} value={d.paraLaEntidad} onChange={(e) => pon('paraLaEntidad', e.target.value)} maxLength={6_000} />
          </div>

          {anadiendo && (
            <div className="space-y-1.5">
              <Label htmlFor="eb-norma">Norma y artículo (opcional)</Label>
              <Input id="eb-norma" value={d.norma} onChange={(e) => pon('norma', e.target.value)} maxLength={1_000} />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button onClick={guardar} disabled={!listo || guardando}>
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
