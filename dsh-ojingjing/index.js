import z from '@deepseek-ai/schemastery'

// DSH owns validation and persistence. Only the skin preference is editable.
export const Config = z.object({
  appearance: z.union(['deep', 'dawn', 'system']).default('deep').volatile(),
})

export function apply() {}
