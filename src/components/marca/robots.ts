/**
 * Qué robot recibe en cada funcionalidad. Va aparte de `companero.tsx`, que es
 * 'use client': una página del servidor no puede leer una constante de un
 * archivo así, y el 22/12/2026 eso dejó sin abrir Evaluar, Generar y otras
 * tres pantallas. Lo vigila `scripts/pruebas/valores-de-modulos-cliente.ts`.
 */

/**
 * Las seis últimas son los robots que mandó César el 22/12/2026, uno por
 * funcionalidad: «en cada funcionalidad, en la parte de inicio, poner en un
 * lugar estratégico cada uno de los robots». El nombre dice el gesto; qué
 * funcionalidad lo usa está en `ROBOT_DE`.
 */
export type PoseDelCompanero =
  | 'saludo'
  | 'senala'
  | 'mesa'
  | 'lee'
  | 'responde'
  | 'compara'
  | 'revisa'
  | 'redacta'
  | 'entrega';

/** Qué robot recibe en cada funcionalidad. */
export const ROBOT_DE = {
  generarRequerimiento: 'redacta',
  generarEjecucion: 'entrega',
  evaluarRequerimiento: 'revisa',
  evaluarBases: 'lee',
  evaluarOfertas: 'compara',
  consultasYObservaciones: 'responde',
  biblioteca: 'lee',
  tramitesRnp: 'entrega',
} as const satisfies Record<string, PoseDelCompanero>;
