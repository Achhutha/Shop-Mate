import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AICopilot from '../components/AICopilot';
import useFetch from '../hooks/useFetch';

export default function MainLayout() {
  const { data } = useFetch('/settings');
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-800 transition-colors duration-300 dark:bg-dark-bg dark:text-slate-100">
      <Navbar promo={data?.settings?.promoText} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6"><Outlet /></main>
      <Footer s={data?.settings} />
      <AICopilot />
    </div>
  );
}
