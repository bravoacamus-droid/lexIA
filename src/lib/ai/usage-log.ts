/**
 * Bitácora de consumo de tokens para medir gasto y calibrar precios.
 *
 * Se llama después de cada invocación a un modelo LLM/embedding. Idempotente
 * por convención (no por ID). La operación es fire-and-forget: si falla,
 * se loguea a consola pero no rompe el endpoint.
 */
import { createClient as createAdmin } from '@supabase/supabase-js';
import { gastoEnCurso, totalDe, type Gasto } from './medidor';
import { costoEnMicros } from './precios';

function adminClient() {
  return createAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

export interface AiUsageInput {
  userId: string | null;
  feature: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs?: number;
  status?: 'ok' | 'error';
  metadata?: Record<string, unknown>;
}

export async function recordAiUsage(input: AiUsageInput): Promise<void> {
  // Ya va en el total de la operación (`medidor.ts`).
  if (gastoEnCurso()) return;
  try {
    const admin = adminClient();
    const inputTokens = input.inputTokens ?? 0;
    const outputTokens = input.outputTokens ?? 0;
    const costMicros = costoEnMicros(input.model, { entrada: inputTokens, salida: outputTokens });
    if (costMicros === null) console.warn(`[ai-usage] ${input.model} no está en la tabla de precios (precios.ts): se guarda sin costo.`);

    await admin.from('ai_usage_log').insert({
      user_id: input.userId,
      feature: input.feature,
      model: input.model,
      provider: 'google',
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      cost_micros: costMicros ?? 0,
      latency_ms: input.latencyMs ?? null,
      status: input.status ?? 'ok',
      metadata: input.metadata ?? {},
    } as never);
  } catch (err) {
    console.error('[ai-usage] insert failed', err);
  }
}

/** Una fila por operación medida: el modelo que más costó, y el reparto en `metadata`. */
export async function guardarGasto(g: Gasto, ms: number, fallo: boolean): Promise<void> {
  try {
    const t = totalDe(g);
    const costoDe = (id: string) => costoEnMicros(id, g.modelos[id]) ?? 0;
    const principal = Object.keys(g.modelos).sort((a, b) => costoDe(b) - costoDe(a))[0];
    if (t.sinPrecio.length) console.warn(`[ai-usage] sin precio en precios.ts: ${t.sinPrecio.join(', ')}`);
    await adminClient().from('ai_usage_log').insert({
      user_id: g.usuario,
      feature: g.operacion,
      model: principal,
      provider: 'google',
      input_tokens: t.entrada,
      output_tokens: t.salida,
      cost_micros: t.micros,
      latency_ms: ms,
      status: fallo ? 'error' : 'ok',
      metadata: { medida: true, ref: g.ref, llamadas: t.llamadas, modelos: g.modelos },
    } as never);
  } catch (err) {
    console.error('[ai-usage] no se guardó el gasto', err);
  }
}
