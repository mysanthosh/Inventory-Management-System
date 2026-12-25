import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 minutes

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('ims_token'));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const inactivityTimer = useRef(null);

  const clearSession = useCallback((reason = '') => {
    localStorage.removeItem('ims_token');
    setToken(null);
    setUser(null);
    if (reason) setError(reason);
  }, []);

  const logout = useCallback(async (reason = '') => {
    try {
      if (localStorage.getItem('ims_token')) {
        await api.post('/api/auth/logout');
      }
    } catch {
      // Ignore logout network/401 errors
    } finally {
      clearSession(reason);
    }
  }, [clearSession]);

  // Verify stored token on startup
  useEffect(() => {
    const initAuth = async () => {
      const savedToken = localStorage.getItem('ims_token');
      if (!savedToken) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.get('/api/auth/me');
        setUser(res.data.user);
      } catch (err) {
        clearSession(err.response?.data?.message || '');
      } finally {
        setLoading(false);
      }
    };
    initAuth();
  }, [clearSession]);

  // Global 401/403 interceptor for immediate session revocation handling
  useEffect(() => {
    const interceptorId = api.interceptors.response.use(
      (response) => response,
      (err) => {
        if (err.response && (err.response.status === 401 || err.response.status === 403)) {
          const isLoginCall = err.config?.url?.includes('/api/auth/login');
          if (!isLoginCall && localStorage.getItem('ims_token')) {
            clearSession(err.response.data?.message || 'Your session has expired. Please sign in again.');
          }
        }
        return Promise.reject(err);
      }
    );
    return () => api.interceptors.response.eject(interceptorId);
  }, [clearSession]);

  // 30-minute inactivity timeout tracker
  useEffect(() => {
    if (!token) return;

    const resetTimer = () => {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      inactivityTimer.current = setTimeout(() => {
        logout('You were logged out after 30 minutes of inactivity.');
      }, INACTIVITY_LIMIT_MS);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer));
    resetTimer();

    return () => {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [token, logout]);

  const login = async (email, password) => {
    setError('');
    const res = await api.post('/api/auth/login', { email, password });
    localStorage.setItem('ims_token', res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, error, setError, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
