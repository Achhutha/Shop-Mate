import { Trash2, ShoppingCart, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useShop } from '../context/ShopContext';
import { useTheme } from '../context/ThemeContext';
import { imgUrl, onImgError } from '../services/api';
import { money } from '../utils/helpers';
import { Empty } from '../components/ui';
import { HomeActionButton } from '../components/home/HomeActionButton';
import { CommandPanel } from '../components/CommandHUD';

export default function Wishlist() {
  const { wishlist, toggleWish, addToCart } = useShop();
  const { isDark } = useTheme();

  if (!wishlist.length) {
    return (
      <div className="pb-28">
        <Empty>
          <p className={`text-lg font-semibold ${isDark ? 'text-violet-200' : 'text-indigo-800'}`}>
            Your wishlist vault is empty.
          </p>
          <div className="mt-4 flex justify-center">
            <HomeActionButton to="/products" shape="angledRight" variant="cyan" isDark={isDark}>
              <span>← Back to Showroom</span>
            </HomeActionButton>
          </div>
        </Empty>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={`text-2xl font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          Saved Vault ({wishlist.length})
        </h1>
        <HomeActionButton to="/products" shape="angledLeft" variant="violet" size="xs" isDark={isDark}>
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>← Back to Showroom</span>
        </HomeActionButton>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {wishlist.map((p) => (
          <CommandPanel key={p._id} variant="violet" small isDark={isDark} innerClassName="flex gap-3 p-3.5">
            <img
              src={imgUrl(p.images?.[0])}
              onError={onImgError}
              className="h-24 w-24 shrink-0 rounded-lg border border-cyan-400/20 object-contain p-1"
              alt={p.name}
            />
            <div className="flex min-w-0 flex-1 flex-col">
              <Link
                to={`/products/${p.slug}`}
                className={`truncate font-bold ${isDark ? 'text-cyan-100 hover:text-cyan-300' : 'text-indigo-950 hover:text-indigo-600'}`}
              >
                {p.name}
              </Link>
              <span className={`mt-1 font-extrabold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                {money(p.finalPrice)}
              </span>
              <div className="mt-auto flex flex-wrap gap-2 pt-2">
                <HomeActionButton
                  type="button"
                  shape="skewTrigger"
                  variant="cyan"
                  size="xs"
                  isDark={isDark}
                  disabled={p.stock < 1}
                  onClick={async () => {
                    addToCart(p);
                    await toggleWish(p);
                  }}
                >
                  <ShoppingCart className="h-3 w-3" />
                  <span>Deploy to Cart</span>
                </HomeActionButton>
                <HomeActionButton
                  type="button"
                  shape="skewTrigger"
                  variant="rose"
                  size="xs"
                  isDark={isDark}
                  onClick={() => toggleWish(p)}
                  ariaLabel="Eject Item"
                >
                  <Trash2 className="h-3 w-3" />
                </HomeActionButton>
              </div>
            </div>
          </CommandPanel>
        ))}
      </div>
    </div>
  );
}
