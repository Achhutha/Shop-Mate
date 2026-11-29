# Shopmate — Full-Stack MERN E-Commerce

A complete e-commerce app: React (Vite) + Tailwind frontend, Express + MongoDB backend, email-OTP verification via Gmail, COD and optional Razorpay payments, and a full admin panel.

## 1. Features
**Customers:** register with email OTP, login (remember me), forgot/reset password via OTP, product search / filter / sort / pagination, product pages with unique slug URLs and sharing (Web Share, copy link, WhatsApp, Facebook), cart (persisted per user), wishlist, coupons, checkout (COD or Razorpay), order history + tracking + cancellation, address book, profile, verified-purchaser reviews.
**Admin:** dashboard (users, products, orders, revenue, pending/delivered, low stock, recent orders, 12-month revenue chart, CSV sales report), product CRUD with multi-image upload, categories, users (search, view orders, block/unblock, deactivate), orders (search/filter, status, shipping note/address, cancel with stock restore), coupons, reviews moderation, store settings (store info, shipping charges, promo text, banners).
**Security:** JWT (Bearer + httpOnly cookie), bcrypt, hashed OTPs (5-min expiry, 5 attempts, 60 s resend cooldown), role-based access, express-validator, Helmet, CORS, rate limiting, NoSQL-injection sanitising, server-side price/stock recalculation, server-verified Razorpay signatures, atomic stock reservation, admins cannot promote anyone (no role-change API exists).

## 2. Tech stack
React 18, Vite, Tailwind 3, React Router 6, Axios, React Icons, React Toastify, Context API · Node, Express 4, Mongoose 8, JWT, bcryptjs, Nodemailer, Multer, express-validator, helmet, express-rate-limit, cookie-parser, cors · MongoDB.

## 3. Structure
```
ecommerce-mern/
├── package.json            root scripts (npm run dev)
├── client/                 React app (src/{components,pages,layouts,context,hooks,services,utils})
└── server/                 config/ middleware/ models/ routes/ services/ scripts/ uploads/ server.js
```
Models: User, Address, Product, Category, Cart, Wishlist, Order, Review, Coupon, OTPVerification (+ Setting).

## 4. Prerequisites (Windows)
- Node.js 18+ (https://nodejs.org, LTS) — check with `node -v`
- MongoDB Community Server (local) **or** a free MongoDB Atlas cluster
- A Gmail account with 2-Step Verification (for OTP emails)

## 5. Installation
```bash
# in the extracted ecommerce-mern folder
npm run install:all
copy server\.env.example server\.env        (PowerShell: Copy-Item server\.env.example server\.env)
copy client\.env.example client\.env
```

## 6. MongoDB
- **Local:** install MongoDB Community, make sure the service is running. Keep `MONGO_URI=mongodb://127.0.0.1:27017/shopmate`.
- **Atlas:** create a free cluster → Database Access: add a user → Network Access: allow your IP → Connect → Drivers → copy the string into `MONGO_URI` (replace `<password>`, and add `/shopmate` before the `?`).

## 7. Gmail App Password (for OTP email)
1. Go to https://myaccount.google.com/security and turn on **2-Step Verification**.
2. Open https://myaccount.google.com/apppasswords (search "App passwords" in your account if the link is hidden).
3. Name it "Shopmate" → **Create**. Google shows a 16-character password.
4. In `server/.env` set `EMAIL_USER=yourname@gmail.com` and `EMAIL_APP_PASSWORD=` the 16 characters (spaces optional).
5. Restart the server. Credentials stay in the backend only; they are never sent to the browser.

> In development, if `EMAIL_USER`/`EMAIL_APP_PASSWORD` are empty the OTP is printed in the **server console** instead, so you can test without Gmail. In production, missing SMTP settings return a clear error.

## 8. Environment variables (`server/.env`)
`PORT, CLIENT_URL, MONGO_URI, JWT_SECRET, JWT_EXPIRES, EMAIL_USER, EMAIL_APP_PASSWORD, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PHONE, ADMIN_PASSWORD, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET`.
Generate a JWT secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
Razorpay (optional): create test keys at https://dashboard.razorpay.com (Test Mode → API Keys). Leave blank to disable; COD keeps working.

## 9. Database initialisation & admin
```bash
npm run seed          # categories, 14 sample products, coupon WELCOME10, banners
npm run seed:admin    # creates the first admin from ADMIN_* in server/.env
```
Change `ADMIN_PASSWORD` before running; never ship default credentials to production.

## 10. Run
```bash
npm run dev
```
Frontend http://localhost:5173 · Backend http://localhost:5000 (health: /api/health) · Admin login http://localhost:5173/admin/login

Production: `npm run build`, serve `client/dist` from a static host, set `NODE_ENV=production`, `CLIENT_URL` to your site, `VITE_API_URL` to your API URL (then CORS/cookies need HTTPS).

## 11. API overview (prefix `/api`)
| Area | Endpoints |
|---|---|
| Auth | POST `/auth/register`, `/auth/verify-otp`, `/auth/resend-otp`, `/auth/login`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`; GET `/auth/me` |
| Public | GET `/settings`, `/categories`, `/products` (q, category, min, max, sort, page), `/products/home`, `/products/:idOrSlug`, `/products/:id/reviews`; POST `/orders/preview`, `/coupons/validate` |
| User 🔒 | PUT `/users/profile`, `/users/password`; CRUD `/users/addresses`; GET/PUT `/users/cart`; GET `/users/wishlist`, POST `/users/wishlist/:productId` (toggle); POST `/products/:id/reviews` |
| Orders 🔒 | POST `/orders`, `/orders/:id/verify-payment`, `/orders/:id/cancel`; GET `/orders/mine`, `/orders/:id` |
| Admin 🔒👑 | `/admin/stats`, `/admin/reports/sales.csv`, `/admin/upload`, CRUD `/admin/products`, `/admin/categories`, `/admin/coupons`; `/admin/users` (+ PATCH `/:id/block`), `/admin/orders` (PUT status), `/admin/reviews`, PUT `/admin/settings` |

## 12. Troubleshooting
- **`MongooseServerSelectionError`** – MongoDB isn't running / wrong `MONGO_URI` / Atlas IP not allowed.
- **"JWT_SECRET missing"** – you didn't copy `.env.example` to `.env`.
- **No OTP email** – use an *App Password* (not your login password), 2-Step Verification must be on; check Spam; read the server console for the error.
- **Port in use** – change `PORT` in `server/.env` and the proxy target in `client/vite.config.js`.
- **Images not showing** – uploaded images live in `server/uploads/`; keep the backend running. Seed images use picsum.photos (internet required).
- **Razorpay "not configured"** – set both test keys and restart the server.
- **PowerShell blocks npm** – run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## 13. Sample workflows
**User:** Register → enter OTP → log in → browse/search → add to cart → checkout (use coupon `WELCOME10` on ₹500+) → place COD order → track in *My Orders*. After the admin marks it *Delivered*, open the product and leave a review.
**Admin:** `/admin/login` → dashboard → add category → add product with images → open *Orders* → *Manage* → set Confirmed → Shipped (add tracking note) → Delivered → export CSV report.
