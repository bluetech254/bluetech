# BlueTech System Test Progress

**Purpose**: Track every component tested across the full system — backend API, client app, admin panel, integrations.  
**Legend**: ✅ Passed | ❌ Failed | ⚠️ Partial | 🔲 Not Tested Yet  
**Last Updated**: —

---

## How to Use This Document

For each test, update the status, fill in the **Result / Notes** column with what you observed (actual response, error message, edge case hit), and add the date. If something fails, describe the failure clearly so it can be fixed and re-tested.

---

## 1. Backend — Auth (`/api/v1/auth`)

| # | Test | Method | Endpoint | Status | Result / Notes | Date |
|---|------|--------|----------|--------|----------------|------|
| 1.1 | Register new user (valid data) | POST | `/api/v1/auth/signup` | 🔲 | | |
| 1.2 | Register — duplicate phone number | POST | `/api/v1/auth/signup` | 🔲 | | |
| 1.3 | Register — invalid phone format | POST | `/api/v1/auth/signup` | 🔲 | | |
| 1.4 | Register with valid referral code | POST | `/api/v1/auth/signup` | 🔲 | | |
| 1.5 | Register with invalid referral code | POST | `/api/v1/auth/signup` | 🔲 | | |
| 1.6 | Verify phone with correct OTP | POST | `/api/v1/auth/verify-phone` | 🔲 | | |
| 1.7 | Verify phone with wrong OTP | POST | `/api/v1/auth/verify-phone` | 🔲 | | |
| 1.8 | Verify phone with expired OTP | POST | `/api/v1/auth/verify-phone` | 🔲 | | |
| 1.9 | Resend OTP code | POST | `/api/v1/auth/resend-code` | 🔲 | | |
| 1.10 | Login — correct credentials | POST | `/api/v1/auth/login` | 🔲 | | |
| 1.11 | Login — wrong password | POST | `/api/v1/auth/login` | 🔲 | | |
| 1.12 | Login — unregistered phone | POST | `/api/v1/auth/login` | 🔲 | | |
| 1.13 | Login — unverified account | POST | `/api/v1/auth/login` | 🔲 | | |
| 1.14 | Forgot password — valid phone | POST | `/api/v1/auth/forgot-password` | 🔲 | | |
| 1.15 | Forgot password — unknown phone | POST | `/api/v1/auth/forgot-password` | 🔲 | | |
| 1.16 | Reset password — correct code | POST | `/api/v1/auth/reset-password` | 🔲 | | |
| 1.17 | Reset password — wrong code | POST | `/api/v1/auth/reset-password` | 🔲 | | |
| 1.18 | Access protected route with valid JWT | GET | (any protected route) | 🔲 | | |
| 1.19 | Access protected route with expired JWT | GET | (any protected route) | 🔲 | | |
| 1.20 | Access protected route with no token | GET | (any protected route) | 🔲 | | |

---

## 2. Backend — Admin Auth (`/api/v1/admin/auth`)

| # | Test | Method | Endpoint | Status | Result / Notes | Date |
|---|------|--------|----------|--------|----------------|------|
| 2.1 | Admin login — correct credentials | POST | `/api/v1/admin/auth/login` | 🔲 | | |
| 2.2 | Admin login — wrong password | POST | `/api/v1/admin/auth/login` | 🔲 | | |
| 2.3 | Get current admin profile | GET | `/api/v1/admin/auth/me` | 🔲 | | |
| 2.4 | Admin logout | POST | `/api/v1/admin/auth/logout` | 🔲 | | |
| 2.5 | Change own password | POST | `/api/v1/admin/auth/change-password` | 🔲 | | |
| 2.6 | Superadmin creates new admin | POST | `/api/v1/admin/auth/create-admin` | 🔲 | | |
| 2.7 | Regular admin tries to create admin (should fail 403) | POST | `/api/v1/admin/auth/create-admin` | 🔲 | | |
| 2.8 | Superadmin deactivates an admin | PUT | `/api/v1/admin/auth/deactivate/{id}` | 🔲 | | |
| 2.9 | Admin tries to deactivate self (should fail) | PUT | `/api/v1/admin/auth/deactivate/{id}` | 🔲 | | |
| 2.10 | List all admins (superadmin only) | GET | `/api/v1/admin/auth/list` | 🔲 | | |
| 2.11 | Toggle user active/inactive | PUT | `/api/v1/admin/auth/users/{id}/toggle-active` | 🔲 | | |

