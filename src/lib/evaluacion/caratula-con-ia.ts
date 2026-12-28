/**
 * La carátula de un escaneo, mirada en la imagen.
 *
 * Las Bases firmadas a mano y muchos requerimientos llegan sin una letra de
 * texto, y «Confirma los datos» quedaba vacío justo con los documentos que
 * más se usan (César, documento 23, 14/12/2026). Se envían solo las primeras
 * hojas; si algo falla, devuelve null y quien evalúa lo escribe.
 */
import { generateText } from 'ai';
import { PDFDocument } from 'pdf-lib';
import { fastModel } from '@/lib/ai/gemini';
import { deleteGeminiFile, uploadFileToGemini } from '@/lib/ai/gemini-files';
import { parseJsonLoose } from '@/lib/ai/json-suelto';
import { quitarTextoInvisible } from '@/lib/ai/ocr-pdf';
import { nomenclaturaDeLasBases, type DatosDeCaratula, type ObjetoDelRequerimiento } from './caratula';
import { MAX_NOMBRE } from './limite-del-nombre';
import { RUTAS } from './rutas-de-evaluacion';

const HOJAS = { bases: 6, requerimiento: 10 };
const OBJETOS = ['bienes', 'servicios', 'consultoria', 'consultoria_obra', 'obras'] as const;

const SISTEMA = `Lees las primeras hojas escaneadas de un documento de una contratación pública peruana. Devuelve SOLO un JSON, sin comentarios. Copia lo que está escrito: no completes ni deduzcas nada que no se lea. Lo que no aparezca va como cadena vacía.`;

const PEDIDO = {
  bases: () => `Son las Bases de un procedimiento de selección. Devuelve:
{"denominacion":"el nombre de la contratación, literal y completo (qué se adquiere o contrata), sin el número del procedimiento","nomenclatura":"el tipo y el número del procedimiento tal como está escrito, p. ej. CP SER-SM-6-2026-GRA/CS-1 o Licitación Pública Abreviada N.° 003-2026-RED","ruta":"uno de: ${RUTAS.map((r) => `${r.id} (${r.nombre})`).join('; ')}","objeto":"uno de: ${OBJETOS.join(', ')}"}`,
  requerimiento: () => `Es un requerimiento (términos de referencia o especificaciones técnicas). Devuelve:
{"denominacion":"la denominación de la contratación, literal y completa","objeto":"uno de: bienes, servicios, consultoria_obras, obras","regimen":"menor si el documento DICE que es un contrato menor o una contratación por montos iguales o menores a 8 UIT; seleccion si DICE que es para un procedimiento de selección, o tiene requisitos de calificación o factores de evaluación; vacío si no lo dice"}`,
};

export async function caratulaDeLaImagen(pdf: Buffer, tipo: 'bases' | 'requerimiento'): Promise<DatosDeCaratula | null> {
  let archivo: Awaited<ReturnType<typeof uploadFileToGemini>> | null = null;
  try {
    const origen = await PDFDocument.load(pdf, { ignoreEncryption: true });
    const hojas = await PDFDocument.create();
    const n = Math.min(origen.getPageCount(), HOJAS[tipo]);
    for (const p of await hojas.copyPages(origen, Array.from({ length: n }, (_, i) => i))) {
      // El texto que el escáner puso debajo confunde al modelo: que lea la imagen.
      quitarTextoInvisible(p);
      hojas.addPage(p);
    }
    archivo = await uploadFileToGemini(Buffer.from(await hojas.save()), 'application/pdf', 'caratula.pdf');
    const { text } = await generateText({
      model: fastModel,
      system: SISTEMA,
      messages: [{ role: 'user', content: [{ type: 'file', data: archivo.uri, mimeType: 'application/pdf' }, { type: 'text', text: PEDIDO[tipo]() }] }],
      temperature: 0,
      maxTokens: 800,
      abortSignal: AbortSignal.timeout(40_000),
    });
    return deLaRespuesta(parseJsonLoose<Record<string, unknown>>(text), tipo);
  } catch (e) {
    console.warn('[evaluacion] no se pudo leer la carátula:', (e as Error).message.slice(0, 160));
    return null;
  } finally {
    if (archivo) await deleteGeminiFile(archivo.name).catch(() => {});
  }
}

/** Solo pasa lo que está en las listas: una ruta inventada dejaría el formulario sin selección. */
export function deLaRespuesta(j: Record<string, unknown>, tipo: 'bases' | 'requerimiento'): DatosDeCaratula {
  const texto = (k: string) => (typeof j[k] === 'string' ? (j[k] as string).replace(/\s+/g, ' ').trim() : '');
  const denominacion = texto('denominacion').replace(/^["“«]+|["”».]+$/g, '').slice(0, MAX_NOMBRE);
  const objeto = texto('objeto');
  if (tipo === 'requerimiento') {
    return {
      denominacion: denominacion.length >= 8 ? denominacion : null,
      objetoDelRequerimiento: ['bienes', 'servicios', 'consultoria_obras', 'obras'].includes(objeto) ? (objeto as ObjetoDelRequerimiento) : undefined,
      regimen: texto('regimen') === 'menor' ? 'menor_8uit' : texto('regimen') === 'seleccion' ? 'seleccion' : undefined,
    };
  }
  const escrita = texto('nomenclatura');
  const ruta = texto('ruta').split(/\s/)[0];
  return {
    denominacion: denominacion.length >= 8 ? denominacion : null,
    // Sin un año no es una nomenclatura: el modelo repetía el título de las bases estándar.
    nomenclatura: /20\d{2}/.test(escrita) ? (nomenclaturaDeLasBases(escrita) ?? escrita.slice(0, 200)) : undefined,
    ruta: RUTAS.some((r) => r.id === ruta) ? ruta : undefined,
    objeto: OBJETOS.find((o) => o === objeto),
  };
}
