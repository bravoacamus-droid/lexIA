/** La operación que se está midiendo, en el servidor (ver `medidor.ts`). */
import { AsyncLocalStorage } from 'node:async_hooks';
import { guardarEn, type Gasto } from './medidor';

// Uno solo para todo el proceso: cada ruta se compila aparte.
const CLAVE = Symbol.for('a-lexia.almacen-de-gasto');
const g = globalThis as { [CLAVE]?: AsyncLocalStorage<Gasto> };
const enCurso = (g[CLAVE] ??= new AsyncLocalStorage<Gasto>());
guardarEn(enCurso);

export const medirEn = <T>(gasto: Gasto, hacer: () => Promise<T>): Promise<T> => enCurso.run(gasto, hacer);
