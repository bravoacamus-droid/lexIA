'use client';

/**
 * Cada documento de la calificación en su tarjeta (César, 28/12/2026): sus
 * datos, su observación y, debajo, su «Sustento en la biblioteca», tanto si
 * se acepta como si se observa. Antes los criterios del Tribunal iban juntos
 * al final del requisito y no se sabía a qué contrato respondía cada uno.
 *
 * Los contratos, los certificados del personal y los demás documentos
 * comparten la misma tarjeta; lo que se muestra lo arma
 * `tarjetas-del-requisito.ts`.
 */
import { BookOpen, ChevronDown, Coins, FileText, Gavel, GitCompareArrows } from 'lucide-react';
import type { CertificadoEvaluado, ContratacionEvaluada, DocumentoEvaluado, EstadoDeLaPieza, Evidencia, FichaRequisito, SustentoDelDocumento } from '@/lib/evaluacion/etapas';
import { conflictoEnBreve, observacionesLegibles, resumenDeLaExperiencia } from '@/lib/evaluacion/experiencia-legible';
import { diasDelPeriodo, participacionDe, sinSustentoPropio, tarjetasDelRequisito, type DatosDelPostor, type GrupoDeTarjetas } from '@/lib/evaluacion/tarjetas-del-requisito';
import type { ObjetoDelSustento } from '@/lib/evaluacion/sustento-del-documento';
import { cn } from '@/lib/utils';
import { Pastilla } from './piezas';

type Dato = [etiqueta: string, valor: string];

const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const TONO: Record<EstadoDeLaPieza, 'cumple' | 'subsanable' | 'no_cumple'> = { computa: 'cumple', por_verificar: 'subsanable', no_computa: 'no_cumple' };

/** «Folio 53» y «53» se muestran igual. */
export const enFolio = (u: string) => (/^\s*\d+(?:\s*[-–y,]\s*\d+)*\s*$/.test(u) ? `Folio ${u.trim()}` : u.charAt(0).toUpperCase() + u.slice(1));

/** Una caja con su icono y su título, como las de la maqueta de César (22/12/2026). */
export function Bloque({ titulo, icono: Icono, children, className }: { titulo: string; icono: typeof Coins; children: React.ReactNode; className?: string }) {
  return (
    <section aria-label={titulo} className={cn('flex gap-3 rounded-xl border border-border bg-card px-4 py-3.5', className)}>
      <Icono aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.6} />
      <div className="min-w-0 flex-1">
        <h4 className="text-[14.5px] font-semibold leading-snug">{titulo}</h4>
        <div className="mt-1 text-pretty text-[14px] leading-relaxed">{children}</div>
      </div>
    </section>
  );
}

/** El texto entero, a un clic: lo corto se lee primero. */
function Completo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <details className="mt-1.5">
      <summary className="cursor-pointer text-[13px] font-medium text-muted-foreground hover:text-foreground">{titulo}</summary>
      <p className="mt-1 break-words text-[13.5px]">{children}</p>
    </details>
  );
}

