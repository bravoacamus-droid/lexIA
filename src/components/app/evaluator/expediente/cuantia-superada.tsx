'use client';

/**
 * La oferta del primer lugar que supera la cuantía (arts. 132 y 167), con
 * los pasos del prototipo de César y las cuatro respuestas que pidió en su
 * doc 23 (14/12/2026):
 *
 *   1. presupuesto dice si cubre toda la oferta;
 *   2. si no, se pide la reducción del precio y se registra la respuesta;
 *   3. si la reducción no alcanza, presupuesto dice si cubre el monto reducido;
 *   4. si tampoco, o si no aceptó, se revisan las prestaciones o condiciones;
 *   5. sin acuerdo, sigue el siguiente postor de la prelación.
 */
import { useState } from 'react';
import { CheckCircle2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { RespuestaALaReduccion, ResultadoPostor } from '@/lib/evaluacion/etapas';
import { basesDelExpediente, enSoles, SIGUIENTE_PASO } from '@/lib/evaluacion/expediente';
import { resultadoDelActa } from '@/lib/evaluacion/monto-pactado';
import { Adjunto, SiNo } from './adjunto';
import { Carta } from './carta';
import { Campo, CampoDeMonto, montoEscrito } from './datos-del-expediente';
import { Opciones, Seccion, useExpediente } from './piezas';
import type { ResultadoEtapas } from './tipos';

/** Las alternativas, con las palabras exactas de César. */
const RESPUESTAS: Array<[RespuestaALaReduccion, string]> = [
  ['a_cuantia', 'Redujo a un monto igual o menor a la cuantía'],
  ['sobre_cuantia', 'Redujo, pero sigue superando la cuantía'],
  ['no_acepta', 'No aceptó reducir su precio'],
  ['no_contesta', 'No contestó la solicitud'],
];

const CIERRE = {
  no_acepta: 'No aceptó la reducción ni hubo acuerdo sobre las prestaciones.',
  no_contesta: 'No contestó la solicitud ni hubo acuerdo sobre las prestaciones.',
  sin_recursos: 'No había recursos para el monto reducido.',
} as const;

export function CuantiaSuperada({ resultado }: { resultado: ResultadoEtapas }) {
  const { registrar, enviando } = useExpediente();
  const { postores, finales } = resultado;
  const neg = finales?.negociacion;
  const p = postores.find((x) => x.postor === neg?.postor);
  const cuantia = basesDelExpediente(resultado.bases, resultado.expediente).procedimiento.cuantiaMonto;
  const cerrados = postores.filter((x) => x.negociacionCerrada);
  const estado = neg ? (neg.estado ?? 'por_cubrir') : null;
  const registrado = postores.some((x) => x.presupuesto || x.montoNegociado || x.negociacionCerrada || x.reduccion);
  const monto = p?.montoNegociado?.monto ?? p?.ofertaEconomica?.monto;
  const clase = finales?.perfil?.clase;
  const art = clase === 'obra' || clase === 'consultoria_obra' ? '167' : '132';

  return (
    <Seccion
      titulo={p ? `Oferta superior a la cuantía: ${p.postor}` : 'Ofertas que superaron la cuantía'}
      bajada={neg?.fundamento}
      accion={
        registrado && (
          <Button variant="ghost" size="sm" disabled={enviando} onClick={() => registrar({ accion: 'rehacer_cuantia' }, 'Se borró lo registrado sobre la cuantía')}>
            <Undo2 className="h-4 w-4" /> Empezar de nuevo
          </Button>
        )
      }
    >
      {cerrados.length > 0 && (
        <ul className="mb-4 space-y-1 text-[13.5px] leading-relaxed text-muted-foreground">
          {cerrados.map((x) => (
            <li key={x.postor}>
              <span className="font-medium text-foreground">{x.postor.replace(/\.$/, '')}.</span> {x.negociacionCerrada!.motivo !== 'sin_recursos' && !x.prestaciones ? CIERRE[x.negociacionCerrada!.motivo].replace(/ ni hubo.*/, '.') : CIERRE[x.negociacionCerrada!.motivo]}
            </li>
          ))}
        </ul>
      )}
      {p && estado && (
        <div className="space-y-5">
          <p className="text-[15px]">
            {p.prestaciones?.monto ? 'Monto pactado' : p.montoNegociado ? 'Monto reducido' : 'Oferta'}: <span className="font-bold tabular-nums">{monto ? enSoles(monto) : '—'}</span>
            {cuantia && (
              <span className="text-muted-foreground">
                {' '}
                frente a una cuantía de <span className="tabular-nums">{enSoles(cuantia)}</span>
              </span>
            )}
          </p>
          {estado === 'cubierta' || estado === 'acordada' ? (
            <p className="flex items-center gap-2 text-[14px] font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" aria-hidden /> {SIGUIENTE_PASO[estado]}
            </p>
          ) : estado === 'por_cubrir' || estado === 'insuficiente' ? (
            <Presupuesto key={`${p.postor}-${monto}`} postor={p} />
          ) : estado === 'por_negociar' ? (
            <Reduccion key={p.postor} postor={p} cuantia={cuantia} />
          ) : estado === 'por_revisar' ? (
            <Prestaciones key={p.postor} postor={p} cuantia={cuantia} art={art} />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-secondary/60 px-4 py-3">
              <p className="max-w-[60ch] text-[13.5px] leading-relaxed">Presupuesto no cubre el monto pactado: se continúa con el siguiente postor de la prelación.</p>
              <Button loading={enviando} onClick={() => registrar({ accion: 'siguiente', postor: p.postor }, 'Se continúa con el siguiente postor')}>
                Pasar al siguiente postor
              </Button>
            </div>
          )}
        </div>
      )}
    </Seccion>
  );
}

function Presupuesto({ postor: p }: { postor: ResultadoPostor }) {
  const { registrar, enviando } = useExpediente();
  const [confirmado, setConfirmado] = useState<boolean | null>(null);
  const [documento, setDocumento] = useState('');
  const pregunta = p.prestaciones?.monto
    ? '¿Se confirmó la disponibilidad presupuestal para el monto pactado?'
    : p.montoNegociado
      ? '¿Presupuesto confirmó disponibilidad para cubrir todo el monto reducido?'
      : '¿Presupuesto confirmó disponibilidad para cubrir toda la oferta original?';
  return (
    <div className="space-y-4">
      <SiNo pregunta={pregunta} valor={confirmado} alElegir={setConfirmado} />
      {confirmado !== null && (
        <>
          <Adjunto
            id="presupuesto-doc"
            etiqueta={confirmado ? 'Documento de ampliación presupuestal' : p.montoNegociado ? 'Respuesta a la nueva gestión presupuestal' : 'Respuesta presupuestal inicial'}
            valor={documento}
            alCambiar={setDocumento}
            placeholder="Memorando N.° 120-2026-OPP"
          />
          <Button disabled={!documento.trim()} loading={enviando} onClick={() => registrar({ accion: 'presupuesto', postor: p.postor, confirmado, documento: documento.trim() }, confirmado ? 'Registrado: hay recursos' : 'Registrado: no hay recursos')}>
            Registrar respuesta de presupuesto
          </Button>
        </>
      )}
    </div>
  );
}

/** «Superior a la cuantía», a la vista mientras se escribe el monto. */
function Comparacion({ monto, cuantia }: { monto?: number; cuantia?: number }) {
  if (!monto || !cuantia) return null;
  return (
    <p role="status" className="text-[13.5px]">
      <span className="font-semibold">Comparación automática:</span> {monto > cuantia ? `superior a la cuantía en ${enSoles(monto - cuantia)}` : 'igual o inferior a la cuantía'}.
    </p>
  );
}

function Reduccion({ postor: p, cuantia }: { postor: ResultadoPostor; cuantia?: number }) {
  const { registrar, enviando } = useExpediente();
  const [notificacion, setNotificacion] = useState('');
  const [respuesta, setRespuesta] = useState<RespuestaALaReduccion | null>(null);
  const [monto, setMonto] = useState('');
  const [documento, setDocumento] = useState('');
  const redujo = respuesta === 'a_cuantia' || respuesta === 'sobre_cuantia';
  const n = montoEscrito(monto);
  const noCoincide = redujo && !!n && !!cuantia && n > cuantia !== (respuesta === 'sobre_cuantia');
  const listo = !!respuesta && !!documento.trim() && (!redujo || (!!n && !noCoincide));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!listo || !respuesta) return;
        void registrar(
          { accion: 'negociacion', postor: p.postor, respuesta, ...(redujo ? { monto: n } : {}), documento: documento.trim(), notificacion: notificacion.trim() || undefined },
          redujo ? 'Monto reducido registrado' : 'Respuesta registrada: sigue la revisión de prestaciones',
        );
      }}
    >
      <Carta ruta={`solicitud?tipo=reduccion&postor=${encodeURIComponent(p.postor)}`} variante="default">
        Solicitud de reducción
      </Carta>
      <Adjunto id="reduccion-notificacion" etiqueta="Notificación de la solicitud (opcional)" valor={notificacion} alCambiar={setNotificacion} placeholder="Cargo de notificación" />
      <Campo etiqueta="¿Cuál fue la respuesta a la reducción?">
        <Opciones etiqueta="Respuesta a la reducción" valor={respuesta} opciones={RESPUESTAS} alElegir={setRespuesta} />
      </Campo>
      {redujo && (
        <>
          <Campo etiqueta="Nuevo monto de la oferta" htmlFor="reduccion-monto" className="max-w-xs">
            <CampoDeMonto id="reduccion-monto" valor={monto} alCambiar={setMonto} />
          </Campo>
          <Comparacion monto={n} cuantia={cuantia} />
          {noCoincide && <p className="text-[13.5px] text-red-700 dark:text-red-400">El monto no coincide con la respuesta elegida.</p>}
        </>
      )}
      {respuesta && (
        <>
          <Adjunto
            id="reduccion-documento"
            etiqueta={redujo ? 'Documento de reducción' : respuesta === 'no_acepta' ? 'Respuesta de negativa' : 'Constancia de falta de respuesta'}
            valor={documento}
            alCambiar={setDocumento}
            placeholder={redujo || respuesta === 'no_acepta' ? 'Carta N.° 025-2026' : 'Constancia N.° 012-2026'}
          />
          <Button type="submit" disabled={!listo} loading={enviando}>
            Registrar respuesta
          </Button>
        </>
      )}
    </form>
  );
}

