/**
 * Las respuestas de César a las preguntas 3 a 14 del evaluador de ofertas
 * (11/12/2026) y su documento «Consideraciones de los ISOS en consorcio».
 * Sin IA y sin tocar la base. Lo que depende de la lectura de la oferta
 * con el modelo (contrato modificado, consorcio anterior) no está aquí:
 * se ve en una evaluación real.
 *
 * Uso: npx tsx scripts/pruebas/respuestas-cesar-ofertas.ts
 */
import { topeDeColindancia } from '../../src/lib/evaluacion/limites-y-bonificaciones';
import { perfilDelProcedimiento } from '../../src/lib/evaluacion/procedimiento';
import { juzgarIncongruencia, juzgarPrecio, modalidadDePago, ofertaRectificada, type AnexoDePrecio } from '../../src/lib/evaluacion/precio';
import { escalaPorPracticas, obligacionVinculada } from '../../src/lib/evaluacion/certificaciones';
import { sinPuntajePorDesempeno, sinSubsanarLoOmitido } from '../../src/lib/evaluacion/factores';
import { aplicarReglasFijas } from '../../src/lib/evaluacion/bases/reglas-fijas';
import type { FichaRequisito, ResultadoPostor } from '../../src/lib/evaluacion/etapas';
import { criteriosParaEtapa, type LecturaBases } from '../../src/lib/evaluacion/motor';
import { criteriosDe } from '../../src/lib/evaluacion/criterios.generado';
import { CORRECCIONES } from '../../src/lib/evaluacion/criterios-corregidos';
import { PROMPT_EVALUACION } from '../../src/lib/evaluacion/prompts';

let fallas = 0;
const ok = (c: unknown, t: string) => {
  console.log(`${c ? '✅' : '❌'} ${t}`);
  if (!c) fallas++;
};

const lectura = (procedimiento: LecturaBases['procedimiento'] = {}, factores: LecturaBases['factores'] = []): LecturaBases => ({
  procedimiento,
  admision: [],
  calificacion: [],
  factores,
  evaluacionEconomica: null,
  puntajeTecnicoMinimo: null,
  advertencias: [],
});

// ── Pregunta 3: colindancia en diseño y construcción ──
console.log('\n— 3. Colindancia en diseño y construcción —');
ok(topeDeColindancia('obra', 1_000_000, true, { diseno: 100_000, obra: 900_000 }).aplica, 'diseño 100 000 y obra 900 000 (total 1 000 000): aplica');
ok(!topeDeColindancia('obra', 1_000_000, true, { diseno: 250_000, obra: 750_000 }).aplica, 'diseño 250 000: supera su tope, se deniega aunque la obra esté bajo el suyo');
ok(!topeDeColindancia('obra', 1_100_000.01, true, { diseno: 200_000, obra: 900_000.01 }).aplica, 'obra 900 000,01: un céntimo sobre el tope, se deniega');
ok(!topeDeColindancia('obra', 1_200_000, true).aplica, 'sin desglose y total sobre 1 100 000: algún componente excede, se deniega');
const sinDesglose = topeDeColindancia('obra', 1_000_000, true);
ok(sinDesglose.aplica && /comité lo verifica/.test(sinDesglose.aviso ?? ''), 'sin desglose y total de 1 000 000: queda, con aviso para el comité');
ok(!topeDeColindancia('obra', 950_000, false).aplica, 'solo construcción de 950 000: supera los 900 000');
ok(topeDeColindancia('servicios', 200_000, false).aplica && !topeDeColindancia('servicios', 200_000.01, false).aplica, 'servicios: hasta 200 000 al céntimo');
{
  const texto = 'LICITACIÓN PÚBLICA DE OBRAS N° 1 … SISTEMA DE ENTREGA: DISEÑO Y CONSTRUCCIÓN … Solicitud de bonificación del diez por ciento (10%)';
  const p = perfilDelProcedimiento(lectura({ cuantiaMonto: 1_000_000, cuantiaDiseno: 100_000, cuantiaObra: 900_000 }), texto);
  ok(p.bonificaciones.provincia, 'perfil: obra por diseño y construcción de 1 000 000 con los dos topes cumplidos conserva el 10 % (antes se perdía)');
  const q = perfilDelProcedimiento(lectura({ cuantiaMonto: 1_000_000, cuantiaDiseno: 300_000, cuantiaObra: 700_000 }), texto);
  ok(!q.bonificaciones.provincia && q.avisos.some((a) => /componente de diseño/.test(a)), 'perfil: con el diseño sobre 200 000, se deniega y lo dice');
}

