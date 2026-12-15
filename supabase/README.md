# Menu, orders and admin backend (Supabase)

**The database is the menu.** Every page reads dishes, add-ons, prices, availability,
photos and reviews from Supabase (`components/catalog-store`), and staff change them on
**`admin.html`**. `data/catalog.js` is only used to load a whole menu at once (first
set-up, or switching to a real restaurant's menu: see below).


When a customer clicks **confirm your order**, `scripts/pages/pickup-contact.js` sends
the order to the **place-order** Edge Function. The function checks it, cleans it,
prices it from the menu in the database and saves it. It replies with an order code
like `AFB-7K3Q9`.

```
browser ──POST {requestId, contact, items:[{productId, quantity, selectedAddOnIds}]}──► place-order
place-order: 1 check · 2 clean · 3 verify against menu · 4 price · 5 order code · 6 save (all or nothing)
place-order ──► orders, order_items, order_item_addons
browser ◄── { orderCode, totalCents, currency, itemCount, phoneLast4 }
```

The browser never sends prices: the function looks every price up in the database.

A second function, **quote-cart**, is a price check that saves nothing. The customize-meal,
checkout and pickup pages show their own estimate at once, then send the cart to
quote-cart ~0.3 s after the last change and show the server's numbers instead
(`components/cart-quote`). Both functions use the same pricing code (`functions/_shared`),
so the cart pages and the order always agree.

## Files

| File | What it is |
|---|---|
| `migrations/…_create_tables.sql` | Menu + order tables, Row Level Security, staff view `order_overview` |
| `migrations/…_place_order.sql` | `place_order()`: saves one order in a single transaction |
| `migrations/…_grant_service_role.sql` | Lets the functions read the menu and save orders |
| `migrations/…_menu_content_and_admins.sql` | Menu text/photos/reviews, the `admins` list, admin rules, `save_dish()`, photo storage |
| `seed.sql` | First menu load: adds what's missing, never overwrites admin changes. **Generated** |
| `menu-replace.sql` | Replaces the WHOLE menu with `data/catalog.js`. **Generated**, see below |
| `functions/place-order/index.ts` | Places an order (steps 1–6) |
| `functions/place-order/order-code.ts` | Step 5: the `AFB-XXXXX` code |
| `functions/quote-cart/index.ts` | Price check for the cart pages (saves nothing) |
| `functions/_shared/validate.ts`, `clean.ts` | Steps 1–2 (both functions) |
| `functions/_shared/pricing.ts`, `menu.ts` | Steps 3–4: menu lookup and pricing (both functions) |
| `functions/_shared/http.ts`, `settings.ts` | CORS + JSON replies; currency and shipping |
| `functions/*/…_test.ts` | Tests |
| `config.toml` | CLI settings (the function needs no log-in token) |
| `../data/apiConfig.js` | Database address + public key, the functions' addresses |
| `../admin.html`, `../scripts/pages/admin.js`, `../data/adminConfig.js` | The admin page and its text |
| `../components/cart-quote/` | Website side of quote-cart (estimate, then server numbers) |
| `../scripts/tools/build-menu-seed.js` | `data/catalog.js` → `seed.sql` (or `--replace` → `menu-replace.sql`) |

## First-time setup

1. Create a free account at supabase.com and a project (keep the database password
   in a password manager).
2. Get the CLI and log in. (`npm install -g supabase` does NOT work: Supabase doesn't
   support a global npm install.) On Windows, either:
   - **No install:** put `npx supabase@latest` in front of every command, e.g.
     `npx supabase@latest login` (answer `y` the first time it asks to download), or
   - **Install with Scoop** (PowerShell), then use plain `supabase`:
     ```
     Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
     Invoke-RestMethod -Uri https://get.scoop.sh | Invoke-Expression
     scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
     scoop install supabase
     supabase login
     ```
3. From the project folder (`AA-afrobite`), link to your project. The project ref is
   in the dashboard URL: `supabase.com/dashboard/project/<ref>`.
   ```
   supabase link --project-ref <ref>
   ```
4. Create the tables and load the menu:
   ```
   node scripts/tools/build-menu-seed.js
   supabase db push --remote --include-seed
   ```
   (`--remote` matters: without it, CLI v3 targets a local Docker database.)
   (Or paste the two migration files, then `seed.sql`, into the dashboard's SQL Editor.)
5. Deploy the functions:
   ```
   supabase functions deploy place-order quote-cart --no-verify-jwt --use-api
   ```
   (`--use-api` bundles on Supabase's servers, so Docker isn't needed.)
6. Copy the functions' URLs (Dashboard → Edge Functions) into `data/apiConfig.js` →
   `placeOrderUrl` and `quoteCartUrl`. Until then the site runs in **demo mode**:
   nothing is saved and the code starts with `DEMO-`.
7. When the site is online, allow only your site to call the function:
   ```
   supabase secrets set ALLOWED_ORIGINS=https://your-site.com
   ```

## Admins (admin.html)

The admin page is **not linked** from the site and is hidden from search engines. Its
address is your site's address + `/admin.html`. Anyone can open it, but it does nothing
without logging in, and only accounts on the **admins list** can change anything: the
database checks every change itself, so the page can't be tricked into allowing more.

**Add an admin** (once per person):
1. Dashboard → **Authentication → Users → Add user → Create new user**. Enter their
   email and a temporary password, tick **Auto Confirm User**.
2. Dashboard → **SQL Editor**:
   ```sql
   insert into admins (user_id, email)
   select id, email from auth.users where email = 'their@email.com';
   ```
3. Send them the admin page address. They can change their password with
   "Forgot your password?".

**Remove an admin:** `delete from admins where email = 'their@email.com';`
(and delete the user under Authentication → Users).

**One-time settings** (Dashboard → Authentication):
- **Sign In / Providers → Email:** turn **off** "Allow new users to sign up". Only you
  create accounts. (Even if it's on, new accounts aren't admins, so they can't change
  anything.)
- **URL Configuration:** set **Site URL** to your site, and add
  `https://your-site.com/admin.html` (and `http://localhost:…/admin.html` if you test
  locally) to **Redirect URLs**, so "Forgot your password?" emails bring people back
  to the admin page.

**What admins can do:**
- **Orders:** pickup check (order code + last 4 phone digits), list orders by status and
  day, change the status (new → preparing → ready → collected, or cancelled). The list
  refreshes every minute. Admins can only change the *status* of an order, never its
  dishes or prices.
- **Dishes:** change the price and the Available switch right in the list (saved at
  once); **Edit** for everything else: name, descriptions, photos (uploaded to the
  `menu-photos` storage), category, tags, ingredients, featured, menu position and the
  add-ons offered; add and delete dishes.
- **Add-ons:** price, Available, name, description, photo; add and delete.

Changes reach the site within a minute (each browser keeps the menu for 60 s). Past
orders never change: each order keeps a copy of the names and prices it was placed with.

## Switching to a real restaurant's menu

For a few changes, use the admin page. To load a whole new menu at once:
1. Replace the dishes, add-ons and reviews in `data/catalog.js` (same layout; give each
   dish a short permanent ID like `waakye-special`). Photos can stay out: add them later
   on the admin page.
2. Check it: `node data/validateCatalog.js`
3. Build the replacement file: `node scripts/tools/build-menu-seed.js --replace`
4. Load it (this **replaces the whole menu**, including changes made on the admin page,
   and deletes dishes and add-ons that aren't in the file; orders are not touched):
   ```
   supabase db query --remote --file supabase/menu-replace.sql
   ```
   (or paste `menu-replace.sql` into the SQL Editor).

## SQL for staff (optional)

Dashboard → SQL Editor:

```sql
-- today's orders
select * from order_overview where created_at::date = current_date order by created_at;

-- pickup check: the code AND the last 4 digits of the phone must match
select * from order_overview where order_code = 'AFB-7K3Q9' and phone_last4 = '4567';

-- (the admin page does all of this; these are for the SQL Editor)
-- change the status: new → preparing → ready → collected (or cancelled)
update orders set status = 'ready' where order_code = 'AFB-7K3Q9';
```

## Tests

```
node --test supabase/functions/place-order/place_order_test.ts supabase/functions/_shared/quote_test.ts   # Node 23.6+
deno test supabase/functions/                                      # or with Deno
```
