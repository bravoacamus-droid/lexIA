'use client';

/**
 * Evaluación económica: el método que aplican estas Bases, el monto de cada
 * oferta frente a la cuantía y un simulador (prototipo de César,
 * 12/12/2026). El simulador no toca el consolidado.
 */
import { useState } from 'react';
import { Calculator } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { basesDelExpediente, enSoles } from '@/lib/evaluacion/expediente';
import { distintaDeLaFija, limitesDeLaOferta } from '@/lib/evaluacion/limites-y-bonificaciones';
import type { PerfilProcedimiento } from '@/lib/evaluacion/procedimiento';
import { cn } from '@/lib/utils';
import { Campo, CampoDeMonto, montoEscrito } from './datos-del-expediente';
import { OfertaPorControles } from './oferta-economica';
import { Pastilla, puntos, Seccion } from './piezas';
import type { ResultadoEtapas } from './tipos';

const porcentaje = (monto: number, cuantia: number) => `${((monto / cuantia) * 100).toLocaleString('es-PE', { maximumFractionDigits: 2 })} %`;

export function EvaluacionEconomica({ resultado, editar }: { resultado: ResultadoEtapas; editar: () => void }) {
  const { finales, postores, bases } = resultado;
  if (!finales) return <Seccion titulo="Evaluación económica" bajada="Esta evaluación es anterior a octubre de 2026 y no trae la etapa económica: la completa quien evalúa." />;
  const perfil = finales.perfil;
  const cuantia = basesDelExpediente(bases, resultado.expediente).procedimiento.cuantiaMonto;
  const conMonto = postores.filter((p) => p.accedeEconomica && p.ofertaEconomica?.monto);
  const menor = conMonto.length ? Math.min(...conMonto.map((p) => p.ofertaEconomica!.monto)) : null;
  const limites = cuantia && perfil?.economica.rango ? limitesDeLaOferta(cuantia, perfil.economica.rango) : null;

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-xl font-semibold tracking-tight">Evaluación económica</h2>
        <p className="mt-1 text-pretty text-[14px] leading-relaxed text-muted-foreground">{finales.metodo}</p>
      </header>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <p className="text-[14px]">
            Cuantía de la contratación: <span className="font-semibold tabular-nums">{cuantia ? enSoles(cuantia) : 'sin registrar'}</span>
            {limites && (
              <span className="block text-[13px] text-muted-foreground">
                Oferta admitida: desde {enSoles(limites.minimo)}
                {limites.maximo ? ` hasta ${enSoles(limites.maximo)}` : ''}
              </span>
            )}
          </p>
          <Button variant="outline" size="sm" onClick={editar}>
            {cuantia ? 'Corregir la cuantía' : 'Escribir la cuantía'}
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-[14px]">
            <thead>
              <tr className="border-y border-border bg-secondary/40 text-left text-[13px] text-muted-foreground">
                <th scope="col" className="px-5 py-2.5 font-medium">Postor</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Oferta económica</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">De la cuantía</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Puntaje</th>
                <th scope="col" className="px-5 py-2.5 font-medium">Resultado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {postores.map((p) => {
                const m = p.ofertaEconomica?.monto;
                const ve = p.accedeEconomica || p.descalificadoEconomica;
                const motivo = p.rechazo?.rechazada ? p.rechazo.fundamento : p.descalificadoEconomica ?? finales.descalificados?.find((d) => d.postor === p.postor)?.motivo;
                return (
                  <tr key={p.postor} className="align-top">
                    <td className="max-w-[300px] px-5 py-3.5">
                      <span className="font-semibold">{p.postor}</span>
                      {ve && p.ofertaEconomica?.cita && <span className="mt-0.5 block text-pretty text-[12.5px] leading-relaxed text-muted-foreground">{p.ofertaEconomica.cita}</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">
                      {ve && m ? (
                        <>
                          {enSoles(m)}
                          {m === menor && conMonto.length > 1 && <span className="block text-[12.5px] text-muted-foreground">La menor</span>}
                          {p.montoNegociado && <span className="block text-[12.5px] font-medium text-emerald-700 dark:text-emerald-400">Negociado: {enSoles(p.montoNegociado.monto)}</span>}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">{ve && m && cuantia ? porcentaje(m, cuantia) : '—'}</td>
                    <td className="px-4 py-3.5 text-right font-bold tabular-nums">{puntos(p.puntajeEconomico)}</td>
                    <td className="max-w-[280px] px-5 py-3.5">
                      {p.rechazo?.rechazada ? (
                        <Pastilla tono="no_cumple">Rechazada</Pastilla>
                      ) : motivo ? (
                        <Pastilla tono="no_cumple">Descalificada</Pastilla>
                      ) : !ve ? (
                        <Pastilla tono="omitida">No accede</Pastilla>
                      ) : !m ? (
                        <Pastilla tono="revision_humana">Monto sin leer</Pastilla>
                      ) : (
                        <Pastilla tono="cumple">Evaluada</Pastilla>
                      )}
                      {motivo && <span className="mt-1.5 block text-pretty text-[12.5px] leading-relaxed text-muted-foreground">{motivo.replace(/^Descalificada: /, '').replace(/^./, (c) => c.toUpperCase())}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <PrecioDeCadaOferta postores={postores} />

      <Simulador perfil={perfil} cuantia={cuantia} menor={menor} />
    </div>
  );
}

/** Los hallazgos van en sus tarjetas: aquí queda la conclusión. El acta conserva el texto entero. */
const sinLosHallazgos = (f: { hallazgo: string; ofertaRevisada?: unknown }) => (f.ofertaRevisada ? f.hallazgo.split(' Además, hay que verificar: ')[0].replace(/^Además, hay que verificar: [\s\S]*$/, '') : f.hallazgo).trim() || 'Sin observaciones en el total.';

const MARCA_DEL_PRECIO = { cumple: 'Conforme', subsanable: 'Subsanable', no_cumple: 'No válida', revision_humana: 'Por decidir' } as const;

/**
 * El Anexo N° 6 de cada oferta, revisado aquí y no en la admisión cuando la
 * económica no es simultánea: servicios, consultorías y obras (César, doc
 * 26, 18/12/2026).
 */
function PrecioDeCadaOferta({ postores }: { postores: ResultadoEtapas['postores'] }) {
  const con = postores.filter((p) => p.precioDeLaOferta);
  if (con.length === 0) return null;
  return (
    <Seccion titulo="El Anexo N° 6 de cada oferta" bajada="En servicios, consultorías y obras el precio se revisa en la evaluación económica, no en la admisión: las cuentas, el monto en letras y los bienes o partidas que lista.">
      <ul className="divide-y divide-border">
        {con.map((p) => {
          const f = p.precioDeLaOferta!;
          return (
            <li key={p.postor} className="py-3.5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <span className="text-[14.5px] font-semibold">{p.postor}</span>
                <Pastilla tono={f.resultado}>{MARCA_DEL_PRECIO[f.resultado]}</Pastilla>
              </div>
              <p className="mb-3 mt-1.5 text-pretty text-[14px] leading-relaxed">{sinLosHallazgos(f)}</p>
              <OfertaPorControles ficha={f} />
            </li>
          );
        })}
      </ul>
    </Seccion>
  );
}

interface Metodo {
  id: string;
  nombre: string;
  articulo: string;
  rango?: { minimo: number; maximo?: number };
  fija?: boolean;
  tope?: boolean;
  nota?: string;
}
/** Los métodos de los arts. 98, 132 a 134, 165 y 166 del Reglamento. */
const METODOS: Metodo[] = [
  { id: 'obra-limitada', nombre: 'Obras, solo construcción: oferta limitada', articulo: 'Art. 165, literal a)', rango: { minimo: 0.95, maximo: 1.1 } },
  { id: 'obra-fija', nombre: 'Obras, solo construcción: oferta fija', articulo: 'Art. 165, literal b)', fija: true },
  {
    id: 'diseno',
    nombre: 'Diseño y construcción: componente de diseño',
    articulo: 'Arts. 166.1 y 166.2',
    rango: { minimo: 0.9 },
    nota: 'Usa la cuantía del componente de diseño. La ejecución de la obra es fija al 100 %: otro monto descalifica.',
  },
  { id: 'consultoria-obra', nombre: 'Consultoría de obra: oferta limitada', articulo: 'Art. 166.4', rango: { minimo: 0.9 } },
  { id: 'vial-limitada', nombre: 'Mantenimiento vial u operación: oferta limitada', articulo: 'Art. 133, literal a)', rango: { minimo: 0.95, maximo: 1.1 } },
  { id: 'vial-fija', nombre: 'Mantenimiento vial u operación: oferta fija', articulo: 'Art. 133, literal b)', fija: true },
  { id: 'expertos', nombre: 'Expertos y gerentes de proyectos: oferta fija', articulo: 'Art. 134', fija: true },
  {
    id: 'bienes-servicios',
    nombre: 'Bienes y servicios: sin rango',
    articulo: 'Art. 132',
    nota: 'No hay un monto que descalifique por sí solo. Si supera la cuantía, se consulta a presupuesto y se negocia; si está sustancialmente por debajo, se puede pedir su composición.',
  },
  { id: 'comparacion', nombre: 'Comparación de precios: menor monto', articulo: 'Art. 98', tope: true },
];
function metodoDelPerfil(p?: PerfilProcedimiento): string {
  if (!p) return 'bienes-servicios';
  const fija = p.economica.tipo === 'fija';
  if (p.clase === 'obra') return fija ? 'obra-fija' : p.economica.rango && !p.economica.rango.maximo ? 'diseno' : 'obra-limitada';
  if (p.clase === 'mantenimiento_vial') return fija ? 'vial-fija' : 'vial-limitada';
  if (p.clase === 'consultoria_obra' || p.clase === 'proyectos') return 'consultoria-obra';
  if (p.clase === 'expertos') return 'expertos';
  if (p.clase === 'comparacion_precios') return 'comparacion';
  return 'bienes-servicios';
}

function probar(m: Metodo, cuantia: number, monto: number): { bien: boolean; texto: string } {
  const supera = Math.round(monto * 100) > Math.round(cuantia * 100);
  if (m.fija) return distintaDeLaFija(monto, cuantia) ? { bien: false, texto: `Se descalifica: la oferta tiene que ser exactamente ${enSoles(cuantia)}.` } : { bien: true, texto: 'Corresponde al 100 % de la cuantía.' };
  if (m.rango) {
    const l = limitesDeLaOferta(cuantia, m.rango);
    if (monto < l.minimo) return { bien: false, texto: `Se descalifica: está por debajo del mínimo de ${enSoles(l.minimo)}.` };
    if (l.maximo && monto > l.maximo) return { bien: false, texto: `Se descalifica: pasa del máximo de ${enSoles(l.maximo)}.` };
  }
  if (supera) return m.tope ? { bien: false, texto: 'Se descalifica: supera la cuantía.' } : { bien: true, texto: 'Se evalúa. Si obtiene el mejor puntaje, hay que consultar a presupuesto antes de adjudicar.' };
  return { bien: true, texto: m.rango ? 'Está dentro del rango admitido.' : 'Se evalúa sin observaciones por el monto.' };
}

const texto = (n?: number | null) => (n ? n.toLocaleString('es-PE', { minimumFractionDigits: 2 }) : '');

function Simulador({ perfil, cuantia, menor }: { perfil?: PerfilProcedimiento; cuantia?: number; menor: number | null }) {
  const [id, setId] = useState(() => metodoDelPerfil(perfil));
  const [c, setC] = useState(() => texto(cuantia));
  const [o, setO] = useState('');
  const m = METODOS.find((x) => x.id === id)!;
  const base = montoEscrito(c);
  const monto = montoEscrito(o);
  const veredicto = base && monto ? probar(m, base, monto) : null;
  // El puntaje solo tiene sentido con el método de este expediente.
  const pmax = perfil?.economica.puntajeMaximo;
  const puntaje = veredicto?.bien && !m.fija && !m.tope && pmax && monto && menor && id === metodoDelPerfil(perfil) ? Math.round(((pmax * Math.min(menor, monto)) / monto) * 100) / 100 : null;

  return (
    <Seccion titulo="Simulador de la oferta económica" bajada="Prueba un monto con el método que corresponda. No cambia el resultado de la evaluación.">
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr_1fr]">
        <Campo etiqueta="Método" ayuda={`${m.articulo} del Reglamento`}>
          <Select value={id} onValueChange={setId}>
            <SelectTrigger aria-label="Método de evaluación económica" className="h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {METODOS.map((x) => (
                <SelectItem key={x.id} value={x.id}>
                  {x.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
        <Campo etiqueta="Cuantía" htmlFor="sim-cuantia">
          <CampoDeMonto id="sim-cuantia" valor={c} alCambiar={setC} />
        </Campo>
        <Campo etiqueta="Oferta que quieres probar" htmlFor="sim-oferta">
          <CampoDeMonto id="sim-oferta" valor={o} alCambiar={setO} />
        </Campo>
      </div>
      {m.nota && <p className="mt-4 text-pretty text-[13px] leading-relaxed text-muted-foreground">{m.nota}</p>}
      <div aria-live="polite">
        {veredicto && base && monto ? (
          <div
            className={cn(
              'mt-4 flex items-start gap-3 rounded-xl px-4 py-3.5',
              veredicto.bien ? 'bg-emerald-50 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100' : 'bg-red-50 text-red-950 dark:bg-red-950/30 dark:text-red-100',
            )}
          >
            <Calculator className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p className="text-[14px] leading-relaxed">
              <span className="font-semibold">{porcentaje(monto, base)} de la cuantía.</span> {veredicto.texto}
              {puntaje !== null && ` Frente a las ofertas de este expediente obtendría ${puntos(puntaje)} de ${pmax} puntos económicos.`}
            </p>
          </div>
        ) : (
          <p className="mt-4 text-[13px] text-muted-foreground">Escribe la cuantía y un monto para ver el resultado.</p>
        )}
      </div>
    </Seccion>
  );
}
