import { z } from 'zod';
import { getVariables } from '../logic/boolean.ts';
import { circuitFromAsts, isGate, isValidLabel, parseExpression, toUniversal } from '../logic/circuit.ts';
import type { Exercise } from '../logic/exercises.ts';
import { specificationFromAst } from '../logic/minimize.ts';
import { expressionSchema, gateSchema } from './schemas.ts';

const label = z.string().min(1).max(24).refine(isValidLabel, 'Usa un nombre de señal válido.');
const plain = (max: number) => z.string().trim().max(max).refine(value => !/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u.test(value), 'El texto contiene caracteres de control.');
const nonempty = (max: number) => plain(max).refine(Boolean, 'Completa este campo.');
export const exerciseDraftSchema = z.strictObject({
  title: nonempty(160), statement: nonempty(2000), topic: nonempty(120),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  kind: z.enum(['expression', 'simplify', 'truth', 'circuit']),
  vars: z.array(z.strictObject({ name: label, desc: plain(400) })).max(8),
  outputs: z.array(z.strictObject({ name: label, expr: expressionSchema })).min(1).max(6),
  start: expressionSchema.optional(),
  dontCare: z.array(z.number().int().min(0).max(255)).max(256).optional(),
  allowedGates: z.array(gateSchema).min(1).max(7).optional(),
  maxGates: z.number().int().min(1).max(100).optional(),
  hints: z.array(nonempty(400)).max(6),
  explanation: plain(2000),
});
export type ExerciseDraft = z.infer<typeof exerciseDraftSchema>;
export type AuthoredExercise = Exercise & { advertencias?: string[] };
export type ExerciseRecord = {
  id: string; clave: string | null; version: number; ejercicio: AuthoredExercise;
  visibilidad: 'privado' | 'enlace'; codigoCompartir: string | null;
};

export function exerciseFromDraft(draft: ExerciseDraft, id: string): AuthoredExercise {
  const refuse = (message: string): never => { throw new Error(message); };
  const variables = draft.vars.map(variable => variable.name);
  if (new Set(variables).size !== variables.length) refuse('Los nombres de las variables deben ser distintos.');
  if (new Set(draft.outputs.map(output => output.name)).size !== draft.outputs.length) refuse('Los nombres de las salidas deben ser distintos.');
  if (draft.kind !== 'circuit' && draft.outputs.length !== 1) refuse('Este tipo de ejercicio admite una sola salida.');
  if (draft.kind !== 'circuit' && (draft.allowedGates || draft.maxGates)) refuse('Elige restricciones de compuertas solo en ejercicios de circuito.');
  if (draft.kind !== 'simplify' && (draft.start || draft.dontCare?.length)) refuse('Usa expresión de partida y condiciones X solo al simplificar.');
  if (draft.allowedGates && new Set(draft.allowedGates).size !== draft.allowedGates.length) refuse('Cada compuerta permitida se indica una sola vez.');

  const outputs = draft.outputs.map(output => ({ name: output.name, ast: parseExpression(output.expr) }));
  const allAsts = draft.start ? [...outputs.map(output => output.ast), parseExpression(draft.start)] : outputs.map(output => output.ast);
  const used = new Set(allAsts.flatMap(ast => [...getVariables(ast)]));
  if (variables.some(variable => !used.has(variable)) || [...used].some(variable => !variables.includes(variable))) {
    refuse('Las variables declaradas deben coincidir con las usadas en las expresiones.');
  }
  if (draft.dontCare?.length) {
    const { on } = specificationFromAst(outputs[0].ast, variables);
    const active = new Set(on);
    if (new Set(draft.dontCare).size !== draft.dontCare.length ||
        draft.dontCare.some(row => row >= 2 ** variables.length || active.has(row))) {
      refuse('Las condiciones X deben ser distintas, estar dentro de la tabla y no solapar los minterms activos.');
    }
    if (draft.start) {
      const { on: original } = specificationFromAst(allAsts.at(-1)!, variables);
      const free = new Set(draft.dontCare);
      if (original.some(row => !free.has(row) && !active.has(row)) ||
          on.some(row => !original.includes(row))) refuse('La expresión de partida debe coincidir con la salida en todas las filas requeridas.');
    }
  } else if (draft.start) {
    const { on: reference } = specificationFromAst(outputs[0].ast, variables);
    const { on: original } = specificationFromAst(allAsts.at(-1)!, variables);
    if (reference.length !== original.length || reference.some((row, index) => row !== original[index])) refuse('La expresión de partida debe ser equivalente a la salida.');
  }

  let advertencias: string[] | undefined;
  if (draft.kind === 'circuit' && (draft.allowedGates || draft.maxGates)) {
    const family = draft.allowedGates?.length === 1 ? draft.allowedGates[0] : undefined;
    if (family === 'NAND' || family === 'NOR') {
      const solution = toUniversal(circuitFromAsts(outputs), family);
      if (draft.maxGates && solution.nodes.filter(node => isGate(node.type)).length > draft.maxGates) {
        refuse('La solución construida con ' + family + ' supera el máximo de compuertas.');
      }
    } else advertencias = ['No se pudo comprobar que el ejercicio sea realizable'];
  }
  return { ...draft, id, unit: 'propio', ...(advertencias ? { advertencias } : {}) };
}
