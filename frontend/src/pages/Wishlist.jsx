import { Link } from 'react-router-dom';
import { FaTrash } from 'react-icons/fa';
import { useShop } from '../context/ShopContext';
import { imgUrl, onImgError } from '../services/api';
import { money } from '../utils/helpers';
import { Empty } from '../components/ui';

export default function Wishlist() {
  const { wishlist, toggleWish, addToCart } = useShop();
  if (!wishlist.length) return <Empty><p className="text-lg">Your wishlist is empty.</p><Link to="/products" className="btn-primary mt-4">Browse products</Link></Empty>;
  return (
    <div><h1 className="mb-4 text-2xl font-bold">My wishlist</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {wishlist.map((p) => (
          <div key={p._id} className="card flex gap-3 p-3">
            <img src={imgUrl(p.images?.[0])} onError={onImgError} className="h-24 w-24 rounded-lg object-cover" alt="" />
            <div className="flex flex-1 flex-col"><Link to={`/products/${p.slug}`} className="font-semibold hover:text-brand-600">{p.name}</Link><span className="font-bold">{money(p.finalPrice)}</span>
              <div className="mt-auto flex gap-2 pt-2">
                <button className="btn-primary !px-3 !py-1.5" disabled={p.stock < 1} onClick={async () => { addToCart(p); await toggleWish(p); }}>Move to cart</button>
                <button className="btn-outline !px-3 !py-1.5 text-red-500" onClick={() => toggleWish(p)} aria-label="Remove"><FaTrash /></button></div></div>
          </div>))}
      </div></div>
  );
}
