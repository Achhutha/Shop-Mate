import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const Ctx = createContext();
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const has = localStorage.getItem('token') || sessionStorage.getItem('token');
    if (!has) { setLoading(false); return; }
    api.get('/auth/me').then((r) => setUser(r.data.user))
      .catch(() => { localStorage.removeItem('token'); sessionStorage.removeItem('token'); })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password, remember) => {
    const { data } = await api.post('/auth/login', { email, password, remember });
    localStorage.removeItem('token'); sessionStorage.removeItem('token');
    (remember ? localStorage : sessionStorage).setItem('token', data.token);
    setUser(data.user);
    return data.user;
  };
  const logout = async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    localStorage.removeItem('token'); sessionStorage.removeItem('token');
    setUser(null);
  };
  return <Ctx.Provider value={{ user, setUser, loading, login, logout }}>{children}</Ctx.Provider>;
}