// ── Pregunta 4: expertos ──
console.log('\n— 4. Expertos y gerentes de proyectos —');
{
  const p = perfilDelProcedimiento(
    lectura({}, [
      { id: 'c', requisito: 'A. Resolución de casos prácticos', reglaBases: '', puntajeMaximo: 30 },
      { id: 'e', requisito: 'B. Entrevista', reglaBases: '', puntajeMaximo: 15 },
      { id: 'x', requisito: 'C. Experiencia del postor en la especialidad', reglaBases: '', puntajeMaximo: 55 },
    ]),
    'CONCURSO PÚBLICO ABREVIADO PARA LA CONTRATACIÓN DE EXPERTOS Y GERENTES DE PROYECTOS',
  );
  ok(p.avisos.some((a) => /Entrevista» con 15 puntos[^]*no descalifica/.test(a)), 'Bases que ponderan la entrevista con 15: aviso sobre las Bases, no sobre el postor');
  ok(!p.avisos.some((a) => /casos prácticos/i.test(a) || /Experiencia del postor/.test(a)), 'los factores que cumplen el mínimo no generan aviso');
}

// ── Pregunta 5: Anexo 6 según la modalidad de pago ──
console.log('\n— 5. Anexo N° 6 y modalidad de pago —');
ok(modalidadDePago('3.3. CONDICIONES DE CONTRATACIÓN a. MODALIDAD DE PAGO El contrato se rige por la modalidad de pago de precios unitarios, de conformidad con el artículo 130 del Reglamento.') === 'precios_unitarios', 'bases reales: «modalidad de pago de precios unitarios»');
ok(modalidadDePago('El contrato se rige por la modalidad de pago a suma alzada, de conformidad con el artículo 130') === 'suma_alzada', '«modalidad de pago a suma alzada»');
ok(modalidadDePago('Sistema de contratación: SUMA ALZADA') === 'suma_alzada', 'régimen anterior: «Sistema de contratación: suma alzada»');
ok(modalidadDePago('modalidad de pago a suma alzada … modalidad de pago de precios unitarios') === 'mixta', 'dos modalidades: mixta');
ok(modalidadDePago('Detalle de los precios unitarios [INCLUIR SOLO SI LA MODALIDAD DE PAGO ES A SUMA ALZADA, CASO CONTRARIO, ELIMINAR]') === null, 'la instrucción del estándar no cuenta');
{
  // EDDU CONTRATISTAS, doc 15: 7 095 m³ × S/ 46,00 = 326 370,00; total y letras 346 370,00.
  const anexo: AnexoDePrecio = {
    pagina: 12,
    items: [{ descripcion: 'Material de cantera', cantidad: 7095, precioUnitario: 46, subtotal: 346_370 }],
    totalEnNumeros: 346_370,
    totalEnLetras: 'Trescientos cuarenta y seis mil trescientos setenta con 00/100 soles',
  };
  const j = juzgarPrecio(anexo);
  ok(j.estado === 'incongruente' && j.suma === 326_370, `EDDU: incongruente, cantidad × precio unitario = ${j.suma}`);
  const ficha = { id: 'precio', requisito: 'Precio de la oferta (Anexo N° 6)', reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: '', jurisprudencia: [], resultado: 'cumple', confianza: 'media' } as FichaRequisito;
  const pu = juzgarIncongruencia(ficha, anexo, j, 'precios_unitarios');
  ok(pu.resultado === 'cumple' && pu.montoRectificado === 326_370 && /78\.3/.test(pu.hallazgo), 'precios unitarios: se rectifica de oficio (78.3) y la oferta es 326 370');
  const sa = juzgarIncongruencia(ficha, anexo, j, 'suma_alzada');
  ok(sa.resultado === 'no_cumple' && /no se admite/.test(sa.hallazgo), 'suma alzada: no se admite (el caso de EDDU)');
  const nn = juzgarIncongruencia(ficha, anexo, j, null);
  ok(nn.resultado === 'revision_humana' && /326\.370|326 370|326,370/.test(nn.hallazgo), 'sin modalidad: decide el comité, con el total que daría la rectificación');
  ok(juzgarIncongruencia(ficha, anexo, j, 'mixta').resultado === 'revision_humana', 'esquema mixto: decide el comité');

  const postor = { postor: 'EDDU', etapas: [{ etapa: 'admision', fichas: [pu], resultado: 'cumple', subsanaciones: [], fundamento: '' }], resultadoFinal: '' } as ResultadoPostor;
  const oferta = { monto: 346_370, moneda: 'PEN', cita: 'Anexo N° 6' };
  const r = ofertaRectificada(postor, oferta);
  ok(r?.monto === 326_370 && /78\.3/.test(r.cita), 'la evaluación económica usa el total rectificado');
  ok(ofertaRectificada(postor, r) === r, 'en una nueva ronda no se vuelve a rectificar');
}

