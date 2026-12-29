/** Datos inventados para `/dev/ofertas?caso=oferta-economica` (los números de los gastos generales son los del ejemplo de César, doc 32). */
import type { FichaRequisito, ResultadoPostor } from './etapas';
import { conHallazgos, juzgarIncongruencia, juzgarPrecio, type AnexoDePrecio } from './precio';

const base = (hallazgo: string): FichaRequisito => ({ id: 'precio', requisito: 'Precio de la oferta (Anexo N° 6)', reglaBases: '', documentoPresentado: 'Anexo N° 6', evidencia: [], hallazgo, jurisprudencia: [], resultado: 'cumple', confianza: 'alta' });

const obra: AnexoDePrecio = {
  pagina: 214,
  items: [],
  totalEnNumeros: 2_976_745.56,
  totalEnLetras: 'DOS MILLONES NOVECIENTOS SETENTA Y SEIS MIL SETECIENTOS CUARENTA Y CINCO CON 56/100 SOLES',
  presupuesto: [{ nombre: 'Presupuesto', costoDirecto: 1_944_512.52, gastosGenerales: 450_589.3, gastosGeneralesPct: 23.1724, utilidad: 127_563.91, utilidadPct: 6.5602, igv: 454_079.83 }],
};
const servicio: AnexoDePrecio = {
  pagina: 88,
  items: [
    { descripcion: 'Material de cantera', unidad: 'm3', cantidad: 7_000, precioUnitario: 46, subtotal: 332_000 },
    { descripcion: 'Transporte', unidad: 'km', cantidad: 120, precioUnitario: null, subtotal: null },
  ],
  totalEnNumeros: 332_000,
  totalEnLetras: 'TRESCIENTOS TREINTA Y DOS MIL CON 00/100 SOLES',
};

export function ofertasEconomicasDeEjemplo(): [FichaRequisito, FichaRequisito] {
  const j = juzgarPrecio(servicio);
  return [
    conHallazgos(base('Las cuentas del Anexo N° 6 dan el total ofertado.'), [obra], { texto: '=== Página 214 ===\nANEXO N° 6', textoBases: 'Bases' }),
    conHallazgos(j.estado === 'incongruente' ? juzgarIncongruencia(base(''), servicio, j, null) : base(j.detalle), [servicio], {
      texto: '=== Página 88 ===\nANEXO N° 6',
      textoBases: 'Prestaciones accesorias: Mantenimiento preventivo semestral durante tres años.',
      unidades: [{ bien: 'Material de cantera', pedida: 'm2', ofertada: 'm3' }],
    }),
  ];
}

/** El cuadro de lo mínimo y lo adicional, con los cuatro profesionales del ejemplo de César (doc 32). */
export function conLoAdicional(p: ResultadoPostor): void {
  const f = (x: Partial<FichaRequisito> & Pick<FichaRequisito, 'id' | 'requisito'>): FichaRequisito => ({ reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: '', jurisprudencia: [], resultado: 'cumple', confianza: 'alta', ...x });
  const persona = (cargo: string, n: string, exigidos: number, acreditados: number) => ({ cargo, profesional: `Persona Ejemplo ${n}`, exigidos, acreditados });
  p.etapas.find((e) => e.etapa === 'calificacion')?.fichas.push(
    f({ id: 'x-postor', requisito: 'Experiencia del postor en la especialidad', montosDeLaExperiencia: { exigido: 500_000, declarado: 650_000, computable: 650_000 } }),
    f({ id: 'x-personal', requisito: 'Experiencia del personal clave', personalVerificado: [persona('Residente', 'Uno', 60, 96), persona('Especialista en calidad', 'Dos', 36, 48), persona('Especialista en seguridad', 'Tres', 36, 72), persona('Asistente', 'Cuatro', 24, 36)] }),
  );
  p.etapas.find((e) => e.etapa === 'evaluacion')?.fichas.push(
    f({ id: 'x-f1', requisito: 'Experiencia adicional del postor en la especialidad', reglaBases: 'M >= S/ 1,500,000.00: 30 puntos; S/ 1,000,000.00 <= M < S/ 1,500,000.00: 20 puntos; S/ 800,000.00 <= M < S/ 1,000,000.00: 10 puntos', resultado: 'no_cumple', puntaje: 0, puntajeMaximo: 30, hallazgo: 'El monto no llega al primer tramo.' }),
    f({ id: 'x-f2', requisito: 'Experiencia adicional del personal clave', condicionAdicional: { mesesAdicionales: 24, umbral: 50 }, puntaje: 40, puntajeMaximo: 40, hallazgo: 'Dos de los cuatro profesionales superan lo exigido en dos años.' }),
  );
}
