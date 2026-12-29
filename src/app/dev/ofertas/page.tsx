import { conLoAdicional, ofertasEconomicasDeEjemplo } from '@/lib/evaluacion/ejemplo-de-oferta-economica';
import { requisitosDeEjemplo } from '@/lib/evaluacion/ejemplo-de-requisitos';
import { notFound } from 'next/navigation';
import { Expediente } from '@/components/app/evaluator/expediente';
import { AsistenteDeOfertas } from '@/components/app/evaluator/asistente-de-ofertas';
import { ListaDeOfertas } from '@/components/app/evaluator/lista-de-ofertas';
import { MapaDeRutas } from '@/components/app/evaluator/mapa-de-rutas';
import { Pagina } from '@/components/app/seccion/piezas';
import type { ResultadoEtapas } from '@/components/app/evaluator/expediente/tipos';
import { aplicarActuacion, type Actuacion, type ResultadoDelExpediente } from '@/lib/evaluacion/actuaciones';
import { expedienteDeEjemplo } from '@/lib/evaluacion/ejemplo-de-ofertas';
import { esperaLasDefinitivas, finalesDePrecalificacion } from '@/lib/evaluacion/precalificacion';

/**
 * Vista previa del expediente de ofertas. Solo en desarrollo: en producción
 * no existe. `?caso=` enseña estados que el ejemplo público no tiene.
 */
export const metadata = { title: 'Vista previa · Expediente de ofertas', robots: { index: false, follow: false } };

