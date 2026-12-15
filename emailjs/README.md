# "New order" email to the owner (EmailJS)

When a customer clicks **confirm your order** and the order has been **saved** in Supabase,
the pickup page sends the owner an email through [EmailJS](https://www.emailjs.com)
(`components/order-email/order-email.js`). It has the order code, every dish with its
add-ons, quantities and prices, the total, the customer's name, email, phone and
location, and buttons to **reply by email, call, text (SMS) or WhatsApp** the customer.
Hitting **Reply** writes straight to the customer.

- Demo mode or a failed order: no email.
- A failed email never stops the order: the customer still gets the confirmation page,
  and the order is in `admin.html`.
- Free plan: 200 emails a month (check emailjs.com for the current limit).

## Set-up (once, about 10 minutes)

### 1. Account
Sign up at **emailjs.com** (free).

### 2. Connect the owner's Gmail
**Email Services → Add New Service → Gmail → Connect Account**, sign in with the owner's
Gmail (`annannana06@gmail.com`) and allow sending. Click **Create Service**.
Copy the **Service ID** (e.g. `service_ab12cd3`).

### 3. Create the template
**Email Templates → Create New Template**, then fill in:

| Field | Value |
|---|---|
| **Subject** | `{{subject}}` |
| **Content** | click **Edit Content → Code Editor**, delete what's there and paste `{{{message_html}}}` (THREE braces: the email is already built, two braces would show it as code) |
| **To Email** | `annannana06@gmail.com` (the owner; several: separate with commas) |
| **From Name** | `A&A Afrobite` |
| **Reply To** | `{{customer_email}}` |

Leave **From Email** as "Use Default Email Address". Click **Save**, then copy the
**Template ID** (e.g. `template_x9y8z7w`, on the template's **Settings** tab).

The owner's address is set **here**, not in the website, so nobody can use the site to
email anyone else.

Want your own design instead? The template can also use these variables:
`{{order_code}}`, `{{customer_name}}`, `{{first_name}}`, `{{customer_email}}`,
`{{customer_phone}}`, `{{location}}`, `{{item_count}}`, `{{total}}`, `{{items_text}}`,
`{{placed_at}}`, `{{email_link}}`, `{{call_link}}`, `{{sms_link}}`, `{{whatsapp_link}}`,
`{{message_text}}` (the whole email as plain text).

### 4. Public key
**Account → General → Public Key**. Copy it.

### 5. Put the three values in the website
`data/apiConfig.js`:
```js
emailjs: {
  publicKey: "your public key",
  serviceId: "service_…",
  templateId: "template_…",
  waitMs: 3000,
},
```
These three are **public** by design (EmailJS is made to be called from web pages), so
they're safe in the site's code and on GitHub.

### 6. Protect it (recommended)
**Account → Security**:
- **Allowed origins / domains**: add your site's address once it's online (and
  `localhost` while testing), so other sites can't use your EmailJS account.
- Keep the default limits (rate limit) on.

### 7. Test
Place an order on the site. The email arrives within a few seconds; check **Spam** the
first time and mark it "Not spam". EmailJS → **Email History** lists every email sent
or refused.

## Not arriving?
- Open the browser's developer tools (F12) → **Console** on the pickup page and place an
  order: a line starting `Owner email:` says why (for example a wrong ID).
- EmailJS → **Email History** shows refused emails and the reason.
- Gmail service disconnected? Reconnect it under **Email Services**.