// ── Pregunta 12: sostenibilidad con escala ──
console.log('\n— 12. Sostenibilidad: puntaje único o escala —');
ok(escalaPorPracticas('Acredita una (1) práctica: 1 práctica 10 puntos. Más de una (>1) práctica 15 puntos. No acredita: 0 puntos'), 'escala 10/15: se suman solo las acreditadas');
ok(!escalaPorPracticas('SOSTENIBILIDAD SOCIAL Puntaje máximo 5 puntos. Acredita una práctica: 5 puntos. No acredita: 0 puntos'), 'un solo puntaje (5): una práctica da el máximo');
ok(escalaPorPracticas('Reconocimiento del MTPE: [5] puntos. Certificación privada: [2] puntos'), 'puntajes por forma (MTPE 5, privada 2): escala (Res. 8644-2026-TCP-S6)');

// ── ISO en consorcio ──
console.log('\n— ISO en consorcio (Anexo N° 4) —');
ok(obligacionVinculada('Aporte de la documentación y gestiones administrativas y financieras', '14001') === false, 'solo documentación y gestiones: no vinculado → 0 puntos');
ok(obligacionVinculada('Ejecución de los componentes técnicos de la obra', '9001') === true, '«Ejecución de los componentes técnicos de la obra»: vinculado');
ok(obligacionVinculada('Responsable de hacer cumplir la Normatividad Legal y los estándares sobre el Medio Ambiente', '14001') === true, 'responsable del medio ambiente: vinculado para la 14001');
ok(obligacionVinculada('Responsable de hacer cumplir la Normatividad Legal y los estándares sobre el Medio Ambiente', '9001') === false, '… pero no para la 9001');
ok(obligacionVinculada('Responsable de la implementación de la normatividad sobre Seguridad y Salud Ocupacional', '45001') === true, 'seguridad y salud ocupacional: vinculado para la 45001');
ok(obligacionVinculada('', '9001') === null, 'sin obligaciones leídas: no se decide');

// ── Pregunta 13: desempeño del proveedor ──
console.log('\n— 13. Desempeño del proveedor —');
{
  const f = sinPuntajePorDesempeno({ id: 'd', requisito: 'F. DESEMPEÑO DEL PROVEEDOR', reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: 'Categoría A', jurisprudencia: [], resultado: 'cumple', confianza: 'media', puntaje: 10, puntajeMaximo: 10 });
  ok(f.puntaje === 0 && /Sexta Disposición/.test(f.hallazgo), 'el factor queda en 0 para todos, con la Sexta DCT');
  const otra = { id: 'p', requisito: 'Plazo de entrega', reglaBases: '', documentoPresentado: '', evidencia: [], hallazgo: '', jurisprudencia: [], resultado: 'cumple', confianza: 'media', puntaje: 5 } as FichaRequisito;
  ok(sinPuntajePorDesempeno(otra) === otra, 'los demás factores no cambian');
  const p = perfilDelProcedimiento(lectura({}, [{ id: 'd', requisito: 'Desempeño del proveedor', reglaBases: '', puntajeMaximo: 10 }]), 'CONCURSO PÚBLICO DE SERVICIOS N° 1');
  ok(p.avisos.some((a) => /Desempeño del proveedor/.test(a)), 'el perfil avisa que las Bases lo incluyen');
  ok(p.reglas.some((r) => /Anexo N° 3/.test(r.regla) && /Buscador de Proveedores/.test(r.regla)), 'el acta dice que el Anexo N° 3 se verifica en el Buscador de Proveedores del OECE');

  const texto = 'CAPÍTULO IV EVALUACIÓN DE OFERTAS Los factores de evaluación son los siguientes. CUADRO RESUMEN FACTORES DE EVALUACIÓN A. EXPERIENCIA DEL POSTOR EN LA ESPECIALIDAD 80 B. DESEMPEÑO DEL PROVEEDOR 20 PUNTAJE TOTAL 100 puntos\nCAPÍTULO V PROFORMA DEL CONTRATO Conste por el presente documento.';
  const hasta = texto.indexOf('CAPÍTULO V PROFORMA');
  const r = aplicarReglasFijas({ texto, capitulos: [{ numero: 4, rotulo: 'CAPÍTULO IV', titulo: 'EVALUACIÓN DE OFERTAS', estandar: '', bases: texto.slice(0, hasta), desde: 0 }], estandarId: 'be-5' });
  ok(r.hallazgos.some((h) => h.id === 'regla-desempeno-del-proveedor'), 'evaluación de bases: «Desempeño del proveedor» con puntaje es hallazgo crítico');
}