---

## 3. Backend — Products (`/api/v1/products`)

| # | Test | Method | Endpoint | Status | Result / Notes | Date |
|---|------|--------|----------|--------|----------------|------|
| 3.1 | List all products (no filters) | GET | `/api/v1/products` | 🔲 | | |
| 3.2 | Search products by keyword | GET | `/api/v1/products?search=samsung` | 🔲 | | |
| 3.3 | Filter by category | GET | `/api/v1/products?category=phones` | 🔲 | | |
| 3.4 | Filter featured products | GET | `/api/v1/products?featured=true` | 🔲 | | |
| 3.5 | Pagination (limit + offset) | GET | `/api/v1/products?limit=10&offset=10` | 🔲 | | |
| 3.6 | Get product categories | GET | `/api/v1/products/categories` | 🔲 | | |
| 3.7 | Get single product by ID | GET | `/api/v1/products/{id}` | 🔲 | | |
| 3.8 | Get product — invalid UUID | GET | `/api/v1/products/invalid-id` | 🔲 | | |
| 3.9 | Get product — non-existent ID | GET | `/api/v1/products/{fake-uuid}` | 🔲 | | |
| 3.10 | Create product (admin) | POST | `/api/v1/products` | 🔲 | | |
| 3.11 | Create product without admin token (should 401/403) | POST | `/api/v1/products` | 🔲 | | |
| 3.12 | Update product (admin) | PUT | `/api/v1/products/{id}` | 🔲 | | |
| 3.13 | Soft delete product (admin) | DELETE | `/api/v1/products/{id}` | 🔲 | | |

---

## 4. Backend — Orders (`/api/v1/orders`)

| # | Test | Method | Endpoint | Status | Result / Notes | Date |
|---|------|--------|----------|--------|----------------|------|
| 4.1 | Place order as authenticated user | POST | `/api/v1/orders` | 🔲 | | |
| 4.2 | Place order as guest (no auth) | POST | `/api/v1/orders` | 🔲 | | |
| 4.3 | Place order with invalid product ID | POST | `/api/v1/orders` | 🔲 | | |
| 4.4 | Place order exceeding available stock | POST | `/api/v1/orders` | 🔲 | | |
| 4.5 | Place order with invalid delivery zone | POST | `/api/v1/orders` | 🔲 | | |
| 4.6 | Place order with points redemption | POST | `/api/v1/orders` | 🔲 | | |
| 4.7 | Place order with valid referral code | POST | `/api/v1/orders` | 🔲 | | |
| 4.8 | Get own orders (authenticated user) | GET | `/api/v1/orders` | 🔲 | | |
| 4.9 | Get all orders (admin) | GET | `/api/v1/orders` | 🔲 | | |
| 4.10 | Get all orders with status filter (admin) | GET | `/api/v1/orders?status=pending` | 🔲 | | |
| 4.11 | Get single order by ID (owner) | GET | `/api/v1/orders/{id}` | 🔲 | | |
| 4.12 | Get order owned by another user (should 403) | GET | `/api/v1/orders/{id}` | 🔲 | | |
| 4.13 | Track orders by phone (public) | GET | `/api/v1/orders/track/{phone}` | 🔲 | | |
| 4.14 | Update order status: pending → confirmed (admin) | PUT | `/api/v1/orders/{id}/status` | 🔲 | | |
| 4.15 | Update order status: confirmed → processing (admin) | PUT | `/api/v1/orders/{id}/status` | 🔲 | | |
| 4.16 | Update order status: processing → dispatched (admin) | PUT | `/api/v1/orders/{id}/status` | 🔲 | | |
| 4.17 | Update order status: dispatched → delivered (admin) | PUT | `/api/v1/orders/{id}/status` | 🔲 | | |
| 4.18 | Invalid status transition (e.g. pending → delivered) | PUT | `/api/v1/orders/{id}/status` | 🔲 | | |
| 4.19 | Points awarded on delivery | PUT | `/api/v1/orders/{id}/status` (delivered) | 🔲 | | |
| 4.20 | Client cancels own pending order | POST | `/api/v1/orders/{id}/cancel` | 🔲 | | |
| 4.21 | Client cancels order already confirmed (should fail) | POST | `/api/v1/orders/{id}/cancel` | 🔲 | | |
| 4.22 | Admin cancels order | DELETE | `/api/v1/orders/{id}` | 🔲 | | |
| 4.23 | Admin cancels delivered order (should fail) | DELETE | `/api/v1/orders/{id}` | 🔲 | | |

