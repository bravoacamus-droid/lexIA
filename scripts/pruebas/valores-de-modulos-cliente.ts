/**
 * Una página del servidor no puede leer un VALOR (constante o función) de un
 * archivo con 'use client': Next lo cambia por una referencia y la pantalla
 * cae en producción. Ni los tipos ni la compilación lo avisan. El 22/12/2026
 * `ROBOT_DE` vivía en `companero.tsx` y dejó sin abrir la pantalla de Evaluar.
 *
 * Recorre lo que cargan las páginas del servidor y revisa cada importación.
 * Solo se admiten componentes (Mayúscula inicial y minúsculas), hooks no.
 * Sin base ni red. Uso: npx tsx scripts/pruebas/valores-de-modulos-cliente.ts
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const RAIZ = join(process.cwd(), 'src');
const listar = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? listar(p) : /\.tsx?$/.test(n) ? [p] : []; });
const texto = new Map<string, string>();
const leer = (f: string) => texto.get(f) ?? (texto.set(f, readFileSync(f, 'utf8')), texto.get(f)!);
const esCliente = (f: string) => /^(?:\s|\/\*[\s\S]*?\*\/|\/\/.*)*['"]use client['"]/.test(leer(f));
const resolver = (de: string, a: string) => {
  const base = a.startsWith('@/') ? join(RAIZ, a.slice(2)) : a.startsWith('.') ? join(dirname(de), a) : null;
  return base && [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')].find((p) => existsSync(p));
};

const pendientes = listar(join(RAIZ, 'app')).filter((f) => /(?:page|layout|route|template|not-found|loading)\.tsx?$/.test(f) && !esCliente(f));
const vistos = new Set(pendientes);
const malos: string[] = [];
let revisadas = 0;
while (pendientes.length) {
  const f = pendientes.pop()!;
  for (const m of leer(f).matchAll(/^(?:import|export)\s+(type\s+)?([^'";]*?)\s*from\s+['"]([^'"]+)['"]/gm)) {
    const destino = m[1] ? null : resolver(f, m[3]);
    if (!destino) continue;
    if (!esCliente(destino)) {
      if (!vistos.has(destino)) { vistos.add(destino); pendientes.push(destino); }
      continue;
    }
    for (const n of (/\{([^}]*)\}/.exec(m[2])?.[1] ?? '').split(',').map((x) => x.trim()).filter((x) => x && !x.startsWith('type '))) {
      const nombre = n.split(/\s+as\s+/)[0];
      revisadas++;
      const esTipo = new RegExp(`export\\s+(?:interface|type)\\s+${nombre}\\b`).test(leer(destino));
      if (!esTipo && !/^[A-Z][A-Za-z0-9]*[a-z]/.test(nombre)) malos.push(`${relative(process.cwd(), f)} ← ${nombre}`);
    }
  }
}
console.log(`${vistos.size} archivos del servidor, ${revisadas} importaciones de archivos del navegador`);
console.log(malos.length ? `❌ valores leídos de un archivo 'use client':\n   ${malos.join('\n   ')}` : "✅ ninguna página del servidor lee valores de un archivo 'use client'");
process.exit(malos.length ? 1 : 0);
