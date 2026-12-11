import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import AdminLayout from './layouts/AdminLayout';
import { Protected } from './components/ui';
import Home from './pages/Home';
import Products from './pages/Products';
import ProductDetails from './pages/ProductDetails';
import { Login, Register, VerifyOtp, ForgotPassword } from './pages/Auth';
import { Contact, NotFound } from './pages/Static';
import Showroom from './pages/Showroom';
import Cart from './pages/Cart';
import Wishlist from './pages/Wishlist';
import Checkout from './pages/Checkout';
import { Orders, OrderDetails, OrderConfirmation } from './pages/Orders';
import { Profile, Addresses, UserDashboard } from './pages/Account';
import AdminLogin from './pages/admin/AdminLogin';
import AdminDashboard from './pages/admin/AdminDashboard';
import { AdminProducts, ProductForm } from './pages/admin/AdminProducts';
import { AdminCategories, AdminCoupons, AdminReviews } from './pages/admin/AdminSimple';
import { AdminUsers, AdminOrders } from './pages/admin/AdminPeople';
import AdminSettings from './pages/admin/AdminSettings';

export default function App() {
  const P = (el) => <Protected>{el}</Protected>;
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:slug" element={<ProductDetails />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ForgotPassword />} />
        <Route path="/showroom" element={<Showroom />} />
        <Route path="/about" element={<Navigate to="/showroom" replace />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/wishlist" element={P(<Wishlist />)} />
        <Route path="/checkout" element={P(<Checkout />)} />
        <Route path="/order-confirmation/:id" element={P(<OrderConfirmation />)} />
        <Route path="/orders" element={P(<Orders />)} />
        <Route path="/orders/:id" element={P(<OrderDetails />)} />
        <Route path="/dashboard" element={P(<UserDashboard />)} />
        <Route path="/profile" element={P(<Profile />)} />
        <Route path="/profile/edit" element={P(<Profile />)} />
        <Route path="/addresses" element={P(<Addresses />)} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<Protected admin><AdminLayout /></Protected>}>
        <Route index element={<AdminDashboard />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="products/new" element={<ProductForm />} />
        <Route path="products/:id/edit" element={<ProductForm />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="coupons" element={<AdminCoupons />} />
        <Route path="reviews" element={<AdminReviews />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>
    </Routes>
  );
}