---

## 5. Backend — Repair Bookings (`/api/v1/bookings`)

| # | Test | Method | Endpoint | Status | Result / Notes | Date |
|---|------|--------|----------|--------|----------------|------|
| 5.1 | Create booking (authenticated user) | POST | `/api/v1/bookings` | 🔲 | | |
| 5.2 | Create booking with missing required fields | POST | `/api/v1/bookings` | 🔲 | | |
| 5.3 | Create booking with invalid service ID | POST | `/api/v1/bookings` | 🔲 | | |
| 5.4 | Get own bookings | GET | `/api/v1/bookings` | 🔲 | | |
| 5.5 | Get single booking by ID | GET | `/api/v1/bookings/{id}` | 🔲 | | |
| 5.6 | Track bookings by phone (public) | GET | `/api/v1/bookings/track/{phone}` | 🔲 | | |
| 5.7 | Admin updates booking status | PUT | `/api/v1/bookings/{id}/status` | 🔲 | | |
| 5.8 | SMS sent on booking status change | PUT | `/api/v1/bookings/{id}/status` | 🔲 | | |
| 5.9 | Admin sets final repair cost | PUT | `/api/v1/bookings/{id}/cost` | 🔲 | | |

---

## 6. Backend — Payments (`/api/v1/payments`)

| # | Test | Method | Endpoint | Status | Result / Notes | Date |
|---|------|--------|----------|--------|----------------|------|
| 6.1 | Initiate Paystack order payment | POST | `/api/v1/payments/order/{id}/initiate` | 🔲 | | |
| 6.2 | Initiate payment for non-existent order | POST | `/api/v1/payments/order/{id}/initiate` | 🔲 | | |
| 6.3 | Initiate payment for another user's order (should 403) | POST | `/api/v1/payments/order/{id}/initiate` | 🔲 | | |
| 6.4 | Verify order payment by reference | POST | `/api/v1/payments/order/verify/{ref}` | 🔲 | | |
| 6.5 | Verify with invalid reference | POST | `/api/v1/payments/order/verify/{ref}` | 🔲 | | |
| 6.6 | Get order payment status | GET | `/api/v1/payments/order/{id}/status` | 🔲 | | |
| 6.7 | Record cash payment for order (admin) | POST | `/api/v1/payments/order/{id}/cash` | 🔲 | | |
| 6.8 | Initiate booking commitment payment (20%) | POST | `/api/v1/payments/booking/{id}/commitment/initiate` | 🔲 | | |
| 6.9 | Verify commitment payment | POST | `/api/v1/payments/booking/commitment/verify/{ref}` | 🔲 | | |
| 6.10 | Get commitment payment status | GET | `/api/v1/payments/booking/{id}/commitment/status` | 🔲 | | |
| 6.11 | Admin requests final booking payment link | POST | `/api/v1/payments/booking/{id}/final/request` | 🔲 | | |
| 6.12 | Verify final booking payment | POST | `/api/v1/payments/booking/final/verify/{ref}` | 🔲 | | |
| 6.13 | Get final payment status | GET | `/api/v1/payments/booking/{id}/final/status` | 🔲 | | |
| 6.14 | Record cash for final booking payment (admin) | POST | `/api/v1/payments/booking/{id}/final/cash` | 🔲 | | |
| 6.15 | Paystack webhook — valid HMAC signature | POST | `/api/v1/payments/webhook` | 🔲 | | |
| 6.16 | Paystack webhook — missing signature (should 400) | POST | `/api/v1/payments/webhook` | 🔲 | | |
| 6.17 | Paystack webhook — wrong signature (should 400) | POST | `/api/v1/payments/webhook` | 🔲 | | |
| 6.18 | Rate limit: initiate endpoint >5/min (should 429) | POST | `/api/v1/payments/order/{id}/initiate` | 🔲 | | |

