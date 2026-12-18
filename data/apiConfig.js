/* ==================================================================
   apiConfig.js – Where the website reads the menu and sends orders
   ------------------------------------------------------------------
   Classic script: exposes window.API_CONFIG. Loaded on EVERY page, before
   components/catalog-store.

   supabaseUrl + publishableKey: where the menu is read from (and the
   admin page's log-in). The publishable key is PUBLIC by design: the
   database rules only let it read the menu. Never put the secret /
   service_role key here.

   placeOrderUrl: the address of the place-order Edge Function, shown in
   the Supabase dashboard (Edge Functions -> place-order), e.g.
     "https://abcdefghijklm.supabase.co/functions/v1/place-order"
   This address is public and safe to commit; the database key stays
   on Supabase's servers.

   quoteCartUrl: the quote-cart Edge Function (price check, saves nothing).
   The cart pages show their own estimate at once, then the server's
   numbers about quoteDelayMs after the last change. Left empty: estimates only.

   emailjs: sends the owner a "New order" email (components/order-email)
   after an order is saved. All three values come from emailjs.com and are
   PUBLIC by design. The owner's address is set in the EmailJS template,
   not here. Any of them empty: no email. Set-up: emailjs/README.md.

   placeOrderUrl left EMPTY: the site runs in DEMO MODE: nothing is saved, and the
   confirmation page shows a "DEMO-" code. Use it to try the pages
   before the backend is set up.
   ================================================================== */

window.API_CONFIG = {
  supabaseUrl: "https://wefbdwkhfdtwknluhuhl.supabase.co",
  publishableKey: "sb_publishable_LvDkjyY6dYdv7Nc1Sh01pg_IjtbAuZb",
  currency: "USD",
  menuTimeoutMs: 6000, // give up loading the menu after 6 s (the last saved copy is used)

  // MENU PHOTOS: the database stores only a photo's FILE NAME, e.g.
  // "product_akara_01.jpg"; the file itself lives in this folder.
  // Name files <product|add-on>_<dish-name>_<01, 02…>.jpg. A full address
  // (photos uploaded on admin.html, or any https://… link) is used as it is.
  imageFolder: "assets/images/",

  placeOrderUrl: "https://wefbdwkhfdtwknluhuhl.supabase.co/functions/v1/place-order",
  quoteCartUrl: "https://wefbdwkhfdtwknluhuhl.supabase.co/functions/v1/quote-cart",
  quoteDelayMs: 300, // wait this long after the last click before checking prices
  timeoutMs: 15000,  // give up waiting after 15 seconds

  emailjs: {
    publicKey: "ERiOwFWFNb3e9OaCm",  // EmailJS -> Account -> General -> Public Key
    serviceId: "service_75rx2rd",  // EmailJS -> Email Services -> your Gmail service -> Service ID
    templateId: "template_y5ebo0h", // EmailJS -> Email Templates -> the "New order" template -> Template ID
    waitMs: 3000,   // the confirmation page opens after the email is sent, or after this long
  },
};

/** Stored photo value -> address to show: "x.jpg" -> "assets/images/x.jpg"; paths and links unchanged. */
window.API_CONFIG.imageSrc = function (value) {
  const v = value == null ? "" : String(value).trim();
  if (!v || /[/:\\]/.test(v)) return v;
  return (window.API_CONFIG.imageFolder || "") + v;
};
