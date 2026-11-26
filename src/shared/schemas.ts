import { z } from 'zod';

export const expressionSchema = z.string().trim().min(1).max(2000);
export const roleSchema = z.enum(['estudiante', 'docente']);
export const idSchema = z.uuid();
export const keySchema = z.string().regex(/^[a-z0-9-]{1,64}$/);
export const shareCodeSchema = z.string().regex(/^[2-9A-HJ-NP-Z]{10}$/);
export const exerciseRefSchema = z.union([idSchema, keySchema, shareCodeSchema]);
export const mailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const nameSchema = z.string().trim().min(1).max(120).refine(value => !/[\p{Cc}]/u.test(value), 'El nombre contiene caracteres de control.');
const normalizedPassword = z.string().max(256).transform(value => value.normalize('NFKC'));
export const passwordSchema = normalizedPassword.pipe(z.string().min(10).max(128));
export const suppliedPasswordSchema = normalizedPassword.pipe(z.string().min(1).max(128));
export const registerSchema = z.strictObject({
  nombre: nameSchema, correo: mailSchema, password: passwordSchema, rol: roleSchema, aceptoPrivacidad: z.literal(true),
});
export const loginSchema = z.strictObject({ correo: mailSchema, password: suppliedPasswordSchema });
export const changePasswordSchema = z.strictObject({ actual: suppliedPasswordSchema, nueva: passwordSchema });
export const deleteAccountSchema = z.strictObject({ password: suppliedPasswordSchema });
export const accountSchema = z.strictObject({ nombre: nameSchema.optional(), guardarHistorial: z.boolean().optional() })
  .refine(value => Object.keys(value).length > 0, 'Indica qué deseas actualizar.');
export const emptySchema = z.strictObject({});
export const importSchema = z.strictObject({ claves: z.array(keySchema).max(200) });
export const ownExercisesQuery = z.strictObject({ mios: z.literal('1').optional() });
export const historyQuery = z.strictObject({ limite: z.string().regex(/^\d{1,2}$/).transform(Number).pipe(z.number().int().min(1).max(50)).optional() });
export const gateSchema = z.enum(['NOT', 'AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR']);
const labelSchema = z.string().max(24).refine(value => !/[\p{Cc}]/u.test(value));
const nodeKey = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
export const circuitSchema = z.strictObject({
  nodes: z.array(z.strictObject({
    id: nodeKey, type: z.enum(['INPUT', 'OUTPUT', ...gateSchema.options]),
    x: z.number().finite(), y: z.number().finite(), label: labelSchema, pins: z.number().int().min(0).max(4),
  })).max(200),
  wires: z.array(z.strictObject({
    id: nodeKey, from: nodeKey, to: nodeKey, pin: z.number().int().min(0).max(3),
  })).max(400),
});
export const savedCircuitSchema = z.strictObject({ nombre: nameSchema, definicion: circuitSchema });
export const bitSchema = z.union([z.literal(0), z.literal(1)]);
export const answerSchema = z.union([
  z.strictObject({ texto: expressionSchema }),
  z.strictObject({ salidas: z.array(bitSchema).min(1).max(4096) }),
  z.strictObject({ circuito: circuitSchema }),
]);
export const attemptSchema = z.strictObject({
  respuesta: answerSchema, duracionMs: z.number().int().min(0).max(2_147_483_647),
  pistasUsadas: z.number().int().min(0).max(6), vioSolucion: z.boolean(),
});
export const historyEntrySchema = z.strictObject({
  expresionEntrada: expressionSchema, expresionResultado: expressionSchema,
  operacion: z.enum(['evaluacion', 'simplificacion', 'tabla_verdad', 'diagrama']),
});
export const historySchema = z.strictObject({ operaciones: z.array(historyEntrySchema).min(1).max(20) });
export type HistoryEntry = z.infer<typeof historyEntrySchema>;
export type Answer = z.infer<typeof answerSchema>;
export type UserAccount = { id: string; nombre: string; correo: string; rol: z.infer<typeof roleSchema>; guardarHistorial: boolean };