// ── Pregunta 9: la experiencia no resta el mínimo (confirmada el 11/12/2026) ──
{
  const alModelo = criteriosParaEtapa('evaluacion', [{ id: 'experiencia_adicional_postor', requisito: 'Experiencia del postor en la especialidad', reglaBases: '' }]);
  ok(/sin restarle el monto mínimo/.test(PROMPT_EVALUACION) && /S\/ 1 200 000 completos y corresponden los 30 puntos/.test(alModelo), 'el modelo recibe la regla de no restar, con el ejemplo que confirmó César');
  ok(!/No puedes otorgar puntaje a la experiencia que ya sirvió/.test(alModelo), 'y ya no recibe la regla contraria del criterio de agosto');
  // Si se regeneran los criterios y la frase cambia, la corrección dejaría de aplicarse en silencio.
  ok(CORRECCIONES.every((c) => criteriosDe(c.id)?.texto.includes(c.dice)), 'cada corrección encuentra su frase en los criterios generados');
}

console.log('\n— Pregunta 16: el documento de un factor que no está en la oferta no se subsana —');
{
  const f = (documentoPresentado: string, hallazgo: string, mas: Partial<FichaRequisito> = {}) =>
    sinSubsanarLoOmitido({ id: 'x', requisito: 'Integridad en la contratación', reglaBases: '', documentoPresentado, evidencia: [], hallazgo, jurisprudencia: [], resultado: 'subsanable', subsanable: true, confianza: 'alta', puntaje: 0, puntajeMaximo: 5, ...mas });
  const fuera = (x: FichaRequisito) => x.resultado === 'no_cumple' && x.puntaje === 0 && x.subsanable === false;
  const iso = f('No presentó', 'Declaró contar con ISO 37001, emitido antes de la oferta: es subsanable.');
  ok(fuera(iso) && !/es subsanable/.test(iso.hallazgo) && /igualdad de trato/.test(iso.hallazgo), 'ISO 37001 declarado pero no adjuntado: 0 puntos, sin plazo, con su porqué');
  ok(fuera(f('Anexo N° 16', 'El postor omitió adjuntar la copia del título de maestría declarado.')), 'título declarado sin la copia: 0 puntos');
  ok(fuera(f('Declaración jurada', 'No adjunta el certificado ISO 9001 que declara.')), 'solo declara el ISO 9001: 0 puntos');
  ok(f('Certificado ISO 37001 (folio 20)', 'El certificado no presenta la firma del emisor.').resultado === 'subsanable', 'un defecto formal de un documento que sí está se sigue subsanando');
  ok(f('Certificado ISO 37001 (folio 20)', 'La traducción del certificado no consigna la fecha.').resultado === 'subsanable', 'un dato que falta en el documento presentado también');
  const parcial = f('Constancia de un especialista', 'No presentó la constancia del segundo especialista.', { puntaje: 3 });
  ok(parcial.resultado === 'cumple' && parcial.puntaje === 3 && parcial.subsanable === false, 'conserva los puntos ya acreditados');
  ok(sinSubsanarLoOmitido({ ...iso, resultado: 'cumple' }).resultado === 'cumple', 'lo que cumple no se toca');
  const uno = (id: string, requisito: string) => criteriosParaEtapa('evaluacion', [{ id, requisito, reglaBases: '' }]);
  for (const [id, n] of [['integridad', 'Integridad en la contratación pública'], ['sistema_gestion_calidad', 'Sistema de gestión de la calidad ISO 9001'], ['calificaciones_adicionales_personal', 'Calificaciones adicionales del personal clave']] as const) {
    const t = uno(id, n);
    ok(/no procede la subsanación, aunque el documento ya existiera/.test(t) && !/dicha omisión es (?:totalmente )?subsanable/.test(t), `«${n}»: el modelo recibe la regla nueva y no la de agosto`);
  }
}

console.log(fallas ? `\n❌ ${fallas} fallas` : '\n✅ Respuestas de César (preguntas 3 a 16): todo bien.');
process.exit(fallas ? 1 : 0);
