/**
 * El expediente de ejemplo, con lo que se va registrando en él.
 *
 * El prototipo de César se recorre entero: cada respuesta abre el paso
 * siguiente. Nuestro ejemplo solo avisaba que nada se guardaba, y las
 * opciones que siguen a una respuesta no se llegaban a ver (doc 23,
 * 14/12/2026). Se parte siempre del ejemplo y se aplican los pasos con el
 * mismo código que en una evaluación real; no hay base ni IA de por medio.
 */
import { z } from 'zod';
import { aplicarActuacion, EsquemaActuacion, type ResultadoDelExpediente } from './actuaciones';
import { expedienteDeEjemplo } from './ejemplo-de-ofertas';
import type { FichaRequisito } from './etapas';
import { noSubsano } from './expediente';
import { tieneQueSubsanar } from './observados';
import { aplicarRevision, sinSubsanar } from './ronda';

export const EsquemaPaso = z.union([EsquemaActuacion, z.object({ accion: z.literal('reevaluar') })]);
export type PasoDelEjemplo = z.infer<typeof EsquemaPaso>;

function reevaluar(r: ResultadoDelExpediente): ResultadoDelExpediente {
  const postores = r.postores.map((p) => {
    if (!tieneQueSubsanar(p) || !p.subsanacion?.respuesta) return p;
    if (noSubsano(p)) return aplicarRevision(p, { fichas: sinSubsanar(p), cambios: [] });
    const fichas = Object.fromEntries(
      p.etapas.flatMap((e) => e.fichas.filter((f) => f.resultado === 'subsanable').map((f): [string, FichaRequisito] => [f.id, { ...f, resultado: 'cumple', subsanable: false, hallazgo: `En el ejemplo, lo presentado se da por subsanado. (Observación original: ${f.hallazgo})` }])),
    );
    return aplicarRevision(p, { fichas, cambios: [] });
  });
  // Con los mismos datos, solo rehace los puntajes, la prelación y el acta.
  return aplicarActuacion({ ...r, postores }, { accion: 'datos', datos: r.expediente ?? {} });
}

export function ejemploCon(pasos: PasoDelEjemplo[]): ResultadoDelExpediente {
  return pasos.reduce<ResultadoDelExpediente>((r, a) => (a.accion === 'reevaluar' ? reevaluar(r) : aplicarActuacion(r, a)), expedienteDeEjemplo() as ResultadoDelExpediente);
}
