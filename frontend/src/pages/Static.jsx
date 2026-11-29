import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import useFetch from '../hooks/useFetch';

export const About = () => (
  <div className="mx-auto max-w-3xl space-y-4 py-6">
    <h1 className="text-3xl font-bold">About Shopmate</h1>
    <p className="text-slate-600">Shopmate is a modern online store built to make shopping simple, secure and enjoyable. We curate quality products across electronics, fashion, home, beauty, fitness and books, and deliver them to your door.</p>
    <div className="grid gap-4 sm:grid-cols-3">{[['Quality first', 'Every product is checked before listing.'], ['Secure checkout', 'Server-verified prices and payments.'], ['Fast support', 'Real people, quick replies.']].map(([t, d]) => <div key={t} className="card p-4"><h3 className="font-semibold">{t}</h3><p className="mt-1 text-sm text-slate-500">{d}</p></div>)}</div>
  </div>
);

export const Contact = () => {
  const { data } = useFetch('/settings');
  const s = data?.settings;
  const [f, setF] = useState({ name: '', email: '', message: '' });
  const submit = (e) => {
    e.preventDefault();
    window.location.href = `mailto:${s?.email || ''}?subject=${encodeURIComponent('Message from ' + f.name)}&body=${encodeURIComponent(f.message + '\n\n' + f.email)}`;
    toast.info('Opening your email app…');
  };
  return (
    <div className="mx-auto grid max-w-4xl gap-8 py-6 md:grid-cols-2">
      <div><h1 className="text-3xl font-bold">Contact us</h1><ul className="mt-4 space-y-2 text-slate-600"><li>📧 {s?.email}</li><li>📞 {s?.phone}</li><li>📍 {s?.address}</li></ul></div>
      <form onSubmit={submit} className="card space-y-3 p-5">
        <input className="input" placeholder="Your name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input type="email" className="input" placeholder="Your email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <textarea className="input" rows="4" placeholder="Message" required value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
        <button className="btn-primary w-full">Send message</button>
      </form>
    </div>
  );
};

export const NotFound = () => (<div className="py-24 text-center"><h1 className="text-5xl font-extrabold text-brand-600">404</h1><p className="mt-2 text-slate-500">Page not found.</p><Link to="/" className="btn-primary mt-6">Go home</Link></div>);
