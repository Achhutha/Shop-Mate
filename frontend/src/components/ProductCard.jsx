import { Link, useNavigate } from 'react-router-dom';
import { FaHeart, FaRegHeart, FaShoppingCart } from 'react-icons/fa';
import { imgUrl, onImgError } from '../services/api';
import { money, discountPct } from '../utils/helpers';
import { useShop } from '../context/ShopContext';
import { Stars } from './ui';

export default function ProductCard({ p }) {
  const { addToCart, toggleWish, inWish } = useShop();
  const nav = useNavigate();
  const off = discountPct(p);
  const wish = async () => { if ((await toggleWish(p)) === 'login') nav('/login'); };
  return (
    <div className="card group flex flex-col overflow-hidden transition hover:shadow-lg">
      <div className="relative aspect-square overflow-hidden bg-slate-50">
        <Link to={`/products/${p.slug}`}><img src={imgUrl(p.images?.[0])} onError={onImgError} alt={p.name} loading="lazy" className="h-full w-full object-contain p-2 transition duration-300 group-hover:scale-105" /></Link>
        {off > 0 && <span className="badge absolute left-2 top-2 bg-red-500 text-white">{off}% OFF</span>}
        <button onClick={wish} aria-label="Wishlist" className="absolute right-2 top-2 rounded-full bg-white p-2 text-red-500 shadow">{inWish(p._id) ? <FaHeart /> : <FaRegHeart />}</button>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <span className="text-xs text-slate-400">{p.category?.name}</span>
        <Link to={`/products/${p.slug}`} className="line-clamp-2 text-sm font-semibold hover:text-brand-600">{p.name}</Link>
        <Stars value={p.ratingAvg} count={p.ratingCount} />
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-base font-bold sm:text-lg">{money(p.finalPrice)}</span>
              {off > 0 && <span className="text-xs text-slate-400 line-through">{money(p.price)}</span>}
            </div>
            <div className={`text-xs ${p.stock > 0 ? (p.stock <= 5 ? 'text-orange-600' : 'text-green-600') : 'text-red-600'}`}>{p.stock > 0 ? (p.stock <= 5 ? `Only ${p.stock} left` : 'In stock') : 'Out of stock'}</div>
          </div>
          <button disabled={p.stock < 1} onClick={() => addToCart(p)} className="btn-primary shrink-0 !p-2.5" aria-label="Add to cart"><FaShoppingCart /></button>
        </div>
      </div>
    </div>
  );
}
