'use client';

/**
 * El asistente de un requerimiento nuevo: clasificación, necesidad y
 * verificación de fichas (prototipo de César, 14/12/2026). Al terminar crea
 * el requerimiento con el formato que toca y sigue en el editor, donde están
 * los pasos 4 y 5.
 *
 * Hasta ahí no se cobra nada: se puede clasificar, contar la necesidad y
 * consultar las fichas gratis, y lo escrito queda en este navegador.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { guardarProyectoOriginal } from '@/lib/archivos/subir-original';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, CloudOff, FileSearch, Loader2, Sparkles } from 'lucide-react';
import { LineaDeConsumo } from '@/components/app/billing/consumo-estimado';
import { MigaDePan, Pagina } from '@/components/app/seccion/piezas';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { avisoDePlan, creditosCambiaron } from '@/lib/billing/aviso-de-plan';
import { clasificar, proponerTipo } from '@/lib/generadores/clasificar';
import { montoDe } from '@/lib/generadores/ensamblador';
import { expedienteVacio } from '@/lib/generadores/fichas/expediente';
import { denominacionDelExpediente } from '@/lib/generadores/fichas/reglas';
import type { Expediente, ItemDeFichas } from '@/lib/generadores/fichas/tipos';
import { objetoAlDia, prestacionDe, prestacionPorId } from '@/lib/generadores/prestaciones';
import { NOMBRE_DE_VIA, tipoPorId, type Via } from '@/lib/generadores/rutas';
import { adelgazarDocx, esDocx } from '@/lib/subidas/adelgazar-docx';
import { LIMITE_CUERPO_BYTES, enMegas } from '@/lib/subidas/limites';
import { leerRespuesta } from '@/lib/subidas/leer-respuesta';
import { BarraDePasos } from './barra-de-pasos';
import { dejarRecado, guardarBorrador, leerBorradores, quitarBorrador, type BorradorLocal } from './borradores-locales';
import { PasoClasificacion, razonesOAviso } from './paso-clasificacion';
import { PasoNecesidad, type DocumentoDeApoyo } from './paso-necesidad';
import { PasoVerificacion, type Cambio } from './paso-verificacion';
import { Panel } from './piezas';

const INICIO = '/generador/requerimiento-plantilla';

export const clasificado = (ex: Expediente) => !!ex.via && !!ex.objeto && !!ex.tipo && !!ex.prestacion;

/** Elegir la vía y el tipo no es un borrador: hay algo escrito o adjunto. */
const conContenido = (ex: Expediente) =>
  [ex.que, ex.paraQue, ex.resultado, ex.area, ex.monto, ex.lugar, ex.plazo, ex.detalle, ex.respuesta, ...Object.values(ex.datos ?? {})].some((x) => x.trim());

