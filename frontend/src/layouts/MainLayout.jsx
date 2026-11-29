import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import useFetch from '../hooks/useFetch';

export default function MainLayout() {
  const { data } = useFetch('/settings');
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar promo={data?.settings?.promoText} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6"><Outlet /></main>
      <Footer s={data?.settings} />
    </div>
  );
}