export default function Page({ searchParams }: { searchParams: { t?: string; caso?: string; ver?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound();
  if (searchParams.ver === 'lista') {
    const base = { created_at: '2026-12-10T15:00:00Z', completed_at: '2026-12-10T15:20:00Z', procedimiento: 'Municipalidad de ejemplo · LP-ABR-1-2026', eliminada_en: null };
    return (
      <Pagina className="max-w-[1100px]">
        <ListaDeOfertas
          filas={[
            { ...base, id: 'a', title: 'Adquisición de cinco equipos de ensayo para el laboratorio de suelos', status: 'done', ofertas: 3, resultado: 'Propuesta: Consorcio Andino Sur (ficticio)' },
            { ...base, id: 'b', title: 'Servicio de mantenimiento de vehículos', status: 'processing', ofertas: 2, resultado: null, procedimiento: null },
            { ...base, id: 'c', title: 'Servicio de limpieza', status: 'failed', ofertas: 1, resultado: null, procedimiento: null },
          ]}
          papelera={[{ ...base, id: 'd', title: 'Prueba anterior', status: 'done', ofertas: 1, resultado: null, eliminada_en: '2026-12-11T15:00:00Z' }]}
        />
      </Pagina>
    );
  }
  if (searchParams.ver === 'rutas') return <Pagina className="max-w-[1180px]"><MapaDeRutas /></Pagina>;
  if (searchParams.ver === 'nuevo') return <Pagina className="max-w-[860px]"><AsistenteDeOfertas ruta="subasta" /></Pagina>;
  let r = expedienteDeEjemplo() as ResultadoDelExpediente;
  if (searchParams.ver === 'definitivas') {
    const postores = r.postores.map((p) => ({ postor: p.postor, integrantes: p.consorcio?.map((c) => c.nombre) }));
    return <Pagina className="max-w-[860px]"><AsistenteDeOfertas precalificacion={{ evaluacion: 'demo', titulo: 'Adquisición de equipos de ensayo', expediente: r.expediente ?? null, postores }} /></Pagina>;
  }
  const [uno, dos] = r.postores.map((p) => p.postor);
  const hacer = (...as: Actuacion[]) => (r = as.reduce((x, a) => aplicarActuacion(x, a), r));
  const decidir: Actuacion = { accion: 'decision', postor: uno, ficha: 'iso', resultado: 'cumple', puntaje: 20, fundamento: 'El alcance «bienes industriales» comprende los equipos de ensayo.' };
  if (searchParams.caso === 'notificada') hacer({ accion: 'subsanacion', postor: dos, notificada: '2026-12-10' }, { accion: 'presupuesto', postor: dos, confirmado: false });
  if (searchParams.caso === 'presento') hacer({ accion: 'subsanacion', postor: dos, notificada: '2026-12-10', respuesta: 'presento', enPlazo: true });
  if (searchParams.caso === 'no-acepta') hacer({ accion: 'presupuesto', postor: dos, confirmado: false, documento: 'Memorando 120-2026-OPP' }, { accion: 'negociacion', postor: dos, respuesta: 'no_acepta', documento: 'Carta 025-2026' });
  // Una evaluación de antes de las tarjetas, ya decidida por quien evalúa (César, 22/12/2026).
  if (searchParams.caso === 'experiencia' || searchParams.caso === 'experiencia-decidida') {
    const f = r.postores[2].etapas.find((e) => e.etapa === 'calificacion')!.fichas.find((x) => /^experiencia/i.test(x.requisito) || x.id === 'experiencia')!;
    Object.assign(f, {
      resultado: 'revision_humana', contrataciones: undefined, sustentoBreve: undefined, montosDeLaExperiencia: undefined, largoDelHallazgo: undefined,
      hallazgo: 'Conclusión: queda para el comité — monto computable S/ 176,843.70 frente a S/ 249,000.00 exigidos. Contratación 2 (Municipalidad de ejemplo A, páginas 36 a 60): no cuadra entre sus documentos —según su lectura, la conformidad indica 90 días y el contrato (página 39), 180 días—; el comité debe revisarlo. Contratación 3 (Municipalidad de ejemplo B, páginas 63 a 71): no consta el monto con la conformidad, la constancia de prestación o el comprobante de pago cancelado que pide la «Acreditación» de las Bases (certificado de conformidad, página 71, no indica monto); no se computa. Sin esas contrataciones se acreditan S/ 176,843.70; con lo que el postor declara en ellas se alcanzaría lo exigido. El comité debe verificar sus documentos de pago o de cierre: Contratación 3 (Municipalidad de ejemplo B, páginas 63 a 71). Contrataciones revisadas: 1. SUPERVISIÓN DE LA OBRA DE EJEMPLO: AMPLIACIÓN DEL SERVICIO DE MOVILIDAD EN LAS VÍAS — servicio (Vías urbanas, RD N° 0016-2025-EF/54.01); declarado S/ 76,843.70; consta S/ 192,109.24 (participación 40 %) (Conformidad de la consultoría, página 28) | 2. SUPERVISIÓN DEL MEJORAMIENTO DE PISTAS DE EJEMPLO — servicio (Vías urbanas, RD N° 0016-2025-EF/54.01); declarado S/ 100,000.00; consta S/ 200,000.00 (participación 50 %) (Conformidad de prestación, página 60) | 3. SUPERVISOR DE LA CREACIÓN DE VÍAS DE ACCESO DE EJEMPLO — servicio (Vías urbanas, RD N° 0016-2025-EF/54.01); declarado S/ 85,000.00; consta sin monto (participación 90 %) (certificado de conformidad, página 71, no indica monto)',
    });
    Object.assign(f, {
      reglaBases: 'Capítulo III, Sección Específica, numeral 3.4.1, Requisito A — Monto: S/ 249,000.00', documentoPresentado: 'Anexo N° 11 y contratos con sus conformidades',
      evidencia: [
        { documento: 'Anexo N° 11', ubicacion: 'Folio 017', cita: 'Detalle de 3 contrataciones que suman S/ 261,843.70' },
        { documento: 'Contrato N° 104-2023-EJ y Conformidad', ubicacion: 'Folios 019-029', cita: 'Municipalidad Distrital de Ejemplo, monto S/ 192,109.24, importe acreditado S/ 76,843.70 (40% consorcio anterior)' },
        { documento: 'Contrato N° 125-2023-EJ/GM y Conformidad', ubicacion: 'Folios 036-061', cita: 'Municipalidad de ejemplo A, monto S/ 200,000.00, importe acreditado S/ 100,000.00' },
        { documento: 'Contrato N° 002-2014-EJ y Constancia', ubicacion: 'Folios 063-071', cita: 'Municipalidad de ejemplo B, monto S/ 94,444.44, importe S/ 85,000.00' },
      ],
      jurisprudencia: [{ resolucion: 'Resolución N° 0000-2026-TCP-S1 (ejemplo)', criterio: 'Las diferencias de plazos entre el contrato y la constancia, por sí solas, no restan valor al monto ejecutado.', aplicable: '' }],
      conflicto: 'La verificación del requisito concluyó «queda para el comité» y la lectura con la jurisprudencia, «cumple»: el postor de ejemplo acredita el monto exigido con las tres contrataciones presentadas.',
    });
    if (searchParams.caso === 'experiencia-decidida') hacer({ accion: 'decision', postor: r.postores[2].postor, ficha: f.id, resultado: 'no_cumple', fundamento: 'No consta el monto con la conformidad ni con el comprobante de pago que piden las Bases.' });
  }
  if (searchParams.caso === 'personal') {
    const ev = (documento: string, ubicacion: string, cita = '') => ({ documento, ubicacion, cita });
    r.postores[0].etapas.find((e) => e.etapa === 'calificacion')!.fichas.push({
      id: 'personal', requisito: 'B.2 Experiencia del personal clave', reglaBases: '', documentoPresentado: '', resultado: 'no_cumple', confianza: 'alta', jurisprudencia: [],
      hallazgo: 'La nutricionista acredita 30 meses. El jefe de cocina no acredita los 24 meses exigidos.',
      evidencia: [ev('Anexo N.° 17', 'Folio 60')],
      items: [
        { item: 'Nutricionista', persona: 'Persona Ejemplo Uno', resultado: 'cumple', exigido: '24 meses como nutricionista en servicios de alimentación.', acreditado: '30 meses, sin traslapes.', observaciones: [], documentos: [ev('Constancia de trabajo', '71', 'se desempeñó como nutricionista del 1 de enero de 2022 al 30 de junio de 2024')] },
        { item: 'Jefe de cocina', persona: 'Persona Ejemplo Dos', resultado: 'no_cumple', exigido: '24 meses como chef, jefe de cocina o asistente de cocina.', acreditado: '10 meses como jefe de cocina.', observaciones: ['No se computa la experiencia como «encargado de local» (folio 81): ningún documento de la oferta describe las funciones que cumplió.'], documentos: [ev('Certificado de trabajo', '80'), ev('Certificado de trabajo', '81', 'laboró como encargado de local')],
          meses: { exigidos: 24, acreditados: 10 },
          certificados: [
            { empleador: 'Restaurante de ejemplo S.A.C.', folio: '80', cargo: 'Jefe de cocina', desde: '01/03/2023', hasta: '31/12/2023', emitido: '05/01/2024', obra: 'Servicio de alimentación del comedor institucional', meses: 10, estado: 'computa', motivo: '' },
            { empleador: 'Concesionaria de ejemplo E.I.R.L.', folio: '81', cargo: 'Encargado de local', desde: '01/01/2021', hasta: '31/12/2022', emitido: '10/01/2023', obra: '', meses: 0, estado: 'no_computa', motivo: 'el cargo («Encargado de local») es distinto del exigido y ningún documento de la oferta describe las funciones que cumplió' },
          ] },
      ],
    });
  }
  // Los ocho requisitos, documento por documento (César, 28/12/2026).
  if (searchParams.caso === 'requisitos' || searchParams.caso === 'requisitos-obra') {
    const obra = searchParams.caso === 'requisitos-obra';
    r.postores[0].etapas.find((e) => e.etapa === 'calificacion')!.fichas = requisitosDeEjemplo(obra ? 'obra' : 'servicio');
    if (r.finales?.perfil) r.finales.perfil = { ...r.finales.perfil, clase: obra ? 'obra' : 'servicios' };
  }
  // La oferta económica por controles y lo mínimo frente a lo adicional (César, doc 32, 28/12/2026).
  if (searchParams.caso === 'oferta-economica') {
    const [a, b, c] = ofertasEconomicasDeEjemplo();
    r.postores[0].precioDeLaOferta = a;
    r.postores[1].precioDeLaOferta = b;
    if (r.postores[2]) r.postores[2].precioDeLaOferta = c;
    conLoAdicional(r.postores[0]);
  }
  if (searchParams.caso === 'decidida') hacer(decidir);
  if (searchParams.caso === 'baja') hacer({ accion: 'datos', datos: { ...r.expediente, cuantia: 500_000 } });
  if (searchParams.caso === 'muestras') hacer({ accion: 'datos', datos: { ...r.expediente, objeto: 'bienes', muestras: true } }, { accion: 'muestras', postor: uno, resultado: 'cumple', documento: 'Informe 031-2026-LAB', fundamento: 'La presión medida supera la exigida en las Bases.' });
  if (searchParams.caso === 'precalificacion' || searchParams.caso === 'precalificados') {
    for (const p of r.postores) p.etapas = p.etapas.map((e) => (e.etapa === 'evaluacion' ? esperaLasDefinitivas() : e));
    // La lista cerrada: los que tenían algo por definir ya lo resolvieron.
    if (searchParams.caso === 'precalificados') for (const p of r.postores) for (const e of p.etapas) if (!e.omitida && e.resultado !== 'no_cumple') e.resultado = 'cumple';
    const finales = finalesDePrecalificacion(r.postores, r.finales?.perfil);
    r = { ...r, finales, expediente: { ...r.expediente, ruta: 'precalificacion', subetapa: 'inicial' } };
  }
  // El hueco de la barra superior, que aquí no está.
  return (
    <div className="pt-14">
      <Expediente id="demo" titulo="LP-ABR 000-2026 — Adquisición de equipos de ensayo" resultado={r as unknown as ResultadoEtapas} pestana={searchParams.t} />
    </div>
  );
}
