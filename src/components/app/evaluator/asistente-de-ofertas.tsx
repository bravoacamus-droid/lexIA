'use client';

/**
 * «Nueva evaluación» de ofertas en los tres pasos del prototipo de César
 * (alexia-evaluacion-ofertas, 12/12/2026): las Bases y el pliego de
 * absolución, los datos del procedimiento y de quien evalúa, y las ofertas.
 *
 * Primero se suben las Bases: de ellas salen el nombre, la ruta y el
 * objeto, que el usuario solo confirma. Todo lo del segundo paso, salvo el
 * nombre, es opcional y se puede completar después en el expediente.
 *
 * La auto-revisión del proveedor (/revision-oferta) sigue con
 * `evaluator-wizard.tsx`.
 */
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, FileText, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useConfirmarConsumo } from '@/components/app/billing/consumo-estimado';
import { PdfDropzone } from '@/components/app/evaluator/pdf-dropzone';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { avisoDePlan, creditosCambiaron } from '@/lib/billing/aviso-de-plan';
import { enlaceWhatsApp, planDelCatalogo, type IdDePlan } from '@/lib/billing/catalogo';
import { MAX_OFERTAS_POR_ANALISIS, MB_POR_OFERTA, bytesPorOferta, mensajeDeTamano, ofertasPorAnalisis } from '@/lib/billing/limites';
import { ORGANO, type DatosDelExpediente, type OrganoEvaluador } from '@/lib/evaluacion/expediente';
import { MAX_NOMBRE } from '@/lib/evaluacion/limite-del-nombre';
import type { PostorPrecalificado } from '@/lib/evaluacion/precalificacion';
import { ALCANCE, rutaDe } from '@/lib/evaluacion/rutas-de-evaluacion';
import { cn } from '@/lib/utils';
import { borradorDe, Campo, datosDe, FormularioDelOrgano, FormularioDelProcedimiento, type Borrador } from './expediente/datos-del-expediente';

interface Archivo {
  name: string;
  path: string;
  size: number;
  partes?: string[];
}
type Paso = 1 | 2 | 3;
const PASOS: Array<[Paso, string]> = [
  [1, 'Bases'],
  [2, 'Datos'],
  [3, 'Ofertas'],
];
/** Lo que admite la API en `bases_partes`: las Bases más el pliego. */
const MAX_PARTES = 20;
const partesDe = (a: Archivo) => (a.partes?.length ? a.partes : [a.path]);

/** Quién evalúa en las rutas donde el Reglamento lo fija (arts. 95 y 101.2). */
const ORGANO_DE_RUTA: Record<string, OrganoEvaluador> = { subasta: 'oficial', comparacion: 'oficial', proyectos: 'jurado', precomercial: 'jurado', innovacion: 'jurado', 'no-competitivo': 'dec' };

function conOrganoDeLaRuta(b: Borrador): Borrador {
  const organo = b.ruta ? ORGANO_DE_RUTA[b.ruta] : undefined;
  if (!organo || b.organo) return b;
  const { miembros, cargos } = ORGANO[organo];
  return { ...b, organo, integrantes: Array.from({ length: miembros }, (_, i) => ({ cargo: cargos[i] ?? 'Integrante' })) };
}

/** Las ofertas definitivas de una precalificación: de dónde viene la lista. */
export interface DeLaPrecalificacion {
  evaluacion: string;
  titulo: string;
  expediente: DatosDelExpediente | null;
  postores: PostorPrecalificado[];
}