---

## 7. Backend — Loyalty Points (`/api/v1/points`)

| # | Test | Method | Endpoint | Status | Result / Notes | Date |
|---|------|--------|----------|--------|----------------|------|
| 7.1 | Get own points balance + referral code | GET | `/api/v1/points/me` | 🔲 | | |
| 7.2 | Get points history (ledger) | GET | `/api/v1/points/history` | 🔲 | | |
| 7.3 | Redeem points at checkout | POST | `/api/v1/points/redeem` | 🔲 | | |
| 7.4 | Redeem more points than balance (should fail) | POST | `/api/v1/points/redeem` | 🔲 | | |
| 7.5 | Referrer gets 10 pts on signup via referral code | POST | `/api/v1/auth/signup` | 🔲 | | |
| 7.6 | Referrer gets 50 pts when referee places first order | POST | `/api/v1/orders` | 🔲 | | |
| 7.7 | Customer earns 10% of order subtotal on delivery | PUT | `/api/v1/orders/{id}/status` (delivered) | 🔲 | | |
| 7.8 | Admin views user's points + ledger | GET | `/api/v1/points/admin/user/{id}` | 🔲 | | |
| 7.9 | Admin manually awards points to user | POST | `/api/v1/points/admin/award/{id}` | 🔲 | | |

---

## 8. Backend — Repair Services & Devices

| # | Test | Method | Endpoint | Status | Result / Notes | Date |
|---|------|--------|----------|--------|----------------|------|
| 8.1 | List repair services | GET | `/api/v1/repair-services` | 🔲 | | |
| 8.2 | Filter services by category | GET | `/api/v1/repair-services?category=screen` | 🔲 | | |
| 8.3 | Search services | GET | `/api/v1/repair-services?search=battery` | 🔲 | | |
| 8.4 | Get service categories | GET | `/api/v1/repair-services/categories` | 🔲 | | |
| 8.5 | Get single service by ID | GET | `/api/v1/repair-services/{id}` | 🔲 | | |
| 8.6 | Get pricing for service + device combo | GET | `/api/v1/repair-services/{id}/price` | 🔲 | | |
| 8.7 | List device brands | GET | `/api/v1/devices/brands` | 🔲 | | |
| 8.8 | List models for a brand | GET | `/api/v1/devices/brands/{id}/models` | 🔲 | | |
| 8.9 | List device categories | GET | `/api/v1/devices/categories` | 🔲 | | |

---

## 9. Backend — Admin Operations (`/api/v1/admin`)

| # | Test | Method | Endpoint | Status | Result / Notes | Date |
|---|------|--------|----------|--------|----------------|------|
| 9.1 | Get dashboard stats | GET | `/api/v1/admin/dashboard` | 🔲 | | |
| 9.2 | Get all transactions | GET | `/api/v1/admin/transactions` | 🔲 | | |
| 9.3 | Get stock alerts | GET | `/api/v1/admin/stock/alerts` | 🔲 | | |
| 9.4 | Set low-stock threshold | PUT | `/api/v1/admin/stock/{id}/threshold` | 🔲 | | |
| 9.5 | Export orders as CSV | GET | `/api/v1/admin/export/orders` | 🔲 | | |
| 9.6 | Export bookings as CSV | GET | `/api/v1/admin/export/bookings` | 🔲 | | |
| 9.7 | Bulk update order statuses | POST | `/api/v1/admin/orders/bulk-status` | 🔲 | | |
| 9.8 | List all referral relationships | GET | `/api/v1/admin/referrals` | 🔲 | | |
| 9.9 | Get referrals for a specific user | GET | `/api/v1/admin/referrals/user/{id}` | 🔲 | | |
| 9.10 | Get full customer history | GET | `/api/v1/admin/customers/{id}/history` | 🔲 | | |
| 9.11 | Global admin search | GET | `/api/v1/admin/search?q=test` | 🔲 | | |
| 9.12 | Get audit log | GET | `/api/v1/admin/audit-log` | 🔲 | | |
| 9.13 | Admin CRUD — create device brand | POST | `/api/v1/admin/devices/brands` | 🔲 | | |
| 9.14 | Admin CRUD — update device brand | PUT | `/api/v1/admin/devices/brands/{id}` | 🔲 | | |
| 9.15 | Admin CRUD — delete device brand | DELETE | `/api/v1/admin/devices/brands/{id}` | 🔲 | | |
| 9.16 | Admin CRUD — create device model | POST | `/api/v1/admin/devices/models` | 🔲 | | |
| 9.17 | Admin CRUD — upsert pricing rule | POST | `/api/v1/admin/devices/pricing` | 🔲 | | |
| 9.18 | Admin CRUD — delete pricing rule | DELETE | `/api/v1/admin/devices/pricing/{id}` | 🔲 | | |

