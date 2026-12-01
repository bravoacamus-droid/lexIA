/**
 * Hace `fn` con cada elemento, de a `n` a la vez y en orden de llegada.
 * Con todos juntos, la base corta búsquedas por tiempo, y un PDF grande
 * abierto muchas veces a la vez llena la memoria.
 */
export async function deAPocos<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const salida: R[] = new Array(items.length);
  let siguiente = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (siguiente < items.length) {
        const i = siguiente++;
        salida[i] = await fn(items[i]);
      }
    }),
  );
  return salida;
}