/** Las cifras de la cabecera de un requisito o de una persona. */
function Cabecera({ datos, destacado, className }: { datos: Dato[]; destacado?: string; className?: string }) {
  if (!datos.length) return null;
  return (
    <dl className={cn('grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]', className)}>
      {datos.map(([etiqueta, valor]) => (
        <div key={etiqueta} className={cn('bg-card px-4 py-3', etiqueta === destacado && 'bg-evaluar-50 dark:bg-evaluar-900/40', valor.length > 70 && 'sm:col-span-2')}>
          <dt className="text-[12.5px] text-muted-foreground">{etiqueta}</dt>
          <dd className={cn('mt-0.5 break-words tabular-nums', valor.length > 40 ? 'text-pretty text-[13.5px] leading-relaxed' : 'text-[16px] font-semibold')}>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Los datos de un documento, uno debajo de otro. */
function Datos({ lista, destacado }: { lista: Dato[]; destacado?: string }) {
  return (
    <dl className="space-y-1.5">
      {lista.map(([etiqueta, valor]) => (
        <div key={etiqueta} className={cn('grid gap-x-3 text-[13.5px] leading-relaxed min-[420px]:grid-cols-[140px_minmax(0,1fr)]', etiqueta === destacado && '-mx-2.5 rounded-lg bg-evaluar-50 px-2.5 py-1.5 dark:bg-evaluar-900/40')}>
          <dt className="text-muted-foreground">{etiqueta}</dt>
          <dd className={cn('break-words', etiqueta === destacado && 'text-[15px] font-semibold tabular-nums')}>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * «Sustento en la biblioteca»: las fuentes a la vista y, al abrir, lo que
 * dice cada una y cómo se aplica a este documento.
 */
function SustentoEnLaBiblioteca({ lista }: { lista?: SustentoDelDocumento[] }) {
  if (!lista?.length) return null;
  return (
    <details className="group/sustento border-t border-border bg-secondary/30">
      <summary className="flex cursor-pointer list-none items-start gap-2.5 px-4 py-3 hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <BookOpen aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.8} />
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold">Sustento en la biblioteca</span>
          <span className="mt-0.5 block text-pretty text-[12.5px] leading-relaxed text-muted-foreground group-open/sustento:hidden">{[...new Set(lista.map((s) => s.fuente))].join(' · ')}</span>
        </span>
        <ChevronDown aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open/sustento:rotate-180 motion-reduce:transition-none" />
      </summary>
      <ul className="space-y-3 px-4 pb-4 pl-[42px]">
        {lista.map((s, i) => (
          <li key={i} className="text-pretty text-[13.5px] leading-relaxed">
            {s.documentId ? (
              <a href={`/biblioteca/documento/${s.documentId}`} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-400">
                {s.fuente}
              </a>
            ) : (
              <span className="font-semibold">{s.fuente}</span>
            )}
            <span className="block">
              <span className="text-muted-foreground">Criterio: </span>
              {s.criterio}
            </span>
            {s.aplicacion && (
              <span className="block">
                <span className="text-muted-foreground">Aplicación: </span>
                {s.aplicacion}
              </span>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

interface Tarjeta {
  n: string;
  titulo: string;
  subtitulo?: string;
  estado?: EstadoDeLaPieza;
  /** Lo que se cuenta, junto al resultado: «Días computables: 720». */
  cuenta?: string;
  izquierda: Dato[];
  derecha?: Dato[];
  destacado?: string;
  observacion: string[];
  mas?: string[];
  sustento?: SustentoDelDocumento[];
}

function TarjetaDeDocumento({ t }: { t: Tarjeta }) {
  const observado = t.estado === 'por_verificar' || t.estado === 'no_computa';
  return (
    <li className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-start gap-3 px-4 pt-3.5">
        <span aria-hidden className="inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md bg-secondary px-1.5 text-[13px] font-semibold tabular-nums text-muted-foreground">
          {t.n}
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
          <div className="min-w-0 flex-1 basis-56">
            <h5 className="break-words text-[15px] font-semibold leading-snug">{t.titulo}</h5>
            {t.subtitulo && <p className="mt-0.5 break-words text-[13px] text-muted-foreground">{t.subtitulo}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {t.cuenta && <span className="text-[13px] font-semibold tabular-nums">{t.cuenta}</span>}
            {t.estado && <Pastilla tono={TONO[t.estado]}>{t.estado === 'computa' ? 'Aceptado' : t.estado === 'por_verificar' ? 'Observado' : 'No se acepta'}</Pastilla>}
          </div>
        </div>
      </div>
      <div className="space-y-3 px-4 pb-4 pt-3">
        {(t.izquierda.length > 0 || !!t.derecha?.length) && (
          <div className={cn('grid gap-x-8 gap-y-1.5', !!t.derecha?.length && 'lg:grid-cols-2')}>
            {t.izquierda.length > 0 && <Datos lista={t.izquierda} />}
            {!!t.derecha?.length && <Datos lista={t.derecha} destacado={t.destacado} />}
          </div>
        )}
        {t.observacion.length > 0 && (
          <div
            className={cn(
              'rounded-lg border px-3.5 py-2.5 text-pretty text-[13.5px] leading-relaxed',
              t.estado === 'no_computa' ? 'border-red-200 bg-red-50/60 dark:border-red-900/60 dark:bg-red-950/20' : t.estado === 'por_verificar' ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20' : 'border-border bg-secondary/40',
            )}
          >
            <p className="font-semibold">{observado ? 'Observación y análisis' : 'Análisis'}</p>
            {t.observacion.map((o, i) => (
              <p key={i} className={i ? 'mt-1' : undefined}>
                {o}
              </p>
            ))}
          </div>
        )}
        {!!t.mas?.length && t.mas.map((x, i) => <p key={i} className="break-words text-[13px] leading-relaxed text-muted-foreground">{x}</p>)}
      </div>
      <SustentoEnLaBiblioteca lista={t.sustento} />
    </li>
  );
}

const conDatos = (xs: Array<[string, string | undefined]>): Dato[] => xs.filter((x): x is Dato => !!x[1]?.trim());
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Lo que suma cada contrato; el que el análisis no pudo separar se dice. */
const computable = (c: ContratacionEvaluada) => (c.estado === 'no_computa' ? soles(0) : c.importe === null ? 'No se pudo separar del total' : soles(c.importe));

function tarjetaDelContrato(c: ContratacionEvaluada): Tarjeta {
  const notas = observacionesLegibles(c);
  // El texto de antes guardaba solo los primeros 120 caracteres.
  const objeto = c.objeto.length >= 118 && c.objeto.length <= 120 ? `${c.objeto}…` : c.objeto;
  const total = c.montoDelContrato ?? c.montoQueConsta;
  return {
    n: c.n,
    titulo: c.contrato || c.cliente || `Contratación ${c.n}`,
    subtitulo: c.folios ? enFolio(c.folios) : undefined,
    estado: c.estado,
    izquierda: conDatos([
      ['Contratante', c.cliente],
      ['Objeto', objeto],
      ['Fecha de inicio', c.fechaInicio],
      ['Fecha de término', c.fechaTermino],
      ['Especialidad', c.clasificacion?.especialidad],
      ['Subespecialidad', c.clasificacion?.subespecialidad],
      ['Titular original', c.titularidad?.titular],
      ['Quién la aporta', c.titularidad?.aportante],
      ['Tipo de experiencia', c.titularidad?.tipo],
    ]),
    derecha: conDatos([
      ['Importe declarado', soles(c.montoDeclarado)],
      ['Monto computable', computable(c)],
      ['Monto del contrato', total && Math.abs(total - c.montoDeclarado) > 1 ? soles(total) : ''],
      ['Participación', participacionDe(c)],
      ['Documento de cierre', mayuscula(c.documentoDeCierre.trim().replace(/\.$/, ''))],
      ['Declaración jurada (72.3)', c.titularidad?.declaracion],
      ['Resultado documental', c.titularidad?.resultado],
    ]),
    destacado: 'Monto computable',
    observacion: [
      ...(notas.length ? notas : ['Los documentos acreditan la contratación y su monto.']),
      ...(c.estado === 'por_verificar' && c.importe ? ['El monto computable queda sujeto a lo que decida el comité.'] : []),
    ],
    sustento: c.sustento,
  };
}

function tarjetaDelCertificado(c: CertificadoEvaluado, i: number): Tarjeta {
  const dias = diasDelPeriodo(c);
  const cuentan = c.dias ?? (c.estado === 'no_computa' ? 0 : dias);
  return {
    n: String(i + 1),
    titulo: c.documento || 'Certificado o constancia',
    subtitulo: c.folio ? enFolio(c.folio) : undefined,
    estado: c.estado,
    cuenta: cuentan === null ? (c.meses ? `${c.meses.toLocaleString('es-PE')} meses` : undefined) : `Días ${c.estado === 'por_verificar' ? 'por confirmar' : 'computables'}: ${cuentan.toLocaleString('es-PE')}`,
    izquierda: conDatos([
      ['Quién lo otorgó', c.empleador || 'No se identifica'],
      ['Cargo', c.cargo],
      ['Actividad', c.actividad ? mayuscula(c.actividad) : ''],
      ['Obra o servicio', c.obra],
      ['Especialidad', c.especialidad],
      ['Subespecialidad', c.subespecialidad],
    ]),
    derecha: conDatos([
      ['Fecha de inicio', c.desde || 'No consta'],
      ['Fecha de fin', c.hasta || 'No consta'],
      ['Días', dias === null ? '' : dias.toLocaleString('es-PE')],
      ['Fecha de emisión', c.emitido],
    ]),
    observacion: [c.motivo ? `${mayuscula(c.motivo)}${/[.!?]$/.test(c.motivo) ? '' : '.'}` : 'Se acepta: el documento permite conocer el cargo, el período y quién lo emite.'],
    sustento: c.sustento,
  };
}

function tarjetaDelDocumento(d: DocumentoEvaluado): Tarjeta {
  return {
    n: d.n,
    titulo: d.documento,
    subtitulo: d.folio ? enFolio(d.folio) : undefined,
    estado: d.estado,
    izquierda: d.datos,
    observacion: d.observacion ? [d.observacion] : [],
    sustento: d.sustento,
  };
}

function Tarjetas({ titulo, lista }: { titulo: string; lista: Tarjeta[] }) {
  if (!lista.length) return null;
  return (
    <section aria-label={titulo}>
      <h4 className="text-[15px] font-semibold tracking-tight">
        {titulo} ({lista.length})
      </h4>
      <ol className="mt-2.5 space-y-3">
        {lista.map((t, i) => (
          <TarjetaDeDocumento key={i} t={t} />
        ))}
      </ol>
    </section>
  );
}

export function Hojas({ lista }: { lista: Evidencia[] }) {
  return (
    <ul className="space-y-2">
      {lista.map((x, i) => (
        <li key={i} className="rounded-lg bg-secondary/50 px-3.5 py-2.5 text-[14px]">
          <span className="font-semibold">{x.ubicacion ? enFolio(x.ubicacion) : x.documento}</span>
          {x.ubicacion && <span className="text-muted-foreground"> · {x.documento}</span>}
          {x.cita && <span className="mt-0.5 block text-[13.5px] text-foreground/80">«{x.cita}»</span>}
        </li>
      ))}
    </ul>
  );
}

const MARCA = { cumple: 'Acredita', subsanable: 'Subsanable', no_cumple: 'No acredita', revision_humana: 'Por decidir' } as const;

/** Lo de una persona, un equipo o un local. */
function Grupo({ g, sola }: { g: GrupoDeTarjetas; sola: boolean }) {
  const contenido = (
    <div className="space-y-3">
      <Cabecera datos={g.cabecera} destacado="Experiencia total computable" />
      {(g.exigido || (g.acreditado && !g.cabecera.length)) && (
        <div className="space-y-1 text-pretty text-[14px] leading-relaxed">
          {g.exigido && (
            <p>
              <span className="font-semibold">Lo que exigen las Bases: </span>
              {g.exigido}
            </p>
          )}
          {g.acreditado && !g.cabecera.length && (
            <p>
              <span className="font-semibold">Lo que acredita: </span>
              {g.acreditado}
            </p>
          )}
        </div>
      )}
      {g.observaciones.length > 0 && (
        <div className="text-pretty text-[14px] leading-relaxed">
          <p className="font-semibold">Conclusión</p>
          <ul className="mt-0.5 list-disc space-y-1 pl-5">
            {g.observaciones.map((o, i) => (
              <li key={i}>{o}</li>
            ))}
          </ul>
        </div>
      )}
      <Tarjetas titulo="Evaluación de certificados y constancias" lista={g.certificados.map(tarjetaDelCertificado)} />
      <Tarjetas titulo="Evaluación de los documentos" lista={g.documentos.map(tarjetaDelDocumento)} />
      {!g.certificados.length && !g.documentos.length && !g.otras.length && <p className="text-[13.5px] text-muted-foreground">No se citó ningún documento de la oferta.</p>}
      {g.otras.length > 0 &&
        (g.certificados.length || g.documentos.length ? (
          <details>
            <summary className="cursor-pointer text-[13px] font-medium text-muted-foreground hover:text-foreground">Otras hojas citadas ({g.otras.length})</summary>
            <div className="mt-2">
              <Hojas lista={g.otras} />
            </div>
          </details>
        ) : (
          <Hojas lista={g.otras} />
        ))}
    </div>
  );
  if (!g.titulo) return contenido;
  return (
    <section aria-label={g.titulo} className={cn(!sola && 'rounded-2xl border border-border bg-background')}>
      <header className={cn('flex flex-wrap items-start justify-between gap-3', sola ? 'pb-3' : 'border-b border-border px-4 py-3')}>
        <div className="min-w-0">
          <h4 className="text-pretty text-[15.5px] font-semibold leading-snug">{g.persona || g.titulo}</h4>
          {g.persona && <p className="text-[13.5px] text-muted-foreground">{g.titulo}</p>}
        </div>
        {g.resultado && <Pastilla tono={g.resultado}>{MARCA[g.resultado]}</Pastilla>}
      </header>
      <div className={cn(!sola && 'p-4')}>{contenido}</div>
    </section>
  );
}

/** El desarrollo de un requisito de calificación: resumen, sustento y documentos. */
export function CuerpoDeLaCalificacion({ ficha: f, postor, objeto, children }: { ficha: FichaRequisito; postor: DatosDelPostor; objeto: ObjetoDelSustento; children?: React.ReactNode }) {
  const t = tarjetasDelRequisito(f, postor, objeto);
  const { analisis, despues, montos } = t.sustento;
  const enBreve = f.conflicto ? conflictoEnBreve(f.conflicto) : null;
  const general = analisis.search(/Advertencia sobre las Bases:|No se pudo revisar/);
  const deContratos = t.contratos.length > 0;
  const varios = t.grupos.filter((g) => g.titulo).length > 1;
  // En la experiencia del postor César pidió quitarlo (28/12/2026); en los
  // demás, cada persona o equipo ya dice lo que se le exige.
  const exigidoAparte = !deContratos && !!f.reglaBases && !t.grupos.some((g) => g.exigido);
  return (
    <div className="space-y-3.5 bg-secondary/20 px-3 pb-5 pt-3 sm:px-5">
      {despues.map((d, i) => (
        <Bloque key={i} titulo={d.rotulo} icono={Gavel}>
          {d.texto}
        </Bloque>
      ))}
      <Cabecera
        datos={deContratos && montos ? [['Monto exigido', montos.exigido ? soles(montos.exigido) : 'No se leyó'], ['Monto declarado', soles(montos.declarado)], ['Monto computable', soles(montos.computable)]] : t.resumen}
        destacado="Monto computable"
      />
      <Bloque titulo={despues.length ? 'Lo que advirtió el análisis' : 'Sustento de la evaluación'} icono={FileText}>
        {deContratos ? (
          <>
            {resumenDeLaExperiencia(t.contratos, montos, analisis)}
            {general >= 0 && <p className="mt-1.5">{analisis.slice(general)}</p>}
            <Completo titulo="Ver el análisis completo">{analisis}</Completo>
          </>
        ) : (
          analisis || 'Sin observaciones.'
        )}
      </Bloque>
      {exigidoAparte && (
        <Bloque titulo="Lo que exigen las Bases" icono={BookOpen}>
          {f.reglaBases}
        </Bloque>
      )}
      <Tarjetas titulo="Evaluación de contrataciones" lista={t.contratos.map(tarjetaDelContrato)} />
      {t.grupos.map((g, i) => (
        <Grupo key={i} g={g} sola={!varios} />
      ))}
      {sinSustentoPropio(t) && f.jurisprudencia.length > 0 && (
        <Bloque titulo="Sustento en la biblioteca" icono={BookOpen}>
          <ul className="space-y-1.5">
            {f.jurisprudencia.map((j, i) => (
              <li key={i}>
                <span className="font-semibold">{j.resolucion}</span>: {j.criterio}
                {j.aplicable && <span className="block text-[13px] text-muted-foreground">{j.aplicable}</span>}
              </li>
            ))}
          </ul>
        </Bloque>
      )}
      {f.conflicto && (
        <Bloque titulo="Criterios que se contradicen" icono={GitCompareArrows}>
          {enBreve ?? f.conflicto}
          {enBreve && <Completo titulo="Ver las dos lecturas">{f.conflicto}</Completo>}
        </Bloque>
      )}
      {children}
    </div>
  );
}
