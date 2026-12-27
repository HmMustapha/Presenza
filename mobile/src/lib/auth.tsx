import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import { ApiError, api, errorMessage, setToken, setUnauthenticatedHandler, type User } from './api';
import { clearToken, loadToken, saveToken } from './token-store';

type State =
  | { status: 'loading' }
  | { status: 'offline'; message: string }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: User };

interface Auth {
  state: State;
  restore: () => Promise<void>;
  signIn: (user: User, token: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  const forget = useCallback(async () => {
    setToken(null);
    setState({ status: 'signedOut' });
    await clearToken();
  }, []);

  const load = useCallback(async () => {
    const token = await loadToken().catch(() => null);
    if (!token) {
      setState({ status: 'signedOut' });
      return;
    }
    setToken(token);
    try {
      const { user } = await api<{ user: User }>('GET', '/me');
      setState({ status: 'signedIn', user });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'unauthenticated') await forget();
      // A network failure must not sign the user out.
      else setState({ status: 'offline', message: errorMessage(e) });
    }
  }, [forget]);

  useEffect(() => {
    setUnauthenticatedHandler(() => void forget());
    // load only sets state after awaiting the stored token, never synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [forget, load]);

  const restore = () => {
    setState({ status: 'loading' });
    return load();
  };

  const signIn = async (user: User, token: string) => {
    setToken(token);
    await saveToken(token);
    setState({ status: 'signedIn', user });
  };

  const signOut = async () => {
    // Best effort: signing out has to work offline too.
    await api('POST', '/auth/logout').catch(() => {});
    await forget();
  };

  return <AuthContext value={{ state, restore, signIn, signOut }}>{children}</AuthContext>;
}

export function useAuth() {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
