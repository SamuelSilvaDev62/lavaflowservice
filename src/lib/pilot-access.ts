import { z } from "zod";

export const pilotAccessRequestSchema = z.object({
  name: z.string().trim().min(2).max(80),
  shop: z.string().trim().min(2).max(100),
  email: z.string().trim().max(254).email().transform((value) => value.toLowerCase()),
}).strict();

export const pilotAccessDecisionSchema = z.object({ id: z.string().uuid() }).strict();