---

## 10. Backend — Other Endpoints

| # | Test | Method | Endpoint | Status | Result / Notes | Date |
|---|------|--------|----------|--------|----------------|------|
| 10.1 | Health check | GET | `/health` | 🔲 | | |
| 10.2 | Database health check | GET | `/health/db` | 🔲 | | |
| 10.3 | List delivery zones | GET | `/api/v1/delivery-zones` | 🔲 | | |
| 10.4 | Track by phone (orders + bookings) | GET | `/api/v1/track/{phone}` | 🔲 | | |
| 10.5 | Submit contact form | POST | `/api/v1/contact` | 🔲 | | |
| 10.6 | Google Places autocomplete | GET | `/api/v1/places/autocomplete?input=nairobi` | 🔲 | | |
| 10.7 | Analytics endpoints (admin) | GET | `/api/v1/analytics/...` | 🔲 | | |
| 10.8 | Daily ops report (admin) | GET | `/api/v1/daily/...` | 🔲 | | |
| 10.9 | Link tracking | GET | `/api/v1/link-tracking/...` | 🔲 | | |

---

## 11. Client App — Pages & UI Flows

| # | Page / Flow | Status | Result / Notes | Date |
|---|-------------|--------|----------------|------|
| 11.1 | Home page loads — hero, categories, featured products visible | 🔲 | | |
| 11.2 | Product categories grid — click navigates to filtered products | 🔲 | | |
| 11.3 | Featured products carousel renders and scrolls | 🔲 | | |
| 11.4 | Products page — full catalog loads | 🔲 | | |
| 11.5 | Products page — search by keyword | 🔲 | | |
| 11.6 | Products page — filter by category | 🔲 | | |
| 11.7 | Products page — URL param `?category=` pre-filters on load | 🔲 | | |
| 11.8 | Products page — section carousels (Featured, Hot Deals, etc.) visible when no filter | 🔲 | | |
| 11.9 | Product detail page — image gallery, specs, price visible | 🔲 | | |
| 11.10 | Product detail page — add to cart | 🔲 | | |
| 11.11 | Services page — repair services list loads | 🔲 | | |
| 11.12 | Services page — filter by category | 🔲 | | |
| 11.13 | Hot Deals page loads | 🔲 | | |
| 11.14 | Register form — valid submission, OTP SMS received | 🔲 | | |
| 11.15 | Register form — validation errors (bad phone, short password, etc.) | 🔲 | | |
| 11.16 | Register with referral code | 🔲 | | |
| 11.17 | Verify phone page — enter correct OTP | 🔲 | | |
| 11.18 | Verify phone page — wrong OTP shows error | 🔲 | | |
| 11.19 | Verify phone — resend OTP | 🔲 | | |
| 11.20 | Login — correct credentials, JWT stored | 🔲 | | |
| 11.21 | Login — wrong password shows error | 🔲 | | |
| 11.22 | Forgot password — receive reset SMS | 🔲 | | |
| 11.23 | Reset password — set new password with code | 🔲 | | |
| 11.24 | Cart — add product, quantity updates, total correct | 🔲 | | |
| 11.25 | Cart — remove item | 🔲 | | |
| 11.26 | Cart — quantity stepper (+/-) works | 🔲 | | |
| 11.27 | Cart — persists on page refresh (localStorage) | 🔲 | | |
| 11.28 | Cart drawer (slide-in) — opens/closes | 🔲 | | |
| 11.29 | Checkout page — delivery zones load | 🔲 | | |
| 11.30 | Checkout page — Google Places autocomplete works | 🔲 | | |
| 11.31 | Checkout page — points redemption toggle works | 🔲 | | |
| 11.32 | Checkout — place order, redirected to order success page | 🔲 | | |
| 11.33 | Checkout — Paystack payment flow (redirect, return, verify) | 🔲 | | |
| 11.34 | Order success page — shows order details | 🔲 | | |
| 11.35 | Orders page — user sees their order history | 🔲 | | |
| 11.36 | Order detail page — status, items, payment info visible | 🔲 | | |
| 11.37 | Order detail — cancel pending order | 🔲 | | |
| 11.38 | Track order page — search by phone, results shown | 🔲 | | |
| 11.39 | Book repair page — form loads with service + device pickers | 🔲 | | |
| 11.40 | Book repair — submit booking, success page shown | 🔲 | | |
| 11.41 | Book repair — Paystack commitment (20%) payment | 🔲 | | |
| 11.42 | Booking detail page — status and payment info | 🔲 | | |
| 11.43 | Points page — balance, history, referral code shown | 🔲 | | |
| 11.44 | Profile page — user info displayed, can update | 🔲 | | |
| 11.45 | Wishlist — add/remove product, persists | 🔲 | | |
| 11.46 | Search modal — search returns relevant results | 🔲 | | |
| 11.47 | Protected routes redirect to login when unauthenticated | 🔲 | | |
| 11.48 | JWT expiry — user logged out automatically | 🔲 | | |
| 11.49 | Mobile nav / bottom tab bar renders correctly | 🔲 | | |
| 11.50 | Footer links navigate correctly | 🔲 | | |
| 11.51 | Contact page — form submits successfully | 🔲 | | |
| 11.52 | About, Privacy Policy, Terms, FAQ, Returns, Warranty pages load | 🔲 | | |
| 11.53 | Blog page loads | 🔲 | | |
| 11.54 | Careers page loads | 🔲 | | |

