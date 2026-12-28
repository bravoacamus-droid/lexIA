/**
 * La página exacta de cada observación (César, documento 32, 28/12/2026:
 * «ubicar con mayor precisión el número de página exacto donde se encuentra
 * la observación», en requerimientos y en bases). Sin base ni IA.
 *
 *   npx tsx scripts/pruebas/doc32-ubicacion.ts
 */
import { aplanarBases } from '../../src/lib/evaluacion/bases/cotejo';
import { paginasDeLasBases, ubicarEnCapitulo } from '../../src/lib/evaluacion/bases/ubicacion';
import { segmentarRequerimiento } from '../../src/lib/evaluacion/requerimiento/segmentar';
import { confirmarPagina, ubicarHallazgo } from '../../src/lib/evaluacion/requerimiento/ubicar-en-el-documento';
import type { HallazgoDeAuditoria } from '../../src/lib/evaluacion/auditoria-tdr';

let fallos = 0;
const ok = (c: boolean, que: string, detalle?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${que}`);
  if (!c) {
    fallos++;
    if (detalle !== undefined) console.log('   ', JSON.stringify(detalle));
  }
};
const NO = 'No corresponde';

const hojas = [
  '4. CONDICIONES\n4.1. Plazo\nEl plazo de entrega es de treinta días calendario contados desde el día siguiente de la suscripción del contrato.',
  '4.2. Garantía comercial\nLa garantía comercial de los equipos será de doce meses y cubre defectos de fábrica, partes y mano de obra en la sede de la entidad.\n4.3. Personal\nEl personal de apoyo acreditará su experiencia con constancias.',
  '5. REQUISITOS\n5.1. Personal\nEl personal de apoyo acreditará su experiencia con constancias.\n5.2. Confidencialidad\nEl contratista guardará reserva de la información de manera indefinida después de terminado el servicio.',
];
const clausulas = segmentarRequerimiento(hojas.map((t, i) => `[[PÁGINA ${i + 1}]]\n${t}`).join('\n'), { conPaginas: true });
const h = (extracto_literal: string, pagina = '1', numeral = NO): HallazgoDeAuditoria => ({ id: 'x', categoria: 'otro', severidad: 'medio', titulo: 'T', ubicacion: '', ubicacion_detalle: { pagina, capitulo: NO, numeral, literal: NO }, extracto_literal, descripcion: '', recomendacion: '' });
const donde = (x: HallazgoDeAuditoria) => {
  const u = ubicarHallazgo(x, clausulas).ubicacion_detalle!;
  return `${u.pagina}/${u.numeral}`;
};

console.log('── Requerimiento ──');
ok(donde(h('La garantía comercial de los equipos será de 12 meses y cubre los defectos de fábrica, partes y mano de obra en la sede de la entidad')) === '2/4.2', 'una cita que no es exacta se ubica por parecido', donde(h('La garantía comercial de los equipos será de 12 meses y cubre los defectos de fábrica, partes y mano de obra en la sede de la entidad')));
ok(donde(h('Plazo… El contratista guardará reserva de la información (…) terminado el servicio')) === '3/5.2', 'una cita con puntos suspensivos, por sus trozos');
const repetida = 'El personal de apoyo acreditará su experiencia con constancias.';
ok(donde(h(repetida, '3')) === '3/5.1' && donde(h(repetida, '1', '4.3')) === '2/4.3', 'si la frase se repite, la de la página o el numeral señalados');
ok(donde(h(repetida, '1')) === '1/No corresponde', 'y si no se puede saber, no se elige una al azar', donde(h(repetida, '1')));
ok(donde(h('(omisión) No precisa el inicio de la garantía', '1', '4.2')) === '2/4.2', 'una omisión lleva la página de su numeral, no la que recordó el modelo');
ok(donde(h('(omisión) No indica la finalidad pública', '48')) === `${NO}/${NO}`, 'una página que no existe no se muestra');
ok(donde(h('Los bienes se pintarán de color azul con dos capas de esmalte sintético brillante', '2')) === '2/No corresponde', 'lo que no está en el documento no se ubica por parecido');
const enAnexo = { ...h('El contratista guardará reserva de la información', '3'), ubicacion_detalle: { pagina: '3', capitulo: 'Anexo N.° 1', numeral: NO, literal: NO } };
ok(confirmarPagina(enAnexo, clausulas) === enAnexo && confirmarPagina({ ...enAnexo, ubicacion_detalle: { ...enAnexo.ubicacion_detalle, pagina: '2' } }, clausulas).ubicacion_detalle!.pagina === '3', 'al final solo se corrige la que está en otra página');

console.log('\n── Bases ──');
const texto = aplanarBases(hojas.join('\n'));
const paginas = paginasDeLasBases(hojas);
const enBases = (enLasBases: string, numeral = '') => ubicarEnCapitulo({ hallazgo: { numeral, enLasBases, titulo: '', analisis: '' }, capitulo: texto, desde: 0, paginas }).pagina;
ok(enBases(repetida) === '2' && enBases(repetida, '5.1') === '3', 'la frase repetida va a la página del numeral señalado', [enBases(repetida), enBases(repetida, '5.1')]);
ok(enBases('El contratista guarda reserva sobre la información de manera indefinida después de terminado el servicio') === '3', 'una cita que no es exacta también se ubica');
ok(enBases('Los bienes se pintarán de color azul con dos capas de esmalte brillante', '4.2') === '2', 'si la cita no está, la página del numeral');

console.log(fallos ? `\n❌ ${fallos} fallos` : '\n✅ Todo bien');
process.exit(fallos ? 1 : 0);
