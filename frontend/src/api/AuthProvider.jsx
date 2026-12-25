import { useEffect, useState } from 'react';
import httpClient from './httpClient';
import { readUser } from './authSession';
import { AuthContext } from './useAuth';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  function restore() {
    setLoading(true);
    setSessionError(false);
    setAttempt((current) => current + 1);
  }

  useEffect(() => {
    let active = true;
    const interceptor = httpClient.interceptors.response.use(
      undefined,
      (error) => {
        const { status, data } = error.response || {};
        if (
          active &&
          ((status === 401 && data?.message === 'Sign in to continue') ||
            (status === 403 && data?.message === 'Account is inactive'))
        )
          setUser(null);
        return Promise.reject(error);
      },
    );
    readUser()
      .then((account) => {
        if (active) setUser(account);
      })
      .catch((error) => {
        if (!active) return;
        setUser(null);
        if (![401, 403].includes(error.response?.status)) setSessionError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      httpClient.interceptors.response.eject(interceptor);
    };
  }, [attempt]);

  async function login(credentials) {
    const { data } = await httpClient.post('/auth/login', credentials);
    setSessionError(false);
    setUser(data.data);
    return data.data;
  }

  async function logout() {
    await httpClient.post('/auth/logout');
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, setUser, loading, sessionError, restore, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
