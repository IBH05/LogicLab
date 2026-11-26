const guestKey = 'logiclab.progress.v1';
const accountKey = (id: string) => 'logiclab.progress.cuenta.v1.' + id;

export const PROGRESS_CHANGED = 'logiclab-progress-updated';
export type CloudProgress = { resueltos: string[]; intentosTotal: number; intentosCorrectos: number; ultimaActividad: string | null };

export function loadProgress(id?: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(id ? accountKey(id) : guestKey) ?? '[]');
    return Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
  } catch { return []; }
}

export function saveProgress(keys: string[], id?: string) {
  try { localStorage.setItem(id ? accountKey(id) : guestKey, JSON.stringify([...new Set(keys)])); }
  catch { /* Almacenamiento deshabilitado. */ }
}

const decisionKey = (id: string) => 'logiclab.importacion.v1.' + id;
export function importDecided(id: string) {
  try { return !!localStorage.getItem(decisionKey(id)); }
  catch { return false; }
}
export function saveImportDecision(id: string) {
  try { localStorage.setItem(decisionKey(id), 'decidido'); }
  catch { /* Almacenamiento deshabilitado. */ }
}
export function clearAccountCache(id: string) {
  for (const key of [accountKey(id), decisionKey(id), 'logiclab.compartidos.v1.' + id]) {
    try { localStorage.removeItem(key); } catch { /* Almacenamiento deshabilitado. */ }
  }
}
