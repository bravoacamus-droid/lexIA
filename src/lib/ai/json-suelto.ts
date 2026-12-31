/**
 * Lectura tolerante del JSON que devuelve un modelo.
 *
 * Los modelos añaden vallas de código, un párrafo introductorio, comas
 * finales y comillas tipográficas aunque se les pida que no. Estaba
 * resuelto dentro de la ruta de evaluaciones; se saca aquí para que la
 * revisión del requerimiento —y lo que venga— no vuelva a escribirlo.
 */
export function parseJsonLoose<T>(text: string): T {
  // 1. Quitar fences markdown comunes
  const clean = text
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .replace(/^[\s\S]*?(?=\{)/, '') // todo antes del primer {
    .trim();

  // 2. Si el JSON está completo, parsearlo directo
  try {
    return JSON.parse(clean) as T;
  } catch {
    /* sigue intentando */
  }

  // 3. Extraer el bloque más grande entre primer { y último }
  const firstBrace = clean.indexOf('{');
  const lastBrace = clean.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error(`No JSON object found. Sample: ${text.slice(0, 200)}`);
  }
  const candidate = clean.slice(firstBrace, lastBrace + 1);

  try {
    return JSON.parse(candidate) as T;
  } catch (err) {
    // 4. Los errores comunes, del arreglo que menos toca al que más. Las
    // comillas tipográficas van al final: casi siempre están dentro de un
    // texto («según las “bases integradas”»), y cambiarlas ahí por comillas
    // rectas rompía una respuesta que solo tenía una coma de más (30/12/2026).
    const sinComas = conTextosLimpios(candidate).replace(/,(\s*[}\]])/g, '$1');
    const rectas = candidate.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
    for (const intento of [candidate.replace(/,(\s*[}\]])/g, '$1'), sinComas, conTextosLimpios(rectas).replace(/,(\s*[}\]])/g, '$1')]) {
      try {
        return JSON.parse(intento) as T;
      } catch {
        /* el siguiente */
      }
    }
    throw new Error(
      `Parse JSON falló: ${(err as Error).message}. Sample (primeros 300 chars del candidato): ${candidate.slice(0, 300)}`,
    );
  }
}

/**
 * Dentro de un texto, escapa las comillas y los saltos de línea que el modelo
 * copió tal cual del documento. Una comilla cierra el texto solo si lo que
 * sigue es de la estructura: dos puntos, un cierre, el final, o una coma con
 * otro elemento detrás.
 */
function conTextosLimpios(json: string): string {
  let salida = '';
  let dentro = false;
  for (let i = 0; i < json.length; i++) {
    const c = json[i]!;
    if (dentro && c === '\\') {
      const sigue = json[i + 1] ?? '';
      // «\S» o «\N» no son escapes de JSON: la barra era del documento.
      if (/["\\/bfnrtu]/.test(sigue)) {
        salida += c + sigue;
        i++;
      } else salida += '\\\\';
    } else if (c === '"') {
      if (!dentro) dentro = true;
      else if (/^\s*(?::|[}\]]|$|,\s*(?:["{[}\]]|-?\d|true|false|null))/.test(json.slice(i + 1, i + 60))) dentro = false;
      else {
        salida += '\\"';
        continue;
      }
      salida += c;
    } else if (dentro && c < ' ') salida += c === '\n' ? '\\n' : c === '\t' ? '\\t' : ' ';
    else salida += c;
  }
  return salida;
}