---

## 12. Admin Panel — Pages & Operations

| # | Page / Feature | Status | Result / Notes | Date |
|---|----------------|--------|----------------|------|
| 12.1 | Admin login page — correct credentials | 🔲 | | |
| 12.2 | Admin login — wrong credentials shows error | 🔲 | | |
| 12.3 | Dashboard loads — stats (orders, revenue, bookings, users) | 🔲 | | |
| 12.4 | Stock alerts visible on dashboard | 🔲 | | |
| 12.5 | Products list — all products shown | 🔲 | | |
| 12.6 | Create new product — form submits, product appears | 🔲 | | |
| 12.7 | Edit product — changes saved | 🔲 | | |
| 12.8 | Delete (soft) product | 🔲 | | |
| 12.9 | Set low-stock threshold | 🔲 | | |
| 12.10 | Orders list — all orders shown with filters | 🔲 | | |
| 12.11 | Update order status (each step in chain) | 🔲 | | |
| 12.12 | Bulk update order statuses | 🔲 | | |
| 12.13 | Export orders CSV | 🔲 | | |
| 12.14 | Bookings list — all bookings shown | 🔲 | | |
| 12.15 | Update booking status | 🔲 | | |
| 12.16 | Set repair cost on booking | 🔲 | | |
| 12.17 | Request final payment link for booking | 🔲 | | |
| 12.18 | Record cash payment for order | 🔲 | | |
| 12.19 | Record cash payment for booking | 🔲 | | |
| 12.20 | Export bookings CSV | 🔲 | | |
| 12.21 | Customers list — all users shown | 🔲 | | |
| 12.22 | View customer full history (orders, bookings, points) | 🔲 | | |
| 12.23 | Activate / deactivate customer account | 🔲 | | |
| 12.24 | Manually award points to customer | 🔲 | | |
| 12.25 | Referrals list — relationships shown | 🔲 | | |
| 12.26 | Global search across orders/bookings/users | 🔲 | | |
| 12.27 | Audit log — admin actions recorded and visible | 🔲 | | |
| 12.28 | Analytics page loads with charts/data | 🔲 | | |
| 12.29 | Transactions list with filters | 🔲 | | |
| 12.30 | Devices — manage brands (create, edit, delete) | 🔲 | | |
| 12.31 | Devices — manage models | 🔲 | | |
| 12.32 | Devices — manage pricing rules (service + brand + model) | 🔲 | | |
| 12.33 | Create new admin (superadmin only) | 🔲 | | |
| 12.34 | Admin cannot access superadmin-only features | 🔲 | | |
| 12.35 | Admin proxy correctly forwards auth to backend | 🔲 | | |

