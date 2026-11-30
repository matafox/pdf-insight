import { z } from "zod";
import { analysisSchema } from "./schema";

const entrySchema = z.object({
  id: z.string(),
  savedAt: z.string(),
  result: analysisSchema,
  ocrPages: z.array(z.number().int().positive()).default([]),
  unreadablePages: z.array(z.number().int().positive()),
});

const historySchema = z.object({
  enabled: z.boolean(),
  entries: z.array(entrySchema).max(5),
});

export type History = z.infer<typeof historySchema>;
export const EMPTY_HISTORY: History = { enabled: false, entries: [] };
const historyKey = "pdf-insight.history.v1";

export function readHistory(): History {
  try {
    const item = localStorage.getItem(historyKey);
    if (!item) return EMPTY_HISTORY;
    const parsed = historySchema.safeParse(JSON.parse(item));
    return parsed.success ? parsed.data : EMPTY_HISTORY;
  } catch {
    return EMPTY_HISTORY;
  }
}

export function writeHistory(history: History) {
  try {
    if (history.enabled)
      localStorage.setItem(historyKey, JSON.stringify(history));
    else localStorage.removeItem(historyKey);
    return true;
  } catch {
    return false;
  }
}
