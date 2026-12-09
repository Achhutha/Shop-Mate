import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Lenis from 'lenis';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AICopilot from '../components/AICopilot';
import FlyToCartOverlay from '../components/FlyToCartOverlay';
import OpeningCurtain from '../components/OpeningCurtain';
import WaterScrollGauge from '../components/WaterScrollGauge';
import useFetch from '../hooks/useFetch';

export default function MainLayout() {
  const { data } = useFetch('/settings');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReducedMotion) return undefined;

    const lenis = new Lenis({
      autoRaf: true,
      duration: 1.15,
      smoothWheel: true,
      allowNestedScroll: true,
    });

    return () => {
      lenis.destroy();
    };
  }, []);

  return (
    <div className="relative flex min-h-screen flex-col bg-[#070814] text-cyan-100 transition-colors duration-300">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-70"
        style={{
          background:
            'radial-gradient(circle at 15% 15%, rgba(34, 211, 238, 0.08) 0%, transparent 45%), radial-gradient(circle at 85% 25%, rgba(139, 92, 246, 0.1) 0%, transparent 45%), radial-gradient(circle at 50% 85%, rgba(217, 70, 239, 0.06) 0%, transparent 50%)',
        }}
      />
      <OpeningCurtain />
      <WaterScrollGauge />
      <Navbar promo={data?.settings?.promoText} />
      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-6"><Outlet /></main>
      <Footer s={data?.settings} />
      <AICopilot />
      <FlyToCartOverlay />
    </div>
  );
}
