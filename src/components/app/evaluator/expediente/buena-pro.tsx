'use client';

/**
 * Buena pro: la propuesta, lo que falta y los datos que lleva el acta
 * (prototipo de César, 12/12/2026). El acta se puede descargar siempre: la
 * primera se firma antes de la subsanación (César, doc 13). Mientras falten
 * decisiones se avisa que es preliminar.
 */
import { useState } from 'react';
import { Download, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { enSoles, type DatosDelExpediente, type Pendiente } from '@/lib/evaluacion/expediente';
import { borradorDe, datosDe, FormularioDeLaSesion, FormularioDelOrgano } from './datos-del-expediente';
import { ListaDePendientes } from './resumen';
import { Integrantes, puntos, Seccion, useExpediente } from './piezas';
import type { ResultadoEtapas } from './tipos';

export function BotonDelActa({ preliminar, className, size }: { preliminar: boolean; className?: string; size?: 'sm' | 'default' | 'lg' }) {
  const { id, ejemplo } = useExpediente();
  // En la barra de arriba, en el teléfono, solo cabe «Acta».
  const texto =
    size === 'sm' ? (
      <span>
        Acta<span className="hidden sm:inline">{preliminar ? ' preliminar en Word' : ' en Word'}</span>
      </span>
    ) : preliminar ? (
      'Acta preliminar en Word'
    ) : (
      'Acta en Word'
    );
  if (ejemplo)
    return (
      <Button disabled size={size} className={className}>
        <Download className="h-4 w-4" /> {texto}
      </Button>
    );
  return (
    <Button asChild size={size} className={className}>
      <a href={`/api/evaluations/${id}/acta`} download>
        <Download className="h-4 w-4" /> {texto}
      </a>
    </Button>
  );
}

/**
 * Los otros dos documentos de la evaluación (César, doc 27, 21/12/2026):
 * el sustento detallado, que integra el acta, y el reporte interno, que no
 * se publica.
 */
export function OtrosDocumentos() {
  const { id, ejemplo } = useExpediente();
  const enlaces = [
    { documento: 'anexos', texto: 'Anexos de evaluación detallada' },
    { documento: 'reporte', texto: 'Reporte de control (interno)' },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {enlaces.map((x) =>
        ejemplo ? (
          <Button key={x.documento} variant="outline" disabled>
            <Download className="h-4 w-4" /> {x.texto}
          </Button>
        ) : (
          <Button key={x.documento} variant="outline" asChild>
            <a href={`/api/evaluations/${id}/acta?documento=${x.documento}`} download>
              <Download className="h-4 w-4" /> {x.texto}
            </a>
          </Button>
        ),
      )}
    </div>
  );
}

export function BuenaPro({ resultado, pendientes }: { resultado: ResultadoEtapas; pendientes: Pendiente[] }) {
  const { postores, finales } = resultado;
  const deciden = pendientes.filter((p) => p.clase === 'decide');
  const ganador = postores.find((p) => p.postor === finales?.buenaPro.postor);
  const monto = ganador?.montoNegociado?.monto ?? ganador?.ofertaEconomica?.monto;

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-2xl border border-evaluar-100 bg-evaluar-50 dark:border-evaluar-900/60 dark:bg-evaluar-900/25">
        <div className="flex flex-col gap-6 px-6 py-7 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-evaluar-700 dark:text-evaluar-300">
              {ganador && <Trophy className="h-4 w-4 text-amber-500" aria-hidden />}
              {finales?.desierto ? 'Procedimiento desierto' : finales?.perfil?.nulidad ? 'Corresponde declarar la nulidad' : ganador ? (deciden.length ? 'Propuesta provisional de buena pro' : 'Propuesta de buena pro') : 'Todavía sin propuesta de buena pro'}
            </p>
            {ganador && <h2 className="mt-1.5 text-balance text-2xl font-semibold tracking-tight">{ganador.postor}</h2>}
            {ganador && <Integrantes postor={ganador} className="mt-1 text-muted-foreground" />}
            <p className="mt-2 text-pretty text-[14px] leading-relaxed text-foreground/80">{finales?.desierto ?? finales?.buenaPro.fundamento ?? 'La evaluación económica la completa quien evalúa.'}</p>
            {finales?.consentimiento && <p className="mt-2 text-pretty text-[13px] leading-relaxed text-muted-foreground">{finales.consentimiento}</p>}
          </div>
          {ganador && (
            <dl className="flex shrink-0 gap-8 sm:text-right">
              {typeof ganador.puntajeTotal === 'number' && (
                <div>
                  <dt className="text-[13px] text-muted-foreground">Puntaje total</dt>
                  <dd className="text-2xl font-bold tabular-nums">{puntos(ganador.puntajeTotal)}</dd>
                </div>
              )}
              {monto && (
                <div>
                  <dt className="text-[13px] text-muted-foreground">{ganador.montoNegociado ? 'Monto negociado' : 'Monto ofertado'}</dt>
                  <dd className="whitespace-nowrap text-2xl font-bold tabular-nums">{enSoles(monto)}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </section>

      {pendientes.length > 0 && (
        <Seccion
          titulo={deciden.length ? 'Falta para cerrar' : 'Conviene hacerlo antes de firmar'}
          bajada={deciden.length ? 'El resultado puede cambiar mientras no se atiendan estos puntos.' : undefined}
        >
          <ListaDePendientes pendientes={[...deciden, ...pendientes.filter((p) => p.clase === 'verifica' && p.pestana !== 'buena-pro')]} />
        </Seccion>
      )}

      <DatosDelActa key={JSON.stringify(resultado.expediente ?? null)} datos={resultado.expediente} preliminar={deciden.length > 0} />

      <p className="text-pretty text-[13px] leading-relaxed text-muted-foreground">
        La evaluación económica, la prelación y la propuesta se calculan con las reglas de las Bases y del Reglamento. Quien evalúa las revisa, decide y firma. Descargar el acta o las cartas no consume créditos.
      </p>
    </div>
  );
}

export function DatosDelActa({ datos, preliminar }: { datos?: DatosDelExpediente | null; preliminar: boolean }) {
  const { registrar, enviando } = useExpediente();
  const [borrador, setBorrador] = useState(() => borradorDe(datos));
  const inicial = JSON.stringify(datosDe(borradorDe(datos)));
  const cambio = JSON.stringify(datosDe(borrador)) !== inicial;
  return (
    <Seccion titulo="Datos del acta" bajada="Lo que dejes vacío sale en rojo en el Word para completarlo a mano.">
      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <FormularioDelOrgano valor={borrador} alCambiar={setBorrador} />
        <FormularioDeLaSesion valor={borrador} alCambiar={setBorrador} />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-5">
        {cambio ? (
          <Button loading={enviando} onClick={() => registrar({ accion: 'datos', datos: datosDe(borrador) }, 'Datos del acta guardados')}>
            Guardar datos del acta
          </Button>
        ) : (
          <BotonDelActa preliminar={preliminar} />
        )}
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          {cambio ? 'Guárdalos antes de descargar el acta.' : preliminar ? 'Es preliminar: recoge los resultados de hoy y lo que falta por atender.' : 'Todo lo decisivo está atendido.'}
        </p>
      </div>
      {!cambio && (
        <div className="mt-4 space-y-2">
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Los anexos traen el sustento de cada requisito, contrato y certificado, con sus folios. El reporte de control es de trabajo interno: alertas del análisis, lo que falta decidir y las decisiones registradas. No se publica.
          </p>
          <OtrosDocumentos />
        </div>
      )}
    </Seccion>
  );
}
