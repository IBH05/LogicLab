export type SharedLink = { code: string; title: string };
const storageKey = (userId: string) => 'logiclab.compartidos.v1.' + userId;

export function readSharedLinks(userId: string): SharedLink[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? '[]');
    return Array.isArray(value) ? value.filter(item => typeof item?.code === 'string' && typeof item.title === 'string') : [];
  } catch { return []; }
}

export function rememberSharedLink(userId: string, item: SharedLink) {
  const next = [item, ...readSharedLinks(userId).filter(existing => existing.code !== item.code)].slice(0, 100);
  try { localStorage.setItem(storageKey(userId), JSON.stringify(next)); } catch { /* Almacenamiento deshabilitado. */ }
}
