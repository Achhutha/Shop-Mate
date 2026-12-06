import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorBox } from '../components/ui';
import { imgUrl, getRecommendations } from '../services/api';
import { useAuth } from '../context/AuthContext';

const Section = ({ title, items, to }) => items?.length > 0 && (
  <section className="mt-12">
    <div className="mb-4 flex items-end justify-between"><h2 className="text-2xl font-bold">{title}</h2>{to && <Link to={to} className="text-sm font-semibold text-brand-600">View all →</Link>}</div>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{items.map((p) => <ProductCard key={p._id} p={p} reason={p.reason} />)}</div>
  </section>
);

export default function Home() {
  const { user } = useAuth();
  const home = useFetch('/products/home');
  const cats = useFetch('/categories');
  const st = useFetch('/settings');
  const [recs, setRecs] = useState([]);
  const banners = st.data?.settings?.banners || [];
  const [i, setI] = useState(0);
  useEffect(() => { if (banners.length < 2) return; const t = setInterval(() => setI((x) => (x + 1) % banners.length), 5000); return () => clearInterval(t); }, [banners.length]);
  useEffect(() => {
    let cancelled = false;
    getRecommendations({ limit: 4 })
      .then((res) => { if (!cancelled) setRecs(res?.products || []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?._id]);
  if (home.loading) return <Spinner />;
  if (home.error) return <ErrorBox msg={home.error} />;
  const b = banners[i % (banners.length || 1)];
  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-900 to-brand-600 text-white">
        {b?.image && <img src={imgUrl(b.image)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="relative px-6 py-16 sm:px-12 sm:py-24">
          <h1 className="max-w-xl text-3xl font-extrabold sm:text-5xl">{b?.title || 'Everything you love, delivered.'}</h1>
          <p className="mt-3 max-w-lg text-brand-100">{b?.subtitle || 'Discover thousands of products at unbeatable prices.'}</p>
          <Link to={b?.link || '/products'} className="btn mt-6 bg-white text-brand-700 hover:bg-brand-50">Shop now</Link>
        </div>
      </div>
      {cats.data?.categories?.length > 0 && (
        <section className="mt-10"><h2 className="mb-4 text-2xl font-bold">Shop by category</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {cats.data.categories.map((c) => <Link key={c._id} to={`/products?category=${c.slug}`} className="card p-4 text-center text-sm font-semibold transition hover:border-brand-500 hover:text-brand-600">{c.name}</Link>)}
          </div></section>
      )}
      <Section title="Recommended For You" items={recs} to="/products" />
      <Section title="Featured products" items={home.data.featured} to="/products" />
      <div className="mt-12 grid gap-4 md:grid-cols-2">
        <Link to="/products?sort=price_asc" className="rounded-xl bg-amber-100 p-8"><div className="text-xl font-bold">Budget picks</div><div className="text-sm text-slate-600">Best deals sorted by lowest price</div></Link>
        <Link to="/products?sort=popular" className="rounded-xl bg-emerald-100 p-8"><div className="text-xl font-bold">Trending now</div><div className="text-sm text-slate-600">What everyone is buying</div></Link>
      </div>
      <Section title="Latest arrivals" items={home.data.latest} to="/products?sort=newest" />
      <Section title="Best sellers" items={home.data.bestSellers} to="/products?sort=popular" />
    </div>
  );
}
