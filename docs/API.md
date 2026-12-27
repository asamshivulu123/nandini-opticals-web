# Nandini Opticals REST API (`/api/v1`)

Base URL: `http://localhost:5000/api/v1`

## Health & SEO

- `GET /health` — Service status & Supabase connectivity check
- `GET /sitemap.xml` — Dynamic XML sitemap including published frames

## Public Endpoints

- `GET /products` — Filterable catalogue (`category`, `brand`, `shape`, `color`, `material`, `minPrice`, `maxPrice`, `minDiscount`, `inStock`, `featured`, `newArrival`, `search`, `sort`, `page`, `limit`)
- `GET /products/:id` — Single published frame by UUID or slug + related products
- `GET /categories` — Active eyewear categories
- `GET /lens-options` — Active lens types & additional coatings
- `GET /reviews` — Approved reviews (`?language=en|te&featured=true`) + rating distribution stats
- `GET /site-settings` — Store business settings, announcement bar, festival banner, policies & homepage sections
- `GET /appointments/slots?date=YYYY-MM-DD` — Slot availability & holiday blocking check

## Authenticated Customer Endpoints (`Authorization: Bearer <token>`)

- `GET /profile`, `PATCH /profile`
- `POST /addresses`, `DELETE /addresses/:id`
- `POST /wishlist/toggle`
- `GET /cart`, `POST /cart/items`, `PATCH /cart/items/:id`, `DELETE /cart/items/:id`
- `POST /prescriptions` — Manual prescription (JSON) or multipart file upload (`JPG`, `JPEG`, `PNG`, `PDF`, max 5MB) to private `prescriptions` bucket
- `GET /prescriptions/:id/signed-url` — Returns 120-second short-lived signed URL for owner or admin
- `POST /order-enquiries` — Server-side price & stock verification, idempotency protection, saves enquiry & generates prefilled WhatsApp URL (`+91 8142772048`)
- `POST /reviews` — Submits review with `status = 'pending'`
- `POST /appointments` — Books slot after checking past date, holiday, and slot capacity
- `POST /contact` — Submits customer contact enquiry

## Admin Endpoints (`Authorization: Bearer <token>` + `role = 'admin'`)

- `GET /admin/dashboard`
- `GET/POST/PATCH/DELETE /admin/products`
- `POST /admin/product-images`, `DELETE /admin/product-images/:id`, `PATCH /admin/product-images/:id/primary`
- `GET/POST/PATCH/DELETE /admin/categories`
- `GET/POST/PATCH /admin/lens-options`, `POST/PATCH /admin/lens-coatings`
- `GET/PATCH /admin/order-enquiries`
- `GET /admin/prescriptions`, `GET /admin/prescriptions/:id/signed-url`
- `GET/PATCH /admin/reviews`
- `GET/PATCH /admin/appointments`, `POST/PATCH /admin/appointment-slots`, `POST/DELETE /admin/appointment-holidays`
- `GET /admin/customers`, `PATCH /admin/customers/:id/review-eligibility`
- `GET/PATCH /admin/contact-enquiries`
- `PATCH /admin/site-settings`, `PATCH /admin/homepage-sections/:sectionKey`, `POST /admin/site-media`
- `GET /admin/audit-logs`