function Prestaciones({ postor: p, cuantia, art }: { postor: ResultadoPostor; cuantia?: number; art: string }) {
  const { registrar, enviando } = useExpediente();
  const [noObjecion, setNoObjecion] = useState<boolean | null>(null);
  const [puntaje, setPuntaje] = useState<boolean | null>(null);
  const [sustento, setSustento] = useState('');
  const [acta, setActa] = useState('');
  const [acuerdo, setAcuerdo] = useState<'monto' | 'sin_acuerdo' | null>(null);
  const [monto, setMonto] = useState('');
  const [publicacion, setPublicacion] = useState('');
  const [aviso, setAviso] = useState('');
  const n = montoEscrito(monto);
  const conAcuerdo = acuerdo === 'monto';
  const impide = conAcuerdo && (noObjecion === false || puntaje === false);
  const listo = noObjecion !== null && puntaje !== null && !!acta.trim() && !!acuerdo && (!conAcuerdo || (!!n && !impide));

  // El acta no se sube: se lee aquí, en el navegador, solo para el monto.
  async function leer(f: File) {
    setAviso('Leyendo el acta…');
    try {
      const { extractText, getDocumentProxy } = await import('unpdf');
      const { text } = await extractText(await getDocumentProxy(new Uint8Array(await f.arrayBuffer())), { mergePages: true });
      const r = resultadoDelActa(text);
      if ('monto' in r) {
        setAcuerdo('monto');
        setMonto(r.monto.toLocaleString('es-PE', { minimumFractionDigits: 2 }));
        setAviso(`Monto pactado detectado: ${enSoles(r.monto)}. Compruébalo.`);
      } else if ('sinAcuerdo' in r) {
        setAcuerdo('sin_acuerdo');
        setAviso('Resultado detectado: sin acuerdo. Compruébalo.');
      } else setAviso(r.error);
    } catch {
      setAviso('No se pudo leer el acta. Escribe el resultado.');
    }
  }

  return (
    <form
      className="space-y-4 rounded-xl border border-border px-4 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!listo) return;
        void registrar(
          { accion: 'prestaciones', postor: p.postor, noObjecion: noObjecion!, puntajeIntacto: puntaje!, sustento: sustento.trim() || undefined, acta: acta.trim(), monto: conAcuerdo ? n! : null, publicacion: publicacion.trim() || undefined },
          conAcuerdo ? 'Monto pactado registrado' : 'Sin acuerdo: se continúa con el siguiente postor',
        );
      }}
    >
      <div>
        <h3 className="text-[15px] font-semibold">Revisión de prestaciones o condiciones</h3>
        <p className="mt-0.5 text-[13px] text-muted-foreground">Artículo {art}.1, literal b), del Reglamento. Verifica la finalidad pública, la participación del área usuaria y las condiciones que no pueden negociarse.</p>
      </div>
      <SiNo pregunta="¿El área usuaria emitió su no objeción a la reducción de prestaciones o condiciones del requerimiento?" valor={noObjecion} alElegir={setNoObjecion} />
      <SiNo pregunta="Al acordar la reducción de prestaciones o condiciones del requerimiento, ¿se verificó que no se alteraron ni redujeron los aspectos que otorgaron puntaje técnico al postor?" valor={puntaje} alElegir={setPuntaje} />
      <Adjunto id="prestaciones-sustento" etiqueta="Sustento del área usuaria" valor={sustento} alCambiar={setSustento} placeholder="Informe N.° 088-2026-GI" />
      <Adjunto id="prestaciones-acta" etiqueta="Acta de negociación" ayuda="Si eliges el PDF, A-LexIA busca en su texto el monto pactado." valor={acta} alCambiar={setActa} alElegir={leer} placeholder="Acta de negociación N.° 01-2026" />
      {aviso && (
        <p role="status" className="text-[13.5px] font-medium">
          {aviso}
        </p>
      )}
      <Campo etiqueta="Resultado de la negociación">
        <Opciones
          etiqueta="Resultado de la negociación"
          valor={acuerdo}
          opciones={[
            ['monto', 'Se pactó un monto'],
            ['sin_acuerdo', 'Sin acuerdo'],
          ]}
          alElegir={setAcuerdo}
        />
      </Campo>
      {conAcuerdo && (
        <>
          <Campo etiqueta="Monto pactado" htmlFor="prestaciones-monto" className="max-w-xs">
            <CampoDeMonto id="prestaciones-monto" valor={monto} alCambiar={setMonto} />
          </Campo>
          <Comparacion monto={n} cuantia={cuantia} />
          {impide && <p className="text-[13.5px] text-red-700 dark:text-red-400">El acuerdo requiere la no objeción del área usuaria y que no se toque lo que dio puntaje técnico.</p>}
        </>
      )}
      <Adjunto id="prestaciones-publicacion" etiqueta="Constancia de publicación del acta en la Pladicop (opcional)" valor={publicacion} alCambiar={setPublicacion} placeholder="Constancia de publicación" />
      <Button type="submit" disabled={!listo} loading={enviando}>
        Registrar revisión
      </Button>
    </form>
  );
}
