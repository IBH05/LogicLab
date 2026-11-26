import { z } from 'zod';

export const expressionSchema = z.string().trim().min(1).max(2000);
