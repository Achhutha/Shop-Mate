import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';
import { errMsg } from '../../services/api';
import { Logo } from '../../components/ui';

export default function AdminLogin() {
  const { user, login, logout } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const u = await login(f.email, f.password, false);
      if (u.role !== 'admin') { await logout(); toast.error('This account is not an administrator'); } else nav('/admin');
    } catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900 p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-8"><div className="flex justify-center"><Logo /></div><h1 className="text-center font-bold">Administrator login</h1>
        <input type="email" className="input" placeholder="Admin email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <input type="password" className="input" placeholder="Password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Log in'}</button></form>
    </div>
  );
}
