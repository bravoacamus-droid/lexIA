/**
 * Lo que los documentos de una oferta dicen de sí mismos, sin red y sin IA:
 * certificados ISO de otra empresa, certificados emitidos fuera de la
 * acreditación, la fecha del Pacto de Integridad y los factores por tramos.
 * Reglas del documento 22 de César.
 *
 * Sale de la prueba del 14/12/2026 con una oferta del Vaso de Leche. Nombres,
 * números y textos inventados.
 *
 * npx tsx scripts/pruebas/lo-que-dice-el-documento.ts
 */
import { certificadoAjeno, esOtraEmpresa, type Certificado } from '../../src/lib/evaluacion/certificaciones';
import { insumosDeclarados, revisarComponentesNacionales, tramosDePorcentaje } from '../../src/lib/evaluacion/componentes-nacionales';
import { evidenciaDelDocumento, losQueSuman } from '../../src/lib/evaluacion/factores';
import { fechaDelPacto, fueraDeLaAcreditacion } from '../../src/lib/evaluacion/lo-que-dice-el-documento';
import type { FichaRequisito } from '../../src/lib/evaluacion/etapas';

let fallos = 0;
const ok = (c: unknown, t: string, d?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}${!c && d !== undefined ? ` → ${JSON.stringify(d)}` : ''}`);
  if (!c) fallos++;
};
const hoja = (n: number, t: string) => `=== Página ${n} ===\n${t}\n\n`;
const ficha = (x: Partial<FichaRequisito>) =>
  ({ id: 'f', requisito: '', reglaBases: '', documentoPresentado: '', evidencia: [], jurisprudencia: [], hallazgo: 'Cumple.', resultado: 'cumple', confianza: 'alta', ...x }) as FichaRequisito;

console.log('— Certificados ISO de otra empresa');
{
  const POSTOR = 'DISTRIBUIDORA COMERCIALIZADORA DE ALIMENTOS QUILCA E.I.R.L.';
  const FABRICA = 'ALIMENTOS AGRICOLAS Y LACTEOS ROMERAL S.A.C.';
  ok(esOtraEmpresa(POSTOR, FABRICA), 'compartir «alimentos» no las hace la misma empresa');
  ok(!esOtraEmpresa(POSTOR, 'COMERCIALIZADORA QUILCA EIRL') && !esOtraEmpresa('CONSTRUCTORA HUAYTARA SAC', 'HUAYTARÁ CONTRATISTAS GENERALES S.A.C.'), 'la misma con el nombre abreviado o sin tilde sigue siendo la misma');
  ok(!esOtraEmpresa('DISTRIBUIDORA DE ALIMENTOS S.A.C.', FABRICA), 'sin una palabra propia no se sabe, y no se quita nada');

  const texto = hoja(8, `Certificado de Registro\nISO 14001:2015\nSistema de Gestión Ambiental de\n${FABRICA}\n${POSTOR}\nTITULAR GERENTE`) + hoja(9, `ISO 37001:2025\nSistemas de Gestión Antisoborno de ${FABRICA}`);
  const cert = (norma: string, pagina: string, titular = FABRICA): Certificado => ({ norma, materia: '', titular, alcance: '', vigencia: '', pagina });
  const ambiental = ficha({ requisito: 'G. Sostenibilidad Ambiental', reglaBases: 'Presenta certificado ISO 14001', puntaje: 5, puntajeMaximo: 5 });
  const r = certificadoAjeno(ambiental, [cert('ISO 14001:2015', 'página 8')], [POSTOR], texto, '');
  ok(r.puntaje === 0 && r.resultado === 'no_cumple' && /3583-2026/.test(r.jurisprudencia[0].resolucion), 'la ISO 14001 del fabricante no puntúa, aunque la página lleve el sello del postor', r);
  const integridad = ficha({ requisito: 'H. Integridad en la Contratación Pública', reglaBases: 'ISO 37001', puntaje: 5, puntajeMaximo: 5 });
  ok(/7863-2026/.test(certificadoAjeno(integridad, [cert('ISO 37001:2025', 'página 9')], [POSTOR], texto, '').jurisprudencia[0]?.resolucion ?? ''), 'ni la ISO 37001, con su resolución');
  ok(certificadoAjeno(ambiental, [cert('ISO 14001:2015', 'página 8'), cert('ISO 14001:2015', 'página 10', POSTOR)], [POSTOR], texto, '').puntaje === 5, 'si hay otro a nombre del postor, no se toca');
  ok(certificadoAjeno(ambiental, [cert('ISO 14001:2015', 'página 8')], [POSTOR, FABRICA], texto, '').puntaje === 5, 'si es de un integrante del consorcio, tampoco');
  ok(certificadoAjeno(ambiental, [cert('ISO 14001:2015', 'página 9', 'OTRA FIRMA ZETA S.A.')], [POSTOR], texto, '').puntaje === 5, 'si ese nombre no está en la página citada, no se quita');
  ok(certificadoAjeno(ambiental, [cert('ISO 14001:2015', 'página 8')], [POSTOR], texto, 'Certificado a nombre del fabricante').puntaje === 5, 'si las Bases admiten el del fabricante, vale');
}

console.log('— Certificados emitidos fuera de la acreditación');
{
  const aviso = 'Este documento al ser emitido sin el símbolo de acreditación, no se encuentra dentro del marco de la acreditación otorgada por INACAL-DA.';
  const texto = hoja(34, 'CERTIFICADO DE INSPECCIÓN N° 990101.04 GO') + hoja(42, `CERTIFICADO DE INSPECCIÓN N° 990101.04 GO\nLa planta cumple. ${aviso}\nSe guarda reserva.`) + hoja(50, 'CERTIFICADO N° 990101.05 GO\nCapacidad: 4 t/h');
  const planta = ficha({ requisito: 'Certificado Técnico Productivo emitido por entidad acreditada por INACAL', documentoPresentado: 'Certificado N° 990101.04 GO (Folio 12)' });
  const r = fueraDeLaAcreditacion(planta, texto, 'admision');
  ok(r.resultado === 'revision_humana' && /página 42/.test(r.hallazgo) && /no se admite/.test(r.hallazgo), 'en admisión va al comité, con la página y la consecuencia', r.hallazgo);
  ok(/«Este documento al ser/.test(fueraDeLaAcreditacion(planta, hoja(42, `CERTIFICADO N° 990101.04 GO.\n| --- | --- |\n| ${aviso} |`), 'admision').hallazgo), 'la cita no arrastra las rayas de un cuadro');
  const factor = ficha({ requisito: 'E. Preferencia de los consumidores', reglaBases: 'certificado emitido por organismo acreditado ante INACAL', documentoPresentado: 'Certificado 990101.04', puntaje: 15, puntajeMaximo: 15 });
  const p = fueraDeLaAcreditacion(factor, texto, 'evaluacion');
  ok(p.resultado === 'revision_humana' && p.puntaje === 0 && /15 puntos/.test(p.hallazgo), 'en un factor, sin puntaje hasta verificarlo', p);
  ok(fueraDeLaAcreditacion({ ...planta, documentoPresentado: 'Certificado N° 990101.05 GO' }, texto, 'admision').resultado === 'cumple', 'el aviso de un certificado no alcanza a otro');
  ok(fueraDeLaAcreditacion({ ...factor, reglaBases: 'certificado no oficial de organismo acreditado ante INACAL' }, texto, 'evaluacion').puntaje === 15, 'si las Bases piden un certificado «no oficial», no se exige');
  ok(fueraDeLaAcreditacion({ ...planta, requisito: 'Certificado de saneamiento ambiental' }, texto, 'admision').resultado === 'cumple', 'ni donde las Bases no piden acreditación');
}

console.log('— La fecha del Pacto de Integridad');
{
  const pacto = ficha({ requisito: 'Pacto de integridad' });
  const oferta = (anio: number) =>
    hoja(1, 'Señores\nÍndice\nAnexo Nº 1\nPacto de Integridad (Anexo Nº 2)') +
    hoja(4, 'ANEXO Nº 1\nDeclaro bajo juramento\n23 de noviembre del 2026') +
    hoja(5, 'ANEXO Nº 2\nPACTO DE INTEGRIDAD\nSeñores\nsuscribo el presente Pacto de Integridad bajo los siguientes términos') +
    hoja(6, `SEGUNDO. Asumo los compromisos.\nsuscribo el presente pacto, a los 20 días del mes noviembre\nde ${anio}, manifestando`) +
    hoja(12, 'ANEXO Nº 3\nDeclaro bajo juramento\n23 de noviembre de 2026') +
    hoja(20, 'CONSTANCIA\n11 de marzo del 2025');
  const r = fechaDelPacto(pacto, oferta(2025));
  ok(r.resultado === 'subsanable' && /página 6/.test(r.hallazgo), 'fechado un año antes que los demás anexos: subsanable, con su página', r.hallazgo);
  ok(fechaDelPacto(pacto, oferta(2026)).resultado === 'cumple', 'con el año de los demás, cumple');
  ok(fechaDelPacto(pacto, hoja(5, 'ANEXO Nº 2\nPACTO DE INTEGRIDAD\nsuscribo el presente pacto\n20 de noviembre de 2025')).resultado === 'cumple', 'sin otros anexos con que comparar, no se dice nada');
}

console.log('— Factores por tramos');
{
  const tramos = [{ puntaje: 10 }, { puntaje: 5 }];
  ok(losQueSuman(tramos, 5, 10).length === 1 && losQueSuman(tramos, 5, 10)[0].puntaje === 5, 'dos tramos de 10 y 5 en un factor de 10: cuenta solo el otorgado');
  ok(losQueSuman([{ puntaje: 10 }, { puntaje: 10 }], 20, 20).length === 2, 'dos mejoras que suman el máximo cuentan las dos');
  const f = ficha({ evidencia: [{ documento: 'Constancia de siembra de avena', cita: 'se encuentran sembradas al 28 de febrero las siguientes áreas' }] });
  const texto = hoja(75, 'CONSTANCIA\nse encuentran sembradas al 28 de febrero las\nsiguientes áreas del cultivo');
  ok(evidenciaDelDocumento(f, 'certificado o constancia de siembra del Ministerio de Agricultura', texto), 'la constancia que la ficha cita y está en la oferta no se da por ausente');
  ok(!evidenciaDelDocumento(f, 'certificado o constancia de siembra', hoja(1, 'otra cosa')), 'si la cita no está en la oferta, no cuenta');
  ok(!evidenciaDelDocumento(f, 'Informe de ensayo de granulometría', texto), 'ni sirve para otro documento');
}

console.log('— La constancia de siembra, insumo por insumo (César, 14/12/2026)');
{
  const regla = 'De 95.01% hasta 100%: 10 puntos; De 90.01% hasta 95.00%: 5 puntos. Declaración jurada y certificado o constancia de siembra emitido por el Ministerio de Agricultura o sus dependencias adscritas.';
  const factor = ficha({ id: 'porcentajes_de_componentes_nacionales', requisito: 'D. Porcentajes de Componentes Nacionales', reglaBases: regla, puntaje: 10, puntajeMaximo: 10 });
  const cuadro = (filas: string[]) => hoja(70, `DECLARACIÓN JURADA DE COMPONENTES NACIONALES\nDeclaro bajo juramento que se usarán productos de origen nacional.\nINSUMO | CANTIDAD | Porcentaje | Origen\n${filas.join('\n')}\nTOTAL | 42.00 g | 100.00 |`);
  const constancia = (n: number, que: string) => hoja(n, `GOBIERNO REGIONAL\nGERENCIA REGIONAL DE AGRICULTURA\nHace constar que se encuentran sembradas las áreas del cultivo de ${que}.`);
  const MEZCLA = ['Avena hojuela cruda | 6.50 | 15.40% | Nacional', 'Quinua hojuela precocida | 8.50 | 60.00% | Nacional', 'Azúcar rubia | 6.50 | 19.30% | Nacional', 'Fosfato tricálcico | 2.12 | 5.00% | Nacional', 'Mix de vitaminas | 0.12 | 0.30% | Importado'];
  ok(insumosDeclarados(cuadro(MEZCLA)).length === 5 && insumosDeclarados(cuadro(MEZCLA.slice(1))).length === 0, 'lee el cuadro de la declaración, y si no suma 100 % no calcula');
  ok(tramosDePorcentaje(regla).map((t) => t.puntos).join() === '10,5', 'lee los tramos de las Bases');
  const una = revisarComponentesNacionales(factor, cuadro(MEZCLA) + constancia(75, 'Avena grano seco'));
  ok(una.puntaje === 0 && una.resultado === 'no_cumple' && /Quinua[^.]*60\.00 %/.test(una.hallazgo) && /mínimo/.test(una.hallazgo), 'con constancia solo de la avena, solo cuenta la avena: pierde el puntaje', una.hallazgo);
  ok(/autoridad agraria regional es válida/.test(una.hallazgo), 'y la de la Gerencia Regional de Agricultura vale');
  const todas = revisarComponentesNacionales(factor, cuadro(MEZCLA) + constancia(75, 'avena') + constancia(76, 'quinua') + constancia(77, 'caña de azúcar'));
  ok(todas.puntaje === 10 && todas.resultado === 'cumple' && /99\.70 %/.test(todas.hallazgo) && /fosfato[^.]*\.[^.]*no se siembra/i.test(todas.hallazgo) && /4488-2025/.test(todas.hallazgo), 'el fosfato no se siembra: cuenta con la declaración jurada (César, 14/12/2026)', todas.hallazgo);
  const SIMPLE = ['Avena | 6.5 | 54.00% | Nacional', 'Quinua | 5.0 | 45.80% | Nacional', 'Vitaminas | 0.1 | 0.20% | Importado'];
  ok(revisarComponentesNacionales(factor, cuadro(SIMPLE) + constancia(75, 'avena') + constancia(76, 'quinua')).puntaje === 10, 'con la de cada insumo, conserva sus puntos');
  const BAJA = ['Avena | 6.5 | 92.00% | Nacional', 'Kiwicha | 5.0 | 7.50% | Nacional', 'Vitaminas | 0.1 | 0.50% | Importado'];
  ok(revisarComponentesNacionales(factor, cuadro(BAJA) + constancia(75, 'avena')).puntaje === 5, 'si el acreditado cae en el tramo siguiente, se reduce');
  ok(revisarComponentesNacionales({ ...factor, reglaBases: regla.split(' Declaración')[0] }, cuadro(MEZCLA)).puntaje === 10, 'si las Bases no piden constancia de siembra, no se toca');
  ok(revisarComponentesNacionales(factor, cuadro(MEZCLA)).puntaje === 10, 'sin ninguna constancia decide la revisión general del factor');
}

console.log(fallos ? `\n❌ ${fallos} fallo(s)` : '\n✅ Todo bien');
process.exit(fallos ? 1 : 0);
