export class ApiFailure extends Error {
  status: number;
  details?: { campo: string; motivo: string }[];

  constructor(status: number, message: string, details?: { campo: string; motivo: string }[]) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function api<T>(path: string, options: { method?: string; data?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const mutation = method !== 'GET' && method !== 'HEAD';
  const timeout = AbortSignal.timeout(7000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetch('/api' + path, {
      method, credentials: 'same-origin', signal,
      ...(mutation ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(options.data ?? {}) } : {}),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiFailure(0, 'El servicio de cuentas no está disponible.');
  }
  const contentType = response.headers.get('Content-Type');
  if (!contentType?.includes('application/json')) throw new ApiFailure(0, 'El servicio de cuentas no está disponible.');
  const result = await response.json();
  if (!response.ok) throw new ApiFailure(response.status, result.error?.mensaje ?? 'No se pudo completar la solicitud.', result.error?.detalles);
  return result;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'No se pudo completar la solicitud.';
}
