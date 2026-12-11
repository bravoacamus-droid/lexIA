export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type NormativeDocType =
  | 'ley'
  | 'reglamento'
  | 'directiva'
  | 'opinion'
  | 'pronunciamiento'
  | 'resolucion_tce'
  // Agregados en migración 0019 — operativos / informativos del OECE.
  | 'manual_seace'
  | 'tupa'
  | 'comunicado'
  | 'guia'
  // Agregados en migración 0020 — normativa DGA / OECE / Perú Compras.
  | 'lineamiento'
  | 'codigo_etica'
  | 'resolucion'
  // Agregado en migración 0056 — normas internas de una entidad, que
  // obligan solo dentro de ella y no fijan la regla general.
  | 'directiva_entidad'
  // Agregado en migración 0059 — casos ya resueltos y comprobados
  // contra la norma, para que dejen de deducirse y se puedan buscar.
  | 'criterio_validado'
  // Agregado en migración 0065 — acuerdos de Sala Plena del Tribunal,
  // que fijan el criterio que aplican todas sus salas.
  | 'acuerdo_sala_plena'
  // Agregados en migración 0093 (reunión con César, 27/11/2026): informes
  // de la DSAT que declaran la nulidad de un procedimiento, y dictámenes de
  // supervisión del OECE sobre contratos ya firmados.
  | 'informe_vicio_nulidad'
  | 'dictamen'
  // Agregados en migraciones 0020/0056 y 0078 (documento 11 de César,
  // 30/09/2026): las bases estándar como categoría propia, las preguntas
  // frecuentes separadas de las guías y la nota técnica de la DGPMI.
  | 'bases_estandar'
  | 'preguntas_frecuentes'
  | 'nota_tecnica';

export interface Profile {
  id: string;
  full_name: string | null;
  organization: string | null;
  role: 'user' | 'admin';
  avatar_url: string | null;
  created_at: string;
}

export interface NormativeDocument {
  id: string;
  type: NormativeDocType;
  number: string | null;
  date: string | null;
  title: string;
  summary: string | null;
  source_url: string | null;
  pdf_storage_path: string | null;
  raw_text: string | null;
  metadata: Json;
  ingested_at: string;
}

export interface NormativeChunk {
  id: string;
  document_id: string;
  chunk_index: number;
  content: string;
  embedding: number[] | null;
  metadata: Json;
  created_at: string;
}

export interface ChatConversation {
  id: string;
  user_id: string;
  title: string | null;
  pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatSource {
  chunk_id: string;
  doc_id: string;
  doc_title: string;
  doc_type: NormativeDocType;
  doc_number: string | null;
  snippet: string;
  /**
   * El fragmento viene cortado.
   *
   * Lo marca la ruta del chat cuando manda las fuentes por cabecera:
   * ahí solo caben 16 KB y el texto íntegro de cuarenta fragmentos
   * pesa diez veces más. El cliente pinta el anticipo y pide el
   * texto entero a la base para el cajón lateral.
   */
  parcial?: boolean;
  /**
   * Qué norma es, cuando el documento junta dos: el texto íntegro de El
   * Peruano trae la Ley N° 32069 y su Reglamento en un solo documento,
   * y el modelo citaba como «artículo 44 de la Ley» lo que era del
   * Reglamento. Solo va al prompt.
   */
  parte?: string;
  /**
   * No la leyó el modelo: es de la lista «Otras fuentes de la biblioteca
   * sobre este tema» (lib/ai/fuentes-del-tema.ts, documento 14 de César,
   * 16/10/2026). Va detrás de las demás para no mover la numeración [N].
   * El primer elemento de la lista lleva las expresiones buscadas y el
   * total, para el enlace a la búsqueda avanzada.
   */
  relacionada?: {
    fecha: string | null;
    linea: string | null;
    terminos?: string[];
    total?: number;
  };
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  sources: ChatSource[] | null;
  created_at: string;
}

export interface UserFolder {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  color: string;
  icon: string;
  created_at: string;
}

export interface UserSavedDocument {
  id: string;
  user_id: string;
  document_id: string;
  folder_id: string | null;
  saved_at: string;
}

export interface UserAnnotation {
  id: string;
  user_id: string;
  document_id: string;
  highlighted_text: string;
  position: { start_offset: number; end_offset: number };
  color: 'yellow' | 'green' | 'blue';
  created_at: string;
}

export interface EvaluationItem {
  requisito: string;
  postores: Array<{
    nombre: string;
    status: 'cumple' | 'subsanable' | 'no_cumple';
    detalle: string;
    sustento_normativo?: Array<{
      norma: string;
      articulo?: string;
      doc_id?: string;
    }>;
  }>;
}

export interface EvaluationResult {
  resumen_ejecutivo: string;
  items: EvaluationItem[];
  conclusiones: string;
  postores: string[];
}

export interface Evaluation {
  id: string;
  user_id: string;
  title: string;
  status: 'pending' | 'processing' | 'done' | 'failed';
  bases_file_path: string | null;
  offer_files: Array<{ name: string; path: string }> | null;
  result: EvaluationResult | null;
  created_at: string;
  completed_at: string | null;
  /** En la papelera desde esta fecha; nula si está activa (0095). */
  eliminada_en: string | null;
}

export interface GeneratedDocument {
  id: string;
  user_id: string;
  document_type: string;
  title: string;
  input_data: Record<string, unknown>;
  generated_content: string | null;
  status: 'draft' | 'final';
  created_at: string;
}

type TableDef<R> = {
  Row: R;
  Insert: Partial<R> & Record<string, unknown>;
  Update: Partial<R> & Record<string, unknown>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: TableDef<Profile>;
      normative_documents: TableDef<NormativeDocument>;
      normative_chunks: TableDef<NormativeChunk>;
      chat_conversations: TableDef<ChatConversation>;
      chat_messages: TableDef<ChatMessage>;
      user_folders: TableDef<UserFolder>;
      user_saved_documents: TableDef<UserSavedDocument>;
      user_annotations: TableDef<UserAnnotation>;
      evaluations: TableDef<Evaluation>;
      generated_documents: TableDef<GeneratedDocument>;
    };
    Views: Record<string, never>;
    Functions: {
      hybrid_search: {
        Args: {
          query_text: string;
          query_embedding: number[];
          match_count?: number;
          filter_type?: string | null;
        };
        Returns: Array<{
          chunk_id: string;
          document_id: string;
          content: string;
          doc_title: string;
          doc_type: NormativeDocType;
          doc_number: string | null;
          similarity: number;
        }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
