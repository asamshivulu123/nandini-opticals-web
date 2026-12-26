# Database Schema (`supabase/migrations/`)

All tables reside in `public` with UUID primary keys, timestamps, foreign keys, and Row Level Security (RLS).

## Tables

1. `profiles` — Linked to `auth.users`. Stores customer/admin metadata, `role` (`customer` | `admin`), and `is_review_eligible`. Trigger prevents client-side role escalation.
2. `categories` — Eyewear collections (`Men's Frames`, `Women's Frames`, `Kids' Frames`, `Sunglasses`) in English & Telugu.
3. `brands` — Optical brands.
4. `products` — Frame catalogue with unique `sku`, `slug`, shape, colour, material, JSONB `dimensions`, price check constraints, stock check constraint (`>= 0`), and publish/featured/new-arrival flags.
5. `product_images` — Multi-angle product photos stored in public `product-images` bucket.
6. `lens_options` — Admin-configurable lens types with `compatible_usages` and `additional_price`.
7. `lens_coatings` — Optional lens coatings with `additional_price`.
8. `prescriptions` — Private customer prescriptions (`manual`, `uploaded`, `store_test`) referencing files in private `prescriptions` bucket.
9. `carts` & `cart_items` — Persistent customer cart configurations.
10. `order_enquiries` & `order_enquiry_items` — WhatsApp order enquiries with `idempotency_key` and internal admin status (`new`, `contacted`, `confirmed`, `cancelled`).
11. `reviews` — Moderated customer reviews (`pending`, `approved`, `rejected`, `hidden`).
12. `appointment_slots`, `appointments`, & `appointment_holidays` — Eye test scheduling with double-booking prevention.
13. `addresses` — Customer delivery addresses.
14. `site_settings` & `homepage_sections` — Admin-editable store settings, announcement bar, hero, About Us, and policy pages.
15. `contact_enquiries` — Contact page submissions.
16. `admin_audit_logs` — Audit trail of administrative changes.
17. `wishlists` — Customer saved frames.
