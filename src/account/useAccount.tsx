import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiFailure } from './client';
import type { UserAccount } from '../shared/schemas';

type AccountState = {
  user: UserAccount | null;
  status: 'loading' | 'guest' | 'ready' | 'offline';
  setAccount: (account: UserAccount | null) => void;
  refresh: () => Promise<void>;
};

const AccountContext = createContext<AccountState | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [status, setStatus] = useState<AccountState['status']>('loading');
  const setAccount = useCallback((account: UserAccount | null) => {
    setUser(account);
    setStatus(account ? 'ready' : 'guest');
  }, []);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const account = await api<UserAccount>('/auth/yo', { signal });
      if (!signal?.aborted) setAccount(account);
    } catch (error) {
      if (signal?.aborted) return;
      if (error instanceof ApiFailure && error.status === 401) setAccount(null);
      else setStatus('offline');
    }
  }, [setAccount]);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  return <AccountContext.Provider value={{ user, status, setAccount, refresh }}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const state = useContext(AccountContext);
  if (!state) throw new Error('Falta el contexto de cuenta.');
  return state;
}
