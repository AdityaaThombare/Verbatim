import { z } from "zod";

/**
 * Single source of truth shared across frontend, serverless endpoint,
 * Gemini structured output extraction, deterministic citation gate, and tests.
 */

export const SlotSchema = z.enum([
  "deliverable",
  "feature",
  "constraint",
  "date",
  "responsibility",
  "definition_of_done",
]);
export type Slot = z.infer<typeof SlotSchema>;

export const StatusSchema = z.enum(["Confirmed", "Unclear", "Missing"]);
export type Status = z.infer<typeof StatusSchema>;

export const PrioritySchema = z.enum(["Blocker", "High", "Clarification"]);
export type Priority = z.infer<typeof PrioritySchema>;

export const LensSchema = z.enum(["strict", "standard", "expanded"]);
export type Lens = z.infer<typeof LensSchema>;

export const SpanSchema = z
  .object({
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
  })
  .refine((s) => s.end > s.start, { message: "span.end must be greater than span.start" });
export type Span = z.infer<typeof SpanSchema>;

export const ReviewItemSchema = z
  .object({
    id: z.string().min(1),
    slot: SlotSchema,
    summary: z.string().min(1),
    status: StatusSchema,
    source_quote: z.string().nullable(),
    span: SpanSchema.nullable(),
    readings: z.array(z.string()).default([]),
    done_test: z.string().min(1).default("To be confirmed"),
    provenance: z.enum(["3pass", "2pass", "1pass", "deterministic", "user"]).optional(),
    downgrade_reason: z.string().optional(),
    pass_sources: z.array(LensSchema).optional(),
    // Two-Turn Client Reply Resolution fields (optional & backward-compatible)
    reply_quote: z.string().nullable().optional(),
    reply_span: SpanSchema.nullable().optional(),
    resolution_note: z.string().optional(),
  })
  .strict();
export type ReviewItem = z.infer<typeof ReviewItemSchema>;

export const EitherOrQuestionSchema = z
  .object({
    id: z.string().min(1),
    priority: PrioritySchema,
    linked_item_id: z.string().min(1),
    prompt: z.string().min(1),
    option_a: z.string().min(1),
    option_b: z.string().min(1),
  })
  .strict();
export type EitherOrQuestion = z.infer<typeof EitherOrQuestionSchema>;

export const AnalysisMetaSchema = z
  .object({
    mode: z.enum(["full", "partial", "fallback"]),
    passes_completed: z.number().int().min(0).max(3),
    model: z.string().min(1),
    latency_ms: z.number().nonnegative(),
    input_tokens: z.number().int().nonnegative().optional(),
    output_tokens: z.number().int().nonnegative().optional(),
    input_hash: z.string().optional(),
    warnings: z.array(z.string()).default([]),
  })
  .strict();
export type AnalysisMeta = z.infer<typeof AnalysisMetaSchema>;

export const AnalysisResponseSchema = z
  .object({
    items: z.array(ReviewItemSchema),
    either_or_questions: z.array(EitherOrQuestionSchema),
    meta: AnalysisMetaSchema,
  })
  .strict();
export type AnalysisResponse = z.infer<typeof AnalysisResponseSchema>;

export const AnalyzeRequestSchema = z
  .object({
    text: z
      .string()
      .transform((v) => v.replace(/\r\n/g, "\n").trim())
      .pipe(
        z
          .string()
          .min(1, "Please paste a project request before reviewing.")
          .max(4000, "Request is too long (maximum 4,000 characters)."),
      ),
    domain: z
      .enum(["general", "branding", "mobile", "copywriting", "video"])
      .optional(),
  })
  .strict();
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

/** Slim per-pass LLM output schema optimized for Gemini structured JSON reliability. */
export const SinglePassItemSchema = z.object({
  slot: SlotSchema,
  summary: z.string().min(1).max(240),
  status: StatusSchema,
  source_quote: z.string().nullable(),
  reading_note: z.string().max(240).optional(),
  done_test: z.string().max(240).nullable().optional(),
});
export type SinglePassItem = z.infer<typeof SinglePassItemSchema>;

