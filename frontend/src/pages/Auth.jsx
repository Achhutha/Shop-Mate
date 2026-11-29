import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Logo } from '../components/ui';

const Shell = ({ title, children }) => (
  <div className="mx-auto max-w-md py-6"><div className="card p-6 sm:p-8"><div className="mb-4 flex justify-center"><Logo /></div><h1 className="mb-5 text-center text-xl font-bold">{title}</h1>{children}</div></div>
);
const PasswordInput = ({ value, onChange, placeholder = 'Password', id }) => {
  const [show, setShow] = useState(false);
  return (<div className="relative"><input id={id} type={show ? 'text' : 'password'} className="input pr-10" placeholder={placeholder} value={value} onChange={onChange} required />
    <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-3 text-slate-400" aria-label="Toggle password">{show ? <FaEyeSlash /> : <FaEye />}</button></div>);
};

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ email: '', password: '', remember: true });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const u = await login(f.email, f.password, f.remember);
      toast.success(`Welcome back, ${u.name.split(' ')[0]}!`);
      nav(u.role === 'admin' ? '/admin' : loc.state?.from || '/', { replace: true });
    } catch (er) {
      if (er.response?.data?.needsVerification) { toast.info('Please verify your email'); nav('/verify-otp', { state: { email: f.email } }); }
      else toast.error(errMsg(er));
    } finally { setBusy(false); }
  };
  return (
    <Shell title="Log in to your account">
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Email</label><input type="email" className="input" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><label className="label">Password</label><PasswordInput value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        <div className="flex items-center justify-between text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={f.remember} onChange={(e) => setF({ ...f, remember: e.target.checked })} /> Remember me</label><Link to="/forgot-password" className="text-brand-600">Forgot password?</Link></div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Log in'}</button>
      </form>
      <p className="mt-4 text-center text-sm">New here? <Link to="/register" className="font-semibold text-brand-600">Create an account</Link></p>
    </Shell>
  );
}

export function Register() {
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '', terms: false });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    if (f.password !== f.confirmPassword) return toast.error('Passwords do not match');
    setBusy(true);
    try { await api.post('/auth/register', f); toast.success('OTP sent to your email'); nav('/verify-otp', { state: { email: f.email } }); }
    catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  return (
    <Shell title="Create your account">
      <form onSubmit={submit} className="space-y-3">
        <div><label className="label">Full name</label><input className="input" required value={f.name} onChange={set('name')} /></div>
        <div><label className="label">Email</label><input type="email" className="input" required value={f.email} onChange={set('email')} /></div>
        <div><label className="label">Phone number</label><input type="tel" className="input" required value={f.phone} onChange={set('phone')} /></div>
        <div><label className="label">Password</label><PasswordInput value={f.password} onChange={set('password')} /><p className="mt-1 text-xs text-slate-400">Min 8 characters, with a letter and a number</p></div>
        <div><label className="label">Confirm password</label><PasswordInput value={f.confirmPassword} onChange={set('confirmPassword')} placeholder="Confirm password" /></div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.terms} onChange={set('terms')} /> I agree to the Terms &amp; Conditions and Privacy Policy</label>
        <button className="btn-primary w-full" disabled={busy || !f.terms}>{busy ? 'Creating…' : 'Register'}</button>
      </form>
      <p className="mt-4 text-center text-sm">Already registered? <Link to="/login" className="font-semibold text-brand-600">Log in</Link></p>
    </Shell>
  );
}

const useCooldown = () => {
  const [s, setS] = useState(60);
  useEffect(() => { if (s <= 0) return; const t = setTimeout(() => setS(s - 1), 1000); return () => clearTimeout(t); }, [s]);
  return [s, () => setS(60)];
};

export function VerifyOtp() {
  const loc = useLocation(); const nav = useNavigate();
  const [email, setEmail] = useState(loc.state?.email || '');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [cool, resetCool] = useCooldown();
  const verify = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.post('/auth/verify-otp', { email, otp }); toast.success('Email verified! Please log in'); nav('/login'); }
    catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  const resend = async () => { try { await api.post('/auth/resend-otp', { email }); toast.success('New OTP sent'); resetCool(); } catch (er) { toast.error(errMsg(er)); } };
  return (
    <Shell title="Verify your email">
      <p className="mb-4 text-center text-sm text-slate-500">Enter the 6-digit code sent to your email. It expires in 5 minutes.</p>
      <form onSubmit={verify} className="space-y-4">
        <input type="email" className="input" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input text-center text-2xl tracking-[0.5em]" inputMode="numeric" maxLength={6} placeholder="••••••" required value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
        <button className="btn-primary w-full" disabled={busy || otp.length !== 6}>{busy ? 'Verifying…' : 'Verify'}</button>
      </form>
      <button className="mt-4 w-full text-sm text-brand-600 disabled:text-slate-400" disabled={cool > 0 || !email} onClick={resend}>{cool > 0 ? `Resend OTP in ${cool}s` : 'Resend OTP'}</button>
    </Shell>
  );
}

export function ForgotPassword() {
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ email: '', otp: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [cool, resetCool] = useCooldown();
  const send = async (e) => {
    e?.preventDefault(); setBusy(true);
    try { await api.post('/auth/forgot-password', { email: f.email }); toast.success('If the email is registered, an OTP was sent'); setStep(2); resetCool(); }
    catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  const reset = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.post('/auth/reset-password', f); toast.success('Password reset. Please log in'); nav('/login'); }
    catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  return (
    <Shell title={step === 1 ? 'Forgot password' : 'Reset password'}>
      {step === 1 ? (
        <form onSubmit={send} className="space-y-4"><input type="email" className="input" placeholder="Registered email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <button className="btn-primary w-full" disabled={busy}>Send OTP</button></form>
      ) : (
        <form onSubmit={reset} className="space-y-4">
          <input className="input text-center text-xl tracking-[0.4em]" inputMode="numeric" maxLength={6} placeholder="6-digit OTP" required value={f.otp} onChange={(e) => setF({ ...f, otp: e.target.value.replace(/\D/g, '') })} />
          <PasswordInput value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="New password" />
          <button className="btn-primary w-full" disabled={busy}>Reset password</button>
          <button type="button" className="w-full text-sm text-brand-600 disabled:text-slate-400" disabled={cool > 0} onClick={() => send()}>{cool > 0 ? `Resend in ${cool}s` : 'Resend OTP'}</button>
        </form>)}
      <p className="mt-4 text-center text-sm"><Link to="/login" className="text-brand-600">Back to login</Link></p>
    </Shell>
  );
}
