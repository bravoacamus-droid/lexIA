'use client';

/**
 * ① «Datos del caso», como en el prototipo de César (21/12/2026): quién
 * prepara el documento, la actuación y el documento, la identificación
 * del contrato (sacada de las fuentes, con su origen), los hechos y la
 * decisión solicitada, las precisiones técnicas y el destinatario.
 *
 * Diferencias con el prototipo, por cómo funciona A-LexIA:
 * - El perfil es el de esta actuación. Elegir otro no lo cambia aquí:
 *   prepara otro documento del mismo expediente (la secuencia).
 * - El documento no se elige: lo decide la norma según quién emite y qué
 *   actuación es (`documentoRecomendado`, doc 28).
 * - El régimen no se elige ni se deduce por el año: sale de la fecha de
 *   convocatoria que consta en los documentos.
 */
import { useEffect, useState } from 'react';
import { Check, ClipboardList, FileText, Loader2, MessageSquareText, Pencil, Sparkles, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ACTUACIONES, finalidadDe, ORDEN_ACTUACIONES, PERFILES, PRECISIONES_DE_LA_ACTUACION, type Actuacion, type Finalidad, type Perfil } from '@/lib/ejecucion/catalogo';
import type { ActuacionDelExpediente } from '@/lib/ejecucion/estado';
import { RESPUESTA_DESTINATARIO, RESPUESTA_PRECISIONES, type CampoFicha, type Ficha } from '@/lib/ejecucion/tipos';
import { COLOR_PERFIL } from './colores';
import { ElegirFinalidad } from './finalidad';
import { ICONO_PERFIL } from './perfiles';
import { Bloque, Pildora } from './piezas';

export interface DatosDelCaso {
  pedido: string;
  precisiones: string;
  destinatario: string;
  finalidad: Finalidad;
}

export function datosDe(act: ActuacionDelExpediente): DatosDelCaso {
  const r = (id: string) => act.respuestas.find((x) => x.preguntaId === id)?.respuesta ?? '';
  return { pedido: act.pedido ?? '', precisiones: r(RESPUESTA_PRECISIONES), destinatario: r(RESPUESTA_DESTINATARIO), finalidad: finalidadDe(act.respuestas) };
}

const EJEMPLO_HECHOS: Partial<Record<Perfil, string>> = {
  defensa: 'El órgano de control cuestiona la autorización de una modificación contractual; se requiere presentar descargos.',
  contratista: 'Durante la ejecución ocurrió un evento ajeno al contratista que afectó el plazo. Solicito evaluar la ampliación.',
  supervisor: 'El contratista solicitó mayores metrados. Se requiere emitir una opinión técnica sobre su solicitud.',
};

