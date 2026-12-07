/**
 * «Editar propuesta» y «Añadir consulta» en la evaluación de bases
 * (`bases/del-usuario.ts`), sin modelo y sin base: cómo se combinan lo de
 * la IA y lo del usuario, y que se pueda volver al original.
 *
 * Uso: npx tsx scripts/pruebas/bases-del-usuario.ts
 */
import {
  aplicarBorrado,
  aplicarEdicion,
  aplicarPropiaNueva,
  conLoDelUsuario,
  crearPropia,
  resultadoConLoDelUsuario,
} from '@/lib/evaluacion/bases/del-usuario';
import { CamposParcialesZ, PropiaZ } from '@/lib/evaluacion/bases/esquemas-del-usuario';
import type { HallazgoBases, ResultadoBases } from '@/lib/evaluacion/bases/tipos';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

const ia: HallazgoBases = {
  id: 'cap-iii-1',
  tipo: 'restriccion_injustificada',
  severidad: 'alto',
  titulo: 'Taller a 7 km',
  seccion: 'Específica',
  capitulo: 'CAPÍTULO III — REQUERIMIENTO',
  numeral: '3.3',
  pagina: '25',
  enLasBases: 'El taller debe ubicarse a no más de 7 km.',
  analisis: 'Restringe la concurrencia.',
  norma: 'Art. 16 de la Ley N° 32069',
  paraElProveedor: { tipo: 'observacion', solicitud: 'Se solicita suprimir el radio de 7 km.' },
  paraLaEntidad: 'Suprimir el radio.',
  origen: 'revision',
  avisos: [],
};
const base = { hallazgos: [ia] } as unknown as ResultadoBases;

// Editar
const editado = aplicarEdicion(base, 'cap-iii-1', { titulo: 'Radio de 7 km para el taller', tipoDeSolicitud: 'consulta', solicitud: '¿Por qué 7 km?' })!;
const vistos = conLoDelUsuario(editado);
ok(editado.hallazgos[0].titulo === 'Taller a 7 km', 'el hallazgo de la IA queda intacto');
ok(vistos[0].titulo === 'Radio de 7 km para el taller' && vistos[0].editado, 'la pantalla ve la edición, marcada como editada');
ok(vistos[0].paraElProveedor.tipo === 'consulta' && vistos[0].paraElProveedor.solicitud === '¿Por qué 7 km?', 'cambia a consulta con su pregunta');
ok(vistos[0].paraLaEntidad === 'Suprimir el radio.' && vistos[0].severidad === 'alto', 'lo no editado se conserva');
const otraVez = aplicarEdicion(editado, 'cap-iii-1', { severidad: 'critico' })!;
ok(conLoDelUsuario(otraVez)[0].titulo === 'Radio de 7 km para el taller' && conLoDelUsuario(otraVez)[0].severidad === 'critico', 'una segunda edición suma a la primera');
ok(aplicarEdicion(base, 'no-existe', { titulo: 'x' }) === null, 'un id que no existe no se guarda');
const original = aplicarBorrado(otraVez, 'cap-iii-1')!;
ok(conLoDelUsuario(original)[0].titulo === 'Taller a 7 km' && !conLoDelUsuario(original)[0].editado, '«Volver al original» quita la edición');

// Añadir
const datos = {
  titulo: 'Plazo de garantía sin cómputo',
  severidad: 'medio' as const,
  analisis: 'No dice desde cuándo corre.',
  paraLaEntidad: '',
  tipoDeSolicitud: 'consulta' as const,
  solicitud: '¿Desde cuándo se computa la garantía?',
  seccion: 'CAPÍTULO III — REQUERIMIENTO',
  numeral: '4.1',
  pagina: '31',
  enLasBases: 'Garantía de 12 meses.',
  norma: '',
};
ok(PropiaZ.safeParse(datos).success, 'el esquema acepta una consulta completa');
ok(!PropiaZ.safeParse({ ...datos, solicitud: '', paraLaEntidad: '' }).success, 'sin consulta ni corrección no se acepta');
ok(!CamposParcialesZ.safeParse({ severidad: 'grave' }).success, 'una prioridad que no existe no se acepta');
const propia = crearPropia(datos, 'propia_abc');
ok(propia.origen === 'usuario' && propia.seccion === 'Específica' && propia.capitulo === datos.seccion, 'la propia va al capítulo elegido');
ok(crearPropia({ ...datos, seccion: 'Sección General' }, 'propia_x').seccion === 'General', 'o a la Sección General');
const conPropia = aplicarPropiaNueva(editado, propia);
const lista = conLoDelUsuario(conPropia);
ok(lista.length === 2 && lista[1].id === 'propia_abc', 'la propia se suma al final');
const propiaEditada = conLoDelUsuario(aplicarEdicion(conPropia, 'propia_abc', { severidad: 'alto' })!)[1];
ok(propiaEditada.severidad === 'alto' && !propiaEditada.editado, 'editar una propia la cambia sin marcarla «editada»');
ok(conLoDelUsuario(aplicarBorrado(conPropia, 'propia_abc')!).length === 1, 'borrar la propia la quita');
ok(resultadoConLoDelUsuario(conPropia).hallazgos.length === 2, 'el Word recibe la lista combinada');

console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien');
process.exit(fallas ? 1 : 0);
