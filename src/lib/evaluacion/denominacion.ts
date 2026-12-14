import { generateText } from 'ai';
import { MAX_NOMBRE } from './limite-del-nombre';
import { fastModel } from '@/lib/ai/gemini';
import { parseJsonLoose } from '@/lib/ai/json-suelto';

/**
 * La denominación de la contratación, leída del documento que se sube.
 *
 * Reunión con César, 27/11/2026: «ya no debería poner el nombre, me
 * debería detectar ya de este título». Todo requerimiento y todas las
 * bases llevan una denominación («Servicio de mantenimiento preventivo y
 * correctivo de grupo electrógeno…», «Adquisición de mesas y sillas para
 * la oficina…»). Primero se busca el rótulo «Denominación de la
 * contratación» en el texto; si no está, el modelo rápido la lee de las
 * primeras páginas. El usuario la puede corregir.
 */

const ROTULO =
  /denominaci[óo]n\s+de\s+la\s+contrataci[óo]n\s*[:：\-–]?\s*([\s\S]{8,400}?)(?:\n\s*\n|\n\s*(?:\d+(?:\.\d+)*\.?|[IVX]+\.)\s+[A-ZÁÉÍÓÚÑ]|$)/i;

/** Limpia saltos, comillas y el punto final. */
function limpiar(t: string): string {
  const una = t
    .replace(/\s+/g, ' ')
    .replace(/^["“«]+|["”»]+$/g, '')
    .replace(/[.;,]\s*$/, '')
    .trim()
    .slice(0, MAX_NOMBRE);
  // La carátula suele abrir comillas y no cerrarlas.
  return (una.match(/[“"]/g)?.length ?? 0) === (una.match(/”/g)?.length ?? 0) ? una : una.replace(/[“”"]/g, '');
}

export function denominacionPorRotulo(texto: string): string | null {
  const m = ROTULO.exec(texto.slice(0, 20_000));
  if (!m) return null;
  const d = limpiar(m[1]);
  return d.length >= 8 ? d : null;
}

/**
 * La de la carátula de las bases estándar: «CONTRATACIÓN DE BIENES: …»,
 * «CONTRATACIÓN PARA LA EJECUCIÓN DE LA OBRA: …», «CONTRATACIÓN DE / SERVICIO
 * DE …», hasta «BASES INTEGRADAS», la ciudad y el año o el final de la hoja.
 */
const CARATULA =
  /\bCONTRATACI[ÓO]N\s+(?:DE|DEL|PARA)\s*(?:(?:LA\s+EJECUCI[ÓO]N\s+DE\s+(?:LA\s+)?OBRA|(?:EL\s+|LOS\s+)?(?:BIENES|SUMINISTRO DE BIENES|SERVICIOS?|CONSULTOR[ÍI]A DE OBRA|CONSULTOR[ÍI]A EN GENERAL))\s*:)?\s*([\s\S]{8,600}?)\s*(?=BASES\s+(?:INTEGRADAS|ADMINISTRATIVAS|DEFINITIVAS|EST[ÁA]NDAR)|=== P[áa]gina|SECCI[ÓO]N\s+GENERAL|\n[A-ZÁÉÍÓÚÑ ]{3,40}\s*[-–,]\s*20\d{2}\b)/g;

export function denominacionDeLaCaratula(texto: string): string | null {
  for (const m of texto.slice(0, 12_000).matchAll(CARATULA)) {
    // La plantilla sin llenar no es un nombre: «[CONSIGNAR LA DENOMINACIÓN…]».
    if (/\[|CONSIGNAR/i.test(m[1])) continue;
    const d = limpiar(m[1]);
    if (d.length >= 12) return d;
  }
  return null;
}

export async function leerDenominacion(texto: string): Promise<{ denominacion: string | null; via: 'rotulo' | 'modelo' | null }> {
  const porRotulo = denominacionPorRotulo(texto) ?? denominacionDeLaCaratula(texto);
  if (porRotulo) return { denominacion: porRotulo, via: 'rotulo' };
  const inicio = texto.slice(0, 8_000).trim();
  if (inicio.length < 40) return { denominacion: null, via: null };
  try {
    const { text } = await generateText({
      model: fastModel,
      system:
        'Lees el inicio de un requerimiento (términos de referencia o especificaciones técnicas) o de unas bases de una contratación pública peruana. Devuelve SOLO JSON {"denominacion": "..."} con la denominación de la contratación copiada LITERAL del documento: el título que dice qué se contrata (p. ej., "Servicio de mantenimiento preventivo y correctivo de grupo electrógeno de la sede central"). Sin número de procedimiento ni nombre de la entidad si no forman parte del título. Si no aparece, {"denominacion": ""}.',
      prompt: inicio,
      temperature: 0,
      maxTokens: 300,
    });
    const d = limpiar(parseJsonLoose<{ denominacion?: string }>(text).denominacion ?? '');
    return d.length >= 8 ? { denominacion: d, via: 'modelo' } : { denominacion: null, via: null };
  } catch {
    return { denominacion: null, via: null };
  }
}