export function PasoDatos({
  act,
  ficha,
  permitidos,
  ocupado,
  datos,
  alCambiarDatos,
  alCorregir,
  alAnalizarComo,
  alOtroPerfil,
}: {
  act: ActuacionDelExpediente;
  ficha: Ficha;
  permitidos: Perfil[];
  ocupado: boolean;
  datos: DatosDelCaso;
  alCambiarDatos: (d: DatosDelCaso) => void;
  alCorregir: (campo: CampoFicha, valor: string) => Promise<void>;
  alAnalizarComo: (a: Actuacion) => Promise<void>;
  alOtroPerfil: (p: Perfil) => void;
}) {
  const a = act.analisis;
  const figura = a?.actuacion ?? act.actuacion ?? null;
  const precisiones = PRECISIONES_DE_LA_ACTUACION[figura ?? 'otro_informe'];
  // «Hechos y decisión solicitada» es el campo principal; las precisiones
  // aparecen solo cuando el diagnóstico detecta que falta un dato, o si ya
  // tienen texto (César, doc 30, respuesta 16, 22/12/2026).
  const faltan = [...(a?.pregunta ? [a.pregunta.texto] : []), ...(a?.faltantes ?? []).filter((f) => f.nivel < 3).map((f) => f.texto)];
  const [conPrecisiones, setConPrecisiones] = useState(false);
  useEffect(() => setConPrecisiones(false), [act.id]);
  const verPrecisiones = conPrecisiones || faltan.length > 0 || datos.precisiones.trim().length > 0;
  const regimen =
    a?.regimen.clave === 'ley_30225'
      ? 'Ley N.° 30225 y su Reglamento (régimen anterior)'
      : a?.regimen.clave === 'ley_32069'
        ? 'Ley N.° 32069 y su Reglamento'
        : a
          ? 'Por determinar'
          : '';
  return (
    <div className="space-y-4">
      <Bloque icono={Users} titulo="¿Quién prepara el documento?" bajada="El perfil determina las actuaciones, el documento y los controles. Elegir otro prepara un documento nuevo en este mismo expediente.">
        <div className="grid gap-2 sm:grid-cols-2">
          {permitidos.map((p) => {
            const Icono = ICONO_PERFIL[p];
            const elegido = p === act.perfil;
            return (
              <button
                key={p}
                type="button"
                disabled={ocupado || elegido}
                onClick={() => alOtroPerfil(p)}
                aria-pressed={elegido}
                className={cn(
                  'relative flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors',
                  elegido ? 'border-2 border-generar-500 bg-generar-50/50 dark:bg-generar-900/20' : 'border-border hover:border-generar-300 disabled:opacity-60',
                )}
              >
                <span className={cn('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', COLOR_PERFIL[p].fondo)}>
                  <Icono className={cn('h-3.5 w-3.5', COLOR_PERFIL[p].texto)} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold">{PERFILES[p].nombre}</span>
                  <span className="line-clamp-2 block text-[11.5px] leading-snug text-muted-foreground">{PERFILES[p].descripcion}</span>
                </span>
                {elegido && <Check className="absolute right-2.5 top-2.5 h-4 w-4 text-generar-600" aria-hidden />}
              </button>
            );
          })}
        </div>
        <ElegirFinalidad valor={datos.finalidad} alCambiar={(finalidad) => alCambiarDatos({ ...datos, finalidad })} deshabilitada={ocupado} />
      </Bloque>

      <Bloque icono={Pencil} titulo="Actuación y documento">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[12.5px] font-semibold">
            Actuación contractual
            <select
              value={figura ?? ''}
              disabled={ocupado}
              onChange={(e) => e.target.value && void alAnalizarComo(e.target.value as Actuacion)}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] font-normal"
              title="Cambiarla vuelve a diagnosticar el caso como esa actuación"
            >
              {!figura && <option value="">Por identificar</option>}
              {ORDEN_ACTUACIONES.map((x) => (
                <option key={x} value={x}>
                  {ACTUACIONES[x].nombre}
                </option>
              ))}
            </select>
            {a && !a.actuacionPedida && (
              <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-normal text-generar-700 dark:text-generar-400">
                <Sparkles className="h-3 w-3" /> identificada por A-LexIA
              </span>
            )}
          </label>
          <div className="text-[12.5px] font-semibold">
            Documento a proyectar
            <p className="mt-1 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-[13px] font-normal">{a?.documento.titulo ?? 'Se define al diagnosticar'}</p>
            <span className="mt-1 block text-[11px] font-normal text-muted-foreground">Lo determina la norma según quién emite y qué actuación es.</span>
          </div>
        </div>
        <label className="block text-[12.5px] font-semibold">
          Destinatario o jefatura
          <input
            value={datos.destinatario}
            onChange={(e) => alCambiarDatos({ ...datos, destinatario: e.target.value })}
            maxLength={300}
            placeholder="Jefe de la Oficina de Abastecimiento"
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] font-normal outline-none focus:border-generar-400"
          />
        </label>
      </Bloque>

      <Bloque icono={FileText} titulo="Identificación del contrato" bajada="Los datos se completan a partir del contrato u orden y de los demás documentos. Revisa las coincidencias o corrígelas.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <CampoIdentificado etiqueta="Denominación del contrato" campo="objeto" ficha={ficha} ocupado={ocupado} alCorregir={alCorregir} />
          </div>
          <CampoIdentificado etiqueta="Número de contrato u orden" campo="numero_contrato" ficha={ficha} ocupado={ocupado} alCorregir={alCorregir} />
          <div className="rounded-xl border border-border bg-secondary/30 p-3">
            <p className="text-[12.5px] font-semibold">Régimen normativo</p>
            <p className="mt-1 text-[13px]">{regimen || '—'}</p>
            <Pildora tono={a?.regimen.clave === 'por_determinar' || !a ? 'gris' : 'verde'} className="mt-1.5">
              {a ? (a.regimen.clave === 'por_determinar' ? 'Sin identificar' : 'Por la fecha de convocatoria') : 'Se determina al diagnosticar'}
            </Pildora>
          </div>
        </div>
        <p className="text-[11.5px] text-muted-foreground">Si hay referencias distintas, se muestran en «Fuentes y adjuntos». El régimen no se deduce únicamente por el año del contrato.</p>
      </Bloque>

      <Bloque icono={MessageSquareText} titulo="Hechos y decisión solicitada" etiqueta="Contexto" bajada="Explica brevemente qué ocurrió, quién lo solicita y qué decisión o respuesta necesitas. No hace falta copiar el contrato ni los documentos adjuntos.">
        <textarea
          value={datos.pedido}
          onChange={(e) => alCambiarDatos({ ...datos, pedido: e.target.value })}
          rows={4}
          maxLength={6000}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] leading-relaxed outline-none focus:border-generar-400"
          aria-label="Hechos y decisión solicitada"
        />
        <p className="rounded-r-lg border-l-[3px] border-generar-300 bg-secondary/40 px-3 py-2 text-[12px] leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">Ejemplo:</span>{' '}
          {EJEMPLO_HECHOS[act.perfil] ?? 'El área usuaria identificó una necesidad adicional durante la ejecución. Se requiere evaluar si corresponde autorizarla.'}
        </p>
        {!verPrecisiones && (
          <p className="text-[12px] text-muted-foreground">
            Los datos técnicos se toman de los documentos adjuntos; si falta alguno, te lo pediremos después del diagnóstico.{' '}
            <button type="button" onClick={() => setConPrecisiones(true)} className="font-semibold text-generar-700 underline-offset-2 hover:underline dark:text-generar-400">
              Añadir una precisión ahora
            </button>
          </p>
        )}
      </Bloque>

      {verPrecisiones && (
      <Bloque icono={ClipboardList} titulo="Precisiones técnicas de la actuación" etiqueta="Datos de sustento" bajada="Completa únicamente los datos que no consten claramente en los documentos. Si ya están en las fuentes, indica su ubicación; evita repetir el relato anterior.">
        <p className="rounded-lg bg-sky-50 px-3 py-2 text-[12.5px] text-sky-900 dark:bg-sky-950/30 dark:text-sky-200">{precisiones.pide}</p>
        {faltan.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[12.5px] leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-200">
            <p className="font-semibold">El diagnóstico no encontró esto en los documentos:</p>
            <ul className="mt-0.5 list-disc pl-4">
              {faltan.slice(0, 5).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        )}
        <textarea
          value={datos.precisiones}
          onChange={(e) => alCambiarDatos({ ...datos, precisiones: e.target.value })}
          rows={3}
          maxLength={4000}
          placeholder={figura === 'ampliacion_plazo' ? '10 días calendario; hecho del 4 al 8 de agosto; carta del contratista, página 1.' : figura === 'adicional' ? '2 sedes adicionales; monto propuesto S/ 12 000; informe del área usuaria, numeral 4.2.' : ''}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] leading-relaxed outline-none focus:border-generar-400"
          aria-label="Precisiones técnicas de la actuación"
        />
        <p className="text-[11.5px] text-muted-foreground">Si desconoces el dato, deja constancia para que el diagnóstico lo identifique como pendiente.</p>
      </Bloque>
      )}
    </div>
  );
}