---

## 13. Integrations & Infrastructure

| # | Test | Status | Result / Notes | Date |
|---|------|--------|----------------|------|
| 13.1 | SMS — OTP delivered via BlessedTexts on signup | 🔲 | | |
| 13.2 | SMS — booking status change triggers SMS | 🔲 | | |
| 13.3 | SMS — password reset code delivered | 🔲 | | |
| 13.4 | Paystack — STK checkout URL generated | 🔲 | | |
| 13.5 | Paystack — callback URL redirects back to client correctly | 🔲 | | |
| 13.6 | Paystack — webhook verified and payment marked paid | 🔲 | | |
| 13.7 | Google Places — autocomplete returns results | 🔲 | | |
| 13.8 | Supabase — anon client respects RLS | 🔲 | | |
| 13.9 | Supabase — service-role client bypasses RLS | 🔲 | | |
| 13.10 | AWS SES — email notification sent (if configured) | 🔲 | | |
| 13.11 | Rate limiter — 429 returned after threshold | 🔲 | | |
| 13.12 | CORS — client origin allowed, random origin blocked | 🔲 | | |
| 13.13 | Request logging middleware — requests logged correctly | 🔲 | | |

---

## 14. Cross-Cutting & Edge Cases

| # | Test | Status | Result / Notes | Date |
|---|------|--------|----------------|------|
| 14.1 | Stock decrements correctly when order is placed | 🔲 | | |
| 14.2 | Stock restored when order is cancelled | 🔲 | | |
| 14.3 | Points not awarded if order is cancelled before delivery | 🔲 | | |
| 14.4 | Duplicate OTP attempts locked out | 🔲 | | |
| 14.5 | SQL injection attempt in search/filter params | 🔲 | | |
| 14.6 | XSS attempt in form fields | 🔲 | | |
| 14.7 | Very large payload to API (should not crash) | 🔲 | | |
| 14.8 | Concurrent orders for same low-stock product | 🔲 | | |
| 14.9 | Client app on mobile viewport (responsive layout) | 🔲 | | |
| 14.10 | Client app on desktop viewport | 🔲 | | |

---

## Summary

| Section | Total | ✅ Passed | ❌ Failed | ⚠️ Partial | 🔲 Pending |
|---------|-------|----------|----------|-----------|-----------|
| 1. Auth | 20 | 0 | 0 | 0 | 20 |
| 2. Admin Auth | 11 | 0 | 0 | 0 | 11 |
| 3. Products | 13 | 0 | 0 | 0 | 13 |
| 4. Orders | 23 | 0 | 0 | 0 | 23 |
| 5. Bookings | 9 | 0 | 0 | 0 | 9 |
| 6. Payments | 18 | 0 | 0 | 0 | 18 |
| 7. Points | 9 | 0 | 0 | 0 | 9 |
| 8. Services & Devices | 9 | 0 | 0 | 0 | 9 |
| 9. Admin Ops | 18 | 0 | 0 | 0 | 18 |
| 10. Other Endpoints | 9 | 0 | 0 | 0 | 9 |
| 11. Client UI | 54 | 0 | 0 | 0 | 54 |
| 12. Admin Panel | 35 | 0 | 0 | 0 | 35 |
| 13. Integrations | 13 | 0 | 0 | 0 | 13 |
| 14. Edge Cases | 10 | 0 | 0 | 0 | 10 |
| **TOTAL** | **251** | **0** | **0** | **0** | **251** |
