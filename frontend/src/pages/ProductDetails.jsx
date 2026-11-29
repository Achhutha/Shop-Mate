import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FaShareAlt, FaLink, FaWhatsapp, FaFacebook, FaHeart, FaRegHeart } from 'react-icons/fa';
import api, { errMsg, imgUrl } from '../services/api';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorBox, Stars } from '../components/ui';
import { money, discountPct, dateFmt } from '../utils/helpers';

export default function ProductDetails() {
  const { slug } = useParams();
  const { data, loading, error } = useFetch(`/products/${slug}`);
  const p = data?.product;
  const rv = useFetch(p ? `/products/${p._id}/reviews` : null);
  const { user } = useAuth();
  const { addToCart, toggleWish, inWish } = useShop();
  const nav = useNavigate();
  const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} />;
  const url = `${window.location.origin}/products/${p.slug}`;
  const off = discountPct(p);
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: p.name, text: `Check out ${p.name}`, url }); } catch { /* cancelled */ } }
    else copy();
  };
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast.success('Link copied'); } catch { toast.error('Could not copy link'); } };
  const submit = async (e) => {
    e.preventDefault();
    try { await api.post(`/products/${p._id}/reviews`, { rating, comment }); toast.success('Review submitted'); setComment(''); rv.reload(); }
    catch (er) { toast.error(errMsg(er)); }
  };
  return (
    <div>
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="card aspect-square overflow-hidden"><img src={imgUrl(p.images[img])} alt={p.name} className="h-full w-full object-cover" /></div>
          <div className="mt-3 flex gap-2 overflow-x-auto">{p.images.map((u, i) => <img key={i} src={imgUrl(u)} onClick={() => setImg(i)} className={`h-16 w-16 cursor-pointer rounded-lg border-2 object-cover ${i === img ? 'border-brand-600' : 'border-transparent'}`} />)}</div>
        </div>
        <div>
          <Link to={`/products?category=${p.category?.slug}`} className="text-sm text-brand-600">{p.category?.name}</Link>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{p.name}</h1>
          <div className="mt-2"><Stars value={p.ratingAvg} count={p.ratingCount} /></div>
          <div className="mt-4 flex items-baseline gap-3"><span className="text-3xl font-extrabold">{money(p.finalPrice)}</span>
            {off > 0 && <><span className="text-slate-400 line-through">{money(p.price)}</span><span className="badge bg-red-100 text-red-600">{off}% OFF</span></>}</div>
          <p className={`mt-2 text-sm font-medium ${p.stock > 0 ? 'text-green-600' : 'text-red-600'}`}>{p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</p>
          <p className="mt-4 whitespace-pre-line text-slate-600">{p.description}</p>
          {p.stock > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-lg border bg-white">
                <button className="px-3 py-2" onClick={() => setQty(Math.max(1, qty - 1))}>−</button><span className="w-10 text-center text-sm font-semibold">{qty}</span>
                <button className="px-3 py-2" onClick={() => setQty(Math.min(p.stock, qty + 1))}>+</button></div>
              <button className="btn-outline" onClick={() => addToCart(p, qty)}>Add to cart</button>
              <button className="btn-primary" onClick={() => nav('/checkout', { state: { buyNow: { product: p, qty } } })}>Buy now</button>
            </div>)}
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <button className="btn-outline !py-1.5" onClick={async () => { if ((await toggleWish(p)) === 'login') nav('/login'); }}>{inWish(p._id) ? <FaHeart className="text-red-500" /> : <FaRegHeart />} Wishlist</button>
            <button className="btn-outline !py-1.5" onClick={share}><FaShareAlt /> Share</button>
            <button className="btn-outline !py-1.5" onClick={copy}><FaLink /> Copy link</button>
            <a className="btn-outline !py-1.5 text-green-600" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${p.name} ${url}`)}`}><FaWhatsapp /> WhatsApp</a>
            <a className="btn-outline !py-1.5 text-blue-600" target="_blank" rel="noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}><FaFacebook /> Facebook</a>
          </div>
          {p.specifications?.length > 0 && (
            <table className="mt-6 w-full text-sm"><tbody>{p.specifications.map((s, i) => <tr key={i} className="border-b"><td className="w-1/3 py-2 font-medium text-slate-500">{s.key}</td><td className="py-2">{s.value}</td></tr>)}</tbody></table>)}
        </div>
      </div>
      <section className="mt-12"><h2 className="mb-4 text-xl font-bold">Customer reviews</h2>
        {rv.data?.reviews.length === 0 && <p className="text-sm text-slate-500">No reviews yet.</p>}
        <div className="space-y-3">{rv.data?.reviews.map((r) => (
          <div key={r._id} className="card p-4"><div className="flex items-center justify-between"><span className="font-semibold">{r.user?.name}</span><span className="text-xs text-slate-400">{dateFmt(r.createdAt)}</span></div><Stars value={r.rating} /><p className="mt-1 text-sm text-slate-600">{r.comment}</p></div>))}</div>
        {user ? (
          <form onSubmit={submit} className="card mt-6 max-w-lg space-y-3 p-4"><h3 className="font-semibold">Write a review</h3>
            <p className="text-xs text-slate-500">Only customers with a delivered order of this product can review.</p>
            <select className="input" value={rating} onChange={(e) => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
            <textarea className="input" rows="3" maxLength="1000" placeholder="Share your experience" value={comment} onChange={(e) => setComment(e.target.value)} />
            <button className="btn-primary">Submit review</button></form>
        ) : <p className="mt-4 text-sm"><Link to="/login" className="text-brand-600">Log in</Link> to write a review.</p>}
      </section>
      {data.related.length > 0 && <section className="mt-12"><h2 className="mb-4 text-xl font-bold">Related products</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{data.related.map((r) => <ProductCard key={r._id} p={{ ...r, category: p.category }} />)}</div></section>}
    </div>
  );
}