function CampoIdentificado({
  etiqueta,
  campo,
  ficha,
  ocupado,
  alCorregir,
}: {
  etiqueta: string;
  campo: CampoFicha;
  ficha: Ficha;
  ocupado: boolean;
  alCorregir: (campo: CampoFicha, valor: string) => Promise<void>;
}) {
  const dato = ficha[campo];
  const [valor, setValor] = useState(dato?.valor ?? '');
  const [guardando, setGuardando] = useState(false);
  useEffect(() => setValor(dato?.valor ?? ''), [dato?.valor]);
  const cambio = valor.trim() !== (dato?.valor ?? '').trim() && valor.trim().length > 0;
  return (
    <div className="rounded-xl border border-border bg-secondary/30 p-3">
      <label className="block text-[12.5px] font-semibold" htmlFor={`campo-${campo}`}>
        {etiqueta}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={`campo-${campo}`}
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="Se propone al leer los documentos"
          className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-[13px] outline-none focus:border-generar-400"
        />
        {cambio && (
          <button
            type="button"
            disabled={ocupado || guardando}
            onClick={async () => {
              setGuardando(true);
              try {
                await alCorregir(campo, valor.trim());
              } finally {
                setGuardando(false);
              }
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-generar-500 px-2.5 text-[12px] font-semibold text-white hover:bg-generar-600 disabled:opacity-50"
          >
            {guardando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Corregir
          </button>
        )}
      </div>
      <Pildora tono={!dato ? 'gris' : dato.delUsuario ? 'ambar' : 'verde'} className="mt-1.5" title={dato?.cita ? `«${dato.cita}»` : undefined}>
        {!dato ? 'Sin identificar' : dato.delUsuario ? 'Declarado por ti' : `De «${dato.documento ?? 'los documentos'}»`}
      </Pildora>
    </div>
  );
}