export function AsistenteDeRequerimiento({
  usuario,
  inicial,
  borradorId,
  entrada,
  consultar,
}: {
  usuario: string;
  /** Lo que ya se eligió en la portada. */
  inicial: Partial<Expediente>;
  /** Seguir con uno empezado. */
  borradorId: string | null;
  /** «Describir mi necesidad» y «Usar documento» entran por el paso 2. */
  entrada: 'clasificar' | 'describir' | 'documento';
  consultar?: (items: Array<{ id: string; nombre: string; cubso?: string }>) => Promise<Record<string, ItemDeFichas['resultados']>>;
}) {
  const router = useRouter();
  const [id, setId] = useState(borradorId ?? '');
  const [ex, setEx] = useState<Expediente>(() => ({ ...expedienteVacio(), ...inicial }));
  const [paso, setPaso] = useState(entrada === 'clasificar' ? 0 : 1);
  const [documento, setDocumento] = useState<DocumentoDeApoyo | null>(null);
  const [cargado, setCargado] = useState(false);
  const [razones, setRazones] = useState<string[]>([]);
  const [falta, setFalta] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [guardado, setGuardado] = useState<'si' | 'no' | null>(null);
  const [creando, setCreando] = useState(false);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  /** Ya se creó: no se vuelve a guardar el borrador que se acaba de quitar. */
  const terminado = useRef(false);

  const cambiar = useCallback((c: Cambio) => {
    setEx((p) => ({ ...p, ...(typeof c === 'function' ? c(p) : c) }));
  }, []);

  // El borrador vive en el navegador: se lee después de montar.
  useEffect(() => {
    const previo = borradorId ? leerBorradores(usuario).find((b) => b.id === borradorId) : undefined;
    if (previo) {
      // Los guardados antes del 24/12/2026 no separan las dos consultorías ni
      // dicen la prestación.
      const p = { ...expedienteVacio(), ...previo.expediente };
      setEx({ ...p, objeto: objetoAlDia(p.objeto, p.tipo), prestacion: p.prestacion ?? prestacionDe(p.que, p.tipo) });
      setPaso(Math.min(previo.paso, 2));
      setDocumento(previo.documento);
    } else {
      setId(crypto.randomUUID());
    }
    setCargado(true);
  }, [borradorId, usuario]);

  useEffect(() => {
    if (!cargado || !id) return;
    // No se guarda un asistente vacío: entrar y salir no deja borrador.
    if (!documento && !conContenido(ex)) return;
    const espera = setTimeout(() => {
      if (terminado.current) return;
      const b: BorradorLocal = { id, expediente: ex, paso, documento, actualizado: new Date().toISOString() };
      setGuardado(guardarBorrador(usuario, b) ? 'si' : 'no');
    }, 500);
    return () => clearTimeout(espera);
  }, [cargado, documento, ex, id, paso, usuario]);

  const ir = (destino: number) => {
    if (destino > paso && paso <= 1 && destino >= 2 && !ex.que.trim()) {
      setFalta(true);
      setPaso(1);
      return;
    }
    setFalta(false);
    // Se describió antes de clasificar: se propone y se confirma en el 1.
    if (destino >= 2 && !clasificado(ex)) {
      const c = clasificar(ex.que, { via: ex.via, monto: montoDe(ex.monto) });
      const via = ex.via ?? c.via;
      const objeto = ex.objeto ?? c.objeto;
      const propuesto = ex.prestacion ? {} : ex.objeto ? proponerTipo(ex.que, via, objeto) : { tipo: c.tipo, prestacion: c.prestacion };
      cambiar({ via, objeto, ...propuesto });
      setRazones(razonesOAviso(c));
      setPaso(0);
      subir();
      return;
    }
    if (destino === 2) {
      // El primer ítem nace con lo que se pidió, para no escribirlo dos veces.
      cambiar((p) =>
        p.items[0] && !p.items[0].nombre.trim()
          ? { items: p.items.map((x, i) => (i === 0 ? { ...x, nombre: denominacionDelExpediente(p).slice(0, 400) } : x)) }
          : {},
      );
    }
    setPaso(destino);
    subir();
  };

  const continuar = () => {
    if (paso === 0) {
      // Quien ya contó su necesidad no pasa otra vez por el paso 2.
      const propuesta = razones.length > 0;
      setRazones([]);
      ir(ex.que.trim() && entrada !== 'clasificar' && propuesta ? 2 : 1);
      return;
    }
    if (paso === 1) return ir(2);
    setConfirmar(denominacionDelExpediente(ex));
  };

  /** El archivo tal como se adjuntó: se guarda al crear, cuando ya hay dónde. */
  const adjunto = useRef<File | null>(null);
  async function leerDocumento(original: File) {
    setLeyendo(true);
    try {
      const f = original.size > LIMITE_CUERPO_BYTES && esDocx(original) ? (await adelgazarDocx(original)).archivo : original;
      if (f.size > LIMITE_CUERPO_BYTES) {
        toast.error('El archivo es demasiado grande', {
          description: `Pesa ${enMegas(f.size)} y el máximo es ${enMegas(LIMITE_CUERPO_BYTES)}. Guárdalo sin imágenes.`,
        });
        return;
      }
      const form = new FormData();
      form.append('file', f);
      const leida = await leerRespuesta<{ texto: string; paginas?: number; recortado: boolean }>(
        await fetch('/api/generadores/leer-documento', { method: 'POST', body: form }),
      );
      if (!leida.ok || !leida.datos) {
        toast.error('No se pudo leer el documento', { description: leida.mensaje });
        return;
      }
      const { texto, paginas, recortado } = leida.datos;
      setDocumento({ nombre: original.name, texto, paginas });
      adjunto.current = original;
      const nombre = denominacionEnTexto(texto);
      if (nombre && !ex.que.trim()) cambiar({ que: nombre });
      toast.success('Documento leído', {
        description: recortado
          ? 'Es muy largo: se usarán las primeras páginas.'
          : nombre && !ex.que.trim()
            ? 'Tomé la denominación del documento. Revísala.'
            : undefined,
      });
    } catch (e) {
      toast.error('No se pudo leer el documento', { description: (e as Error).message });
    } finally {
      setLeyendo(false);
    }
  }

  async function crear(denominacion: string) {
    const tipo = tipoPorId(ex.tipo);
    if (!tipo?.plantilla) return;
    setCreando(true);
    try {
      const res = await fetch('/api/generadores/requerimientos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plantilla_id: tipo.plantilla,
          denominacion: denominacion.trim(),
          cuantia: montoDe(ex.monto) ?? undefined,
          expediente: ex,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (avisoDePlan(j)) return;
        toast.error('No se pudo crear el requerimiento', {
          description: j?.error === 'invalid_payload' ? 'Algún dato es demasiado largo. Revisa la necesidad y los ítems.' : (j?.message ?? j?.error ?? 'Vuelve a intentarlo.'),
        });
        return;
      }
      terminado.current = true;
      dejarRecado(j.id, { documento });
      if (documento && adjunto.current?.name === documento.nombre) await guardarProyectoOriginal(j.id, adjunto.current);
      quitarBorrador(usuario, id);
      creditosCambiaron();
      router.push(`${INICIO}/${j.id}`);
    } catch (e) {
      toast.error('No se pudo crear el requerimiento', { description: (e as Error).message });
    } finally {
      setCreando(false);
    }
  }

  const tipo = tipoPorId(ex.tipo);
  const prestacion = prestacionPorId(ex.prestacion);
  /** Con la necesidad ya contada no se sigue sin clasificar: daría vueltas. */
  const faltaClasificar = paso === 0 && !clasificado(ex) && (!!ex.que.trim() || (!!ex.via && !!ex.objeto));

  return (
    <Pagina className="max-w-[1120px] pb-24 md:pb-8">
      <MigaDePan
        trozos={[
          { label: 'Inicio', href: '/app' },
          { label: 'Generar', href: '/generar' },
          { label: 'Requerimientos', href: INICIO },
          { label: 'Nuevo' },
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Nuevo requerimiento</h1>
        <div className="flex items-center gap-3">
          {guardado && (
            <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground" role="status">
              {guardado === 'si' ? <Check className="h-4 w-4 text-generar-600 dark:text-generar-400" /> : <CloudOff className="h-4 w-4" />}
              {guardado === 'si' ? 'Guardado en este navegador' : 'Sin guardar: el navegador no lo permite'}
            </span>
          )}
          <Button variant="outline" onClick={() => router.push(INICIO)}>
            Guardar y salir
          </Button>
        </div>
      </div>

      <BarraDePasos
        actual={paso}
        alcanzable={(i) => i <= 1 || (i === 2 && !!ex.que.trim() && clasificado(ex))}
        hecho={(i) => (i === 0 ? clasificado(ex) : i === 1 ? !!ex.que.trim() : i === 2 ? ex.items.some((x) => x.consultadoCon) : false)}
        onIr={ir}
      />

      {!cargado ? (
        <Panel className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Abriendo el borrador…
        </Panel>
      ) : paso === 0 ? (
        <PasoClasificacion expediente={ex} onCambio={cambiar} razones={razones} onRazones={setRazones} />
      ) : paso === 1 ? (
        <PasoNecesidad
          seEligeElTipo
          expediente={ex}
          onCambio={(c) => {
            cambiar(c);
            if (c.que?.trim()) setFalta(false);
          }}
          falta={falta}
          documento={documento}
          leyendo={leyendo}
          onSubir={(f) => void leerDocumento(f)}
          onQuitarDocumento={() => setDocumento(null)}
          bajada={
            entrada === 'documento' && !documento
              ? 'Adjunta tu documento y di en una línea qué necesitas. A-LexIA lo reparte después en el formato.'
              : undefined
          }
        />
      ) : (
        <PasoVerificacion
          expediente={ex}
          onCambio={cambiar}
          consultar={consultar}
          onVia={(c) => {
            cambiar(c);
            // Si la vía nueva no tiene ese objeto o el tipo queda por elegir,
            // se termina de clasificar antes de seguir.
            if (!c.prestacion) setPaso(0);
            toast.success(`Ahora va por ${NOMBRE_DE_VIA[c.via as Via].toLowerCase()}`, { description: 'Lo que escribiste se conserva.' });
          }}
        />
      )}

      <div className="sticky bottom-16 z-20 flex items-center justify-between gap-3 rounded-2xl border border-border bg-card/95 p-3 shadow-soft backdrop-blur md:bottom-4">
        <Button variant="outline" onClick={() => (paso === 0 ? router.push(INICIO) : ir(paso - 1))}>
          <ArrowLeft className="h-4 w-4" />
          {paso === 0 ? 'Volver' : 'Anterior'}
        </Button>
        <div className="flex items-center gap-3">
            {faltaClasificar && (
              <span className="hidden text-[13px] text-muted-foreground sm:inline">
                Falta elegir {!ex.via ? 'la vía' : !ex.objeto ? 'el objeto' : 'el tipo'}
              </span>
            )}
            <Button onClick={continuar} disabled={!cargado || leyendo || faltaClasificar}>
            {paso === 2 ? <Sparkles className="h-4 w-4" /> : paso === 1 && clasificado(ex) ? <FileSearch className="h-4 w-4" /> : null}
            {paso === 0 ? 'Continuar' : paso === 1 ? (clasificado(ex) ? 'Verificar fichas' : 'Ver qué me corresponde') : 'Generar borrador'}
            {paso === 0 && <ArrowRight className="h-4 w-4" />}
            </Button>
          </div>
      </div>

      <Dialog open={confirmar !== null} onOpenChange={(v) => !v && !creando && setConfirmar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generar el borrador</DialogTitle>
            <DialogDescription>
              {tipo?.documento} para {(prestacion ?? tipo)?.nombre.toLowerCase()}, {ex.via && NOMBRE_DE_VIA[ex.via].toLowerCase()}. Puedes
              corregir el nombre de la contratación ahora o después.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="denominacion">Denominación de la contratación</Label>
            <Input id="denominacion" value={confirmar ?? ''} maxLength={500} onChange={(e) => setConfirmar(e.target.value)} className="mt-1.5" />
          </div>
          <LineaDeConsumo
            estimacion={{
              herramienta: ex.via === 'menor' ? 'requerimiento_menor' : 'requerimiento_seleccion',
              que: 'Este requerimiento',
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmar(null)} disabled={creando}>
              Cancelar
            </Button>
            <Button onClick={() => void crear(confirmar ?? '')} disabled={creando || (confirmar ?? '').trim().length < 2}>
              {creando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {creando ? 'Creando…' : 'Generar borrador'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Pagina>
  );
}

const subir = () => window.scrollTo({ top: 0, behavior: 'smooth' });

/**
 * La denominación, si el documento la trae rotulada. No se adivina: si no
 * está, la escribe la persona.
 */
function denominacionEnTexto(texto: string): string | null {
  const m = texto
    .slice(0, 12_000)
    .match(/(?:denominaci[oó]n|objeto)\s+de\s+la\s+(?:contrataci[oó]n|convocatoria)\s*[:|.\-–]*\s*["“«]?([^\n|"”»]{12,300})/i);
  return m ? m[1].replace(/\s+/g, ' ').trim() : null;
}
