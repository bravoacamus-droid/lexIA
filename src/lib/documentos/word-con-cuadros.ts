/**
 * El texto de un Word con sus cuadros como cuadros.
 *
 * `mammoth.extractRawText` aplana una tabla en una palabra por línea: el
 * cuadro de plazos del TDR de mensajería del Sr. César («Tipo de envío |
 * Accesibilidad | Plazo de envío | Devolución») llegaba como cuarenta
 * líneas sueltas y el generador no podía saber qué plazo era de qué envío
 * (17/12/2026). Aquí cada tabla sale como filas `| a | b | c |`, con las
 * celdas combinadas repetidas donde abarcan, y lo demás párrafo por línea.
 */
import * as cheerio from 'cheerio';
import type { AnyNode, Element } from 'domhandler';

const limpiar = (t: string) => t.replace(/\s+/g, ' ').replace(/\|/g, '/').trim();

function cuadroAMarkdown($: cheerio.CheerioAPI, tabla: Element): string[] {
  const filas: string[][] = [];
  // Celdas que bajan desde una fila anterior (rowspan): columna → [texto, filas restantes].
  const bajando = new Map<number, { texto: string; quedan: number }>();
  $(tabla)
    .find('> tbody > tr, > thead > tr, > tr')
    .each((_, tr) => {
      const fila: string[] = [];
      let col = 0;
      const ponerBajando = () => {
        while (bajando.has(col)) {
          const b = bajando.get(col)!;
          fila.push(b.texto);
          if (--b.quedan <= 0) bajando.delete(col);
          col++;
        }
      };
      $(tr)
        .children('td, th')
        .each((__, td) => {
          ponerBajando();
          const texto = limpiar($(td).text());
          const ancho = Math.max(1, Number($(td).attr('colspan')) || 1);
          const alto = Math.max(1, Number($(td).attr('rowspan')) || 1);
          for (let i = 0; i < ancho; i++) {
            fila.push(texto);
            if (alto > 1) bajando.set(col, { texto, quedan: alto - 1 });
            col++;
          }
        });
      ponerBajando();
      if (fila.some((c) => c)) filas.push(fila);
    });
  if (filas.length === 0) return [];
  const ancho = Math.max(...filas.map((f) => f.length));
  const lineas = filas.map((f) => `| ${Array.from({ length: ancho }, (_, i) => f[i] ?? '').join(' | ')} |`);
  // Una tabla de una sola columna es un recuadro de texto, no un cuadro.
  if (ancho === 1) return filas.map((f) => f[0]).filter(Boolean);
  return [lineas[0], `|${Array(ancho).fill(' --- ').join('|')}|`, ...lineas.slice(1)];
}

export async function wordConCuadros(buffer: Buffer): Promise<string> {
  const mammoth = (await import('mammoth')).default;
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const $ = cheerio.load(html);
  const lineas: string[] = [];

  const recorrer = (nodos: AnyNode[]) => {
    for (const n of nodos) {
      if (n.type !== 'tag') continue;
      const el = n as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === 'table') {
        const md = cuadroAMarkdown($, el);
        if (md.length) lineas.push('', ...md, '');
      } else if (tag === 'ul' || tag === 'ol') {
        $(el)
          .children('li')
          .each((i, li) => {
            const propio = limpiar($(li).clone().children('ul, ol').remove().end().text());
            if (propio) lineas.push(tag === 'ol' ? `${i + 1}. ${propio}` : `- ${propio}`);
            recorrer($(li).children('ul, ol').toArray());
          });
      } else if (/^(p|h[1-6])$/.test(tag)) {
        const t = limpiar($(el).text());
        if (t) lineas.push(t);
      } else {
        recorrer(el.children);
      }
    }
  };
  recorrer($('body').length ? $('body').contents().toArray() : $.root().contents().toArray());
  return lineas.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