export function AsistenteDeOfertas({ ruta, precalificacion }: { ruta?: string; precalificacion?: DeLaPrecalificacion }) {
  const router = useRouter();
  const [paso, setPaso] = useState<Paso>(1);
  const [bases, setBases] = useState<Archivo | null>(null);
  const [pliego, setPliego] = useState<Archivo | null>(null);
  const [titulo, setTitulo] = useState(precalificacion ? `${precalificacion.titulo.slice(0, MAX_NOMBRE - 25)} — ofertas definitivas` : '');
  const [tituloPropio, setTituloPropio] = useState(!!precalificacion);
  // Con las Bases de la precalificación ya leídas no hace falta subirlas otra vez.
  const conBases = !!bases || !!precalificacion;
  const [leyendo, setLeyendo] = useState(false);
  const [borrador, setBorrador] = useState<Borrador>(() => conOrganoDeLaRuta(borradorDe(precalificacion ? { ...precalificacion.expediente, sesion: undefined, muestras: undefined } : rutaDe(ruta) ? { ruta } : null)));
  const [ofertas, setOfertas] = useState<Archivo[]>([]);
  const [enviando, setEnviando] = useState(false);
  const { confirmar, dialogo } = useConfirmarConsumo();
  const encabezado = useRef<HTMLHeadingElement>(null);

  // El plan dice cuántas ofertas y de qué tamaño (César, 18/10/2026). Si no
  // se puede leer, se deja subir y el servidor decide.
  const [plan, setPlan] = useState<IdDePlan | null>(null);
  useEffect(() => {
    let vivo = true;
    fetch('/api/cuenta/plan?breve=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { plan?: IdDePlan } | null) => {
        if (vivo && j?.plan) setPlan(j.plan);
      })
      .catch(() => null);
    return () => {
      vivo = false;
    };
  }, []);
  const maxOfertas = plan ? ofertasPorAnalisis(plan) : MAX_OFERTAS_POR_ANALISIS;
  const maxBytes = plan ? bytesPorOferta(plan) : null;

  // Una lectura que llega después de cambiar de archivo no pisa la nueva.
  const ultimaLectura = useRef('');
  // Lo que puso A-LexIA: si se cambia de archivo se reemplaza; lo que escribió el usuario, no.
  const puesto = useRef<Partial<Borrador>>({});
  async function alSubirBases(a: Archivo | null) {
    setBases(a);
    ultimaLectura.current = a?.path ?? '';
    if (!a) {
      setLeyendo(false);
      return;
    }
    setLeyendo(true);
    try {
      const r = await fetch('/api/evaluations/denominacion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: a.path, tipo: 'bases' }) });
      const j = (await r.json().catch(() => ({}))) as { denominacion?: string | null; nomenclatura?: string } & Pick<DatosDelExpediente, 'ruta' | 'objeto'>;
      if (!r.ok || ultimaLectura.current !== a.path) return;
      // La ruta, la nomenclatura y el objeto también salen de las Bases
      // (César, documento 23, 14/12/2026).
      if (j.denominacion && !tituloPropio) setTitulo(j.denominacion.slice(0, MAX_NOMBRE));
      const antes = puesto.current;
      puesto.current = { ruta: j.ruta, objeto: j.objeto, nomenclatura: j.nomenclatura };
      setBorrador((b) =>
        conOrganoDeLaRuta({
          ...b,
          ruta: b.ruta && b.ruta !== antes.ruta ? b.ruta : j.ruta,
          objeto: b.objeto && b.objeto !== antes.objeto ? b.objeto : j.objeto,
          nomenclatura: b.nomenclatura && b.nomenclatura !== antes.nomenclatura ? b.nomenclatura : j.nomenclatura,
        }),
      );
    } catch {
      /* sin lectura: lo escribe el usuario */
    } finally {
      if (ultimaLectura.current === a.path) setLeyendo(false);
    }
  }

  function irA(p: Paso) {
    setPaso(p);
    // Quien usa lector de pantalla o teclado sigue desde el título del paso.
    requestAnimationFrame(() => {
      encabezado.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    });
  }

  function ofertaDemasiadoGrande(archivo: File) {
    if (!plan) return;
    const actual = planDelCatalogo(plan).nombre;
    avisoDePlan({
      error: 'limite_del_plan',
      message: mensajeDeTamano(plan, archivo.name, archivo.size),
      whatsapp_url: enlaceWhatsApp(
        plan === 'profesional'
          ? `Hola, uso A-LexIA (plan ${actual}) y quisiera pasar al plan ${planDelCatalogo('especialista').nombre} para evaluar ofertas de más de ${MB_POR_OFERTA[plan]} MB.`
          : `Hola, uso A-LexIA (plan ${actual}) y necesito evaluar una oferta de más de ${MB_POR_OFERTA[plan]} MB.`,
      ),
    });
  }

  const demasiadasPartes = !!bases && !!pliego && partesDe(bases).length + partesDe(pliego).length > MAX_PARTES;

  async function evaluar() {
    if (!conBases || !ofertas.length || titulo.trim().length < 3) return;
    // 30 créditos por oferta: el total se ve antes de pulsar (regla de
    // César, 17/10/2026).
    if (!(await confirmar({ herramienta: 'evaluacion_ofertas', unidades: ofertas.length, que: 'Esta evaluación', porUnidad: 'por oferta' }))) return;
    setEnviando(true);
    try {
      // El pliego viaja como una parte más de las Bases; `pliegoDesde` dice
      // dónde empieza para que no se lea como si fueran las Bases.
      const datos: DatosDelExpediente = { ...datosDe(borrador), pliegoDesde: bases && pliego ? partesDe(bases).length : undefined };
      const r = await fetch('/api/evaluations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: titulo.trim(),
          ...(bases ? { bases_file_path: bases.path, bases_partes: pliego ? [...partesDe(bases), ...partesDe(pliego)] : bases.partes } : {}),
          ...(precalificacion ? { precalificacion_de: precalificacion.evaluacion } : {}),
          offer_files: ofertas.map((o) => ({ name: o.name, path: o.path, partes: o.partes, size: o.size })),
          mode: 'committee',
          ...(Object.keys(datos).length ? { expediente: datos } : {}),
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (avisoDePlan(j)) {
          setEnviando(false);
          return;
        }
        throw new Error(j.detail || j.message || (j.error === 'invalid_body' ? 'Revisa los datos del paso 2.' : j.error) || 'No se pudo crear la evaluación');
      }
      creditosCambiaron();
      // La pantalla de la evaluación la pone en marcha y la retoma si se recarga.
      router.replace(`/evaluador/${j.evaluation.id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setEnviando(false);
    }
  }

  const alcance = rutaDe(borrador.ruta)?.alcance;
  const puedeIrA = (p: Paso) => p < paso || (p === 2 && conBases && !demasiadasPartes) || (p === 3 && conBases && !demasiadasPartes && titulo.trim().length >= 3);

  return (
    <div className="space-y-6">
      {dialogo}
      <ol className="grid grid-cols-3 gap-2" aria-label="Pasos">
        {PASOS.map(([n, nombre]) => {
          const hecho = n < paso;
          return (
            <li key={n}>
              <button
                type="button"
                disabled={n === paso || !puedeIrA(n)}
                aria-current={n === paso ? 'step' : undefined}
                onClick={() => irA(n)}
                className={cn(
                  'flex w-full items-center gap-2.5 border-b-[3px] px-1 pb-3 text-left text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  n === paso ? 'border-evaluar-500' : hecho ? 'border-evaluar-400/60 text-muted-foreground hover:text-foreground' : 'border-border text-muted-foreground',
                )}
              >
                <span className={cn('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] tabular-nums', n === paso ? 'bg-evaluar-500 text-white' : hecho ? 'bg-evaluar-50 text-evaluar-700 dark:bg-evaluar-900/50 dark:text-evaluar-400' : 'bg-secondary')}>
                  {hecho ? <Check className="h-4 w-4" aria-label="Listo" /> : n}
                </span>
                {nombre}
              </button>
            </li>
          );
        })}
      </ol>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-8">
        {paso === 1 && (
          <>
            {precalificacion ? (
              <>
                <Titulo referencia={encabezado} titulo="Ofertas definitivas" bajada={`Se evalúan con las Bases que ya se leyeron en la precalificación «${precalificacion.titulo}».`} />
                <h3 className="text-[15px] font-semibold">Postores precalificados</h3>
                <ul className="mb-7 mt-2 list-disc space-y-1 pl-5 text-[14px] leading-relaxed">
                  {precalificacion.postores.map((p) => (
                    <li key={p.postor}>
                      {p.postor}
                      {p.integrantes?.length ? <span className="text-muted-foreground"> ({p.integrantes.join(', ')})</span> : null}
                    </li>
                  ))}
                </ul>
                <h3 className="text-[15px] font-semibold">¿Cambiaron las Bases o el requerimiento?</h3>
                <p className="mb-3 mt-1 max-w-[65ch] text-pretty text-[13.5px] leading-relaxed text-muted-foreground">
                  Súbelos solo si hay una versión definitiva, como el requerimiento que resulta del diálogo competitivo. Si no, continúa.
                </p>
                <PdfDropzone folder="evaluations/bases" value={bases} onChange={alSubirBases} label="Agregar las Bases definitivas" compact dividir />
              </>
            ) : (
              <>
                <Titulo referencia={encabezado} titulo="Sube las Bases Integradas" bajada="En PDF, escaneadas o no. De ellas salen los requisitos, los factores y sus puntajes." />
                <PdfDropzone folder="evaluations/bases" value={bases} onChange={alSubirBases} label="Arrastra las Bases o haz clic" dividir />
              </>
            )}
            <div className={cn('mt-7', precalificacion && !bases && 'hidden')}>
              <h3 className="text-[15px] font-semibold">Pliego de absolución de consultas y observaciones</h3>
              <p className="mb-3 mt-1 max-w-[65ch] text-pretty text-[13.5px] leading-relaxed text-muted-foreground">Opcional. Se lee junto con las Bases para aclararlas, pero lo exigible sigue siendo lo que dicen las Bases Integradas.</p>
              <PdfDropzone folder="evaluations/bases" value={pliego} onChange={setPliego} label="Agregar el pliego" compact dividir />
              {demasiadasPartes && (
                <p role="alert" className="mt-2 text-[13px] text-red-700 dark:text-red-400">
                  Las Bases y el pliego juntos pesan demasiado. Comprime el pliego o quítalo.
                </p>
              )}
            </div>
            <Pie>
              <span />
              <Button size="lg" onClick={() => irA(2)} disabled={!puedeIrA(2)}>
                Continuar <ArrowRight className="h-4 w-4" />
              </Button>
            </Pie>
          </>
        )}

        {paso === 2 && (
          <>
            <Titulo referencia={encabezado} titulo="Confirma los datos" bajada={leyendo ? 'A-LexIA está leyendo el nombre, la ruta, la nomenclatura y el objeto en las Bases. Tarda unos segundos.' : 'El nombre, la ruta, la nomenclatura y el objeto salen de las Bases: revísalos y corrige lo que haga falta. Lo demás es opcional.'} />
            <div className="space-y-8">
              <Campo etiqueta="Nombre del procedimiento" htmlFor="nombre-evaluacion">
                <div className="relative">
                  <Textarea
                    id="nombre-evaluacion"
                    autoComplete="off"
                    rows={2}
                    className="min-h-11 pr-10 text-[14.5px] leading-relaxed"
                    value={titulo}
                    maxLength={MAX_NOMBRE}
                    onChange={(e) => {
                      setTitulo(e.target.value.replace(/\s*\n\s*/g, ' '));
                      setTituloPropio(true);
                    }}
                    placeholder={leyendo ? 'Leyendo las Bases…' : 'Adquisición de equipos de laboratorio'}
                  />
                  {leyendo && <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-muted-foreground" aria-hidden />}
                </div>
              </Campo>
              <FormularioDelProcedimiento valor={borrador} alCambiar={(b) => setBorrador(conOrganoDeLaRuta(b))} />
              {alcance && alcance !== 'completa' && !precalificacion && <p className="max-w-[75ch] text-pretty rounded-xl bg-secondary/60 px-4 py-3 text-[13.5px] leading-relaxed">{ALCANCE[alcance]}</p>}
              <div className="border-t border-border pt-7">
                <FormularioDelOrgano valor={borrador} alCambiar={setBorrador} />
              </div>
            </div>
            <Pie>
              <Button variant="ghost" onClick={() => irA(1)}>
                <ArrowLeft className="h-4 w-4" /> Atrás
              </Button>
              <Button size="lg" onClick={() => irA(3)} disabled={!puedeIrA(3)}>
                Continuar <ArrowRight className="h-4 w-4" />
              </Button>
            </Pie>
          </>
        )}

        {paso === 3 && (
          <>
            <Titulo
              referencia={encabezado}
              titulo={precalificacion ? 'Sube las ofertas definitivas' : alcance === 'inicial' ? 'Sube las ofertas iniciales' : 'Sube las ofertas'}
              bajada={`Hasta ${maxOfertas} ${maxOfertas === 1 ? 'oferta' : 'ofertas'}${plan ? ` de ${MB_POR_OFERTA[plan]} MB cada una con tu plan ${planDelCatalogo(plan).nombre}` : ''}. El nombre del postor y los integrantes del consorcio se leen de cada oferta.`}
            />
            <div data-regla-un-tomo className="mb-5 max-w-[75ch] text-pretty text-[13.5px] leading-relaxed">
              <span className="font-semibold">Un PDF es una oferta, y se cobra como una.</span> Si viene en varios tomos, únelos en un solo archivo antes de subirla.
            </div>
            {ofertas.length > 0 && (
              <ul className="mb-4 divide-y divide-border rounded-xl border border-border">
                {ofertas.map((o, i) => (
                  <li key={o.path} className="flex items-center gap-3 px-4 py-3">
                    <FileText className="h-5 w-5 shrink-0 text-evaluar-600 dark:text-evaluar-400" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium">{o.name}</p>
                      <p className="text-[13px] text-muted-foreground">
                        Oferta {i + 1} · {(o.size / 1024 / 1024).toFixed(1)} MB
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" aria-label={`Quitar ${o.name}`} onClick={() => setOfertas((x) => x.filter((y) => y.path !== o.path))}>
                      Quitar
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {ofertas.length < maxOfertas ? (
              <PdfDropzone
                folder="evaluations/offers"
                onChange={(f) => f && setOfertas((x) => [...x, f])}
                label={ofertas.length ? 'Agregar otra oferta' : 'Arrastra la primera oferta o haz clic'}
                compact={ofertas.length > 0}
                dividir
                {...(maxBytes ? { maxSize: maxBytes, alExceder: ofertaDemasiadoGrande } : {})}
              />
            ) : (
              ofertas.length > maxOfertas && <p className="text-[13.5px] text-amber-800 dark:text-amber-300">Tu plan admite {maxOfertas} por evaluación: quita {ofertas.length - maxOfertas}.</p>
            )}
            <Pie>
              <Button variant="ghost" onClick={() => irA(2)}>
                <ArrowLeft className="h-4 w-4" /> Atrás
              </Button>
              <Button size="lg" onClick={evaluar} disabled={!ofertas.length || ofertas.length > maxOfertas} loading={enviando}>
                {!enviando && <Sparkles className="h-4 w-4" />}
                {ofertas.length > 1 ? `Evaluar ${ofertas.length} ofertas` : 'Evaluar'}
              </Button>
            </Pie>
          </>
        )}
      </section>
    </div>
  );
}

function Titulo({ titulo, bajada, referencia }: { titulo: string; bajada: string; referencia: React.Ref<HTMLHeadingElement> }) {
  return (
    <div className="mb-6">
      <h2 ref={referencia} tabIndex={-1} className="text-balance text-2xl font-semibold tracking-tight focus:outline-none">
        {titulo}
      </h2>
      <p className="mt-1.5 max-w-[70ch] text-pretty text-[14.5px] leading-relaxed text-muted-foreground">{bajada}</p>
    </div>
  );
}

function Pie({ children }: { children: React.ReactNode }) {
  return <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-5">{children}</div>;
}