export const SinglePassQuestionSchema = z.object({
  priority: PrioritySchema,
  target_quote: z.string().nullable(),
  target_summary: z.string().min(1).max(240),
  prompt: z.string().min(1).max(280),
  option_a: z.string().min(1).max(200),
  option_b: z.string().min(1).max(200),
});
export type SinglePassQuestion = z.infer<typeof SinglePassQuestionSchema>;

export const SinglePassOutputSchema = z.object({
  items: z.array(SinglePassItemSchema).max(30),
  either_or_candidates: z.array(SinglePassQuestionSchema).max(15).default([]),
});
export type SinglePassOutput = z.infer<typeof SinglePassOutputSchema>;

/** JSON Schema passed to Gemini Interactions API response_format. */
export const SINGLE_PASS_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          slot: {
            type: "string",
            enum: [
              "deliverable",
              "feature",
              "constraint",
              "date",
              "responsibility",
              "definition_of_done",
            ],
          },
          summary: {
            type: "string",
            description: "Concise neutral statement of the requirement or gap.",
          },
          status: {
            type: "string",
            enum: ["Confirmed", "Unclear", "Missing"],
          },
          source_quote: {
            type: ["string", "null"],
            description:
              "EXACT verbatim substring copied character-for-character from the client request, or null for Missing items.",
          },
          reading_note: {
            type: "string",
            description: "Short interpretation of how this lens reads the requirement.",
          },
          done_test: {
            type: ["string", "null"],
            description:
              "Verifiable completion check explicitly stated by the client, or null if not provided.",
          },
        },
        required: ["slot", "summary", "status", "source_quote"],
      },
    },
    either_or_candidates: {
      type: "array",
      items: {
        type: "object",
        properties: {
          priority: {
            type: "string",
            enum: ["Blocker", "High", "Clarification"],
          },
          target_quote: { type: ["string", "null"] },
          target_summary: { type: "string" },
          prompt: {
            type: "string",
            description: "Short polite question asking the client to choose between Option A and Option B.",
          },
          option_a: {
            type: "string",
            description: "Simpler/smaller scope option with brief effort impact.",
          },
          option_b: {
            type: "string",
            description: "Larger/richer scope option with brief effort impact.",
          },
        },
        required: ["priority", "target_quote", "target_summary", "prompt", "option_a", "option_b"],
      },
    },
  },
  required: ["items", "either_or_candidates"],
};

export const ReviewItemOverrideSchema = z
  .object({
    summary: z.string().min(1).optional(),
    status: StatusSchema.optional(),
    done_test: z.string().min(1).optional(),
    readings: z.array(z.string()).optional(),
    reply_quote: z.string().nullable().optional(),
    reply_span: SpanSchema.nullable().optional(),
    resolution_note: z.string().optional(),
  })
  .strict();
export type ReviewItemOverride = z.infer<typeof ReviewItemOverrideSchema>;

/** Versioned localStorage draft schema — zero server database, crash-safe reload. */
export const DraftStorageSchema = z.object({
  schemaVersion: z.literal(1),
  rawText: z.string(),
  analysis: AnalysisResponseSchema.nullable(),
  userEdits: z.object({
    briefTitle: z.string().default(""),
    briefNotes: z.string().default(""),
    customItems: z.array(ReviewItemSchema).default([]),
    overrides: z.record(z.string(), ReviewItemOverrideSchema).default({}),
    resolvedQuestionIds: z.array(z.string()).default([]),
    clientReplyText: z.string().default(""),
    domainPack: z
      .enum(["general", "branding", "mobile", "copywriting", "video"])
      .optional(),
  }),
  updatedAt: z.string(),
});
export type DraftStorage = z.infer<typeof DraftStorageSchema>;

export const TBC_LABEL = "To be confirmed" as const;

export const SLOT_LABELS: Record<Slot, string> = {
  deliverable: "Deliverable",
  feature: "Feature",
  constraint: "Constraint",
  date: "Timeline",
  responsibility: "Ownership",
  definition_of_done: "Done Criteria",
};
