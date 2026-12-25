/**
 * Cómo se ven las citas [N] del chat: siempre botones, nunca la marca interna,
 * y las filas largas resumidas. Dibuja el mensaje real. Sin red, sin base y sin IA.
 *
 *   npx tsx scripts/pruebas/citas-en-pantalla.ts
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { marcarCitas, separarCitasAgrupadas, sinMarcas } from '../../src/lib/citations/marcas';
import type { ChatSource } from '../../src/lib/supabase/types';

// tsx compila el JSX con React como variable global.
(globalThis as Record<string, unknown>).React = React;

let fallas = 0;
const ok = (c: unknown, t: string, extra?: unknown) => {
  console.log(`${c ? '✅' : '❌'} ${t}${c || extra === undefined ? '' : ` → ${String(extra).slice(0, 500)}`}`);
  if (!c) fallas++;
};

async function main() {
  const { ChatMessageView } = await import('../../src/components/app/chat/message');
  const { TooltipProvider } = await import('../../src/components/ui/tooltip');
  const fuentes = Array.from({ length: 40 }, (_, i) => ({
    chunk_id: `c${i}`,
    doc_id: `d${i}`,
    doc_title: `Documento ${i + 1}`,
    doc_type: 'opinion',
    doc_number: `Opinión N° 00${i + 1}-2025`,
    snippet: 'texto',
  })) as unknown as ChatSource[];
  const pintar = (content: string) =>
    renderToStaticMarkup(
      React.createElement(TooltipProvider, null, React.createElement(ChatMessageView, { message: { id: 'm', role: 'assistant', content, sources: fuentes }, onCitationClick: () => {} })),
    );
  const botones = (h: string) => (h.match(/class="citation-chip/g) ?? []).length;

  console.log('── Siempre botones ──');
  const casos: [string, string, number][] = [
    ['en el texto', 'El plazo es de diez días [3].', 1],
    ['dentro de una negrita', 'El plazo es **diez días hábiles [3]**.', 1],
    ['dentro de una cursiva', '*Según la opinión [2]*', 1],
    ['en una lista, en negrita y fuera', '- **Regla [1]:** texto [2]', 2],
    ['en un cuadro', '| Caso [1] | Regla |\n|---|---|\n| Bienes | Diez días [4] |', 2],
    ['en un título menor', '#### Plazo [5]\n\ntexto', 1],
    ['en una cita', '> literal [6]', 1],
    ['agrupadas en un corchete', 'Ver [15, 28, 31].', 3],
    ['una que no existe', 'Ver [77].', 1],
  ];
  for (const [que, texto, n] of casos) {
    const h = pintar(texto);
    ok(!h.includes('LEXC') && botones(h) === n, `${que}: ${n} botón(es) y ninguna marca cruda`, h);
  }
  const codigo = pintar('Usa `campo [3]` y [el enlace [4]](https://ejemplo.pe).');
  ok(!codigo.includes('LEXC') && codigo.includes('campo [3]'), 'dentro de un código o un enlace queda [N]', codigo);

  console.log('\n── Filas largas ──');
  const lista = (n: number, sep = ', ') => Array.from({ length: n }, (_, i) => `[${i + 1}]`).join(sep);
  const larga = pintar(`No aparece la UIT de 2027 ${lista(38)}. Además [2].`);
  ok(botones(larga) === 4 && larga.includes('+35 más') && !larga.includes('LEXC'), 'de 38 se ven 3 y el botón «+35 más»', larga);
  ok(botones(pintar(`Texto **en negrita ${lista(12, '')}**.`)) === 3, 'también sin comas y en negrita');
  const seis = pintar(`Seis resoluciones ${lista(6)}.`);
  ok(botones(seis) === 6 && !/más</.test(seis), 'seis seguidas se ven todas');
  const { texto, filas } = marcarCitas(`A ${lista(9)}. B ${lista(8)} y [12].`);
  ok(filas.length === 2 && filas[0].visibles.length + filas[0].resto.length === 9 && filas[1].resto.at(-1) === 12, 'no se pierde ninguna cita', JSON.stringify(filas));
  ok(!/\[\d+\]/.test(texto) && sinMarcas(texto, filas).includes('[1][2][3]'), 'y se puede volver a [N]');
  ok(marcarCitas('[1], [1], [1], [1], [1], [1], [1]').filas.length === 0, 'la misma repetida siete veces no es una fila larga');
  ok(marcarCitas(`${lista(4)}\n${lista(4)}`).filas.length === 0, 'dos renglones no se juntan');
  ok(separarCitasAgrupadas('[15, 28]') === '[15][28]', 'los corchetes agrupados se separan');

  console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
}
void main();
