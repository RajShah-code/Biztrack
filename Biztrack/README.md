# 📦 BizTrack — Smart Seller Dashboard

> A complete business management dashboard for SMB owners to manage **products**, **customers**, **billing**, and **PDF invoices** — all synced to your Google Drive.

![BizTrack](infrastructure.png)

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| **🔐 Google Sign-In** | One-click authentication using your Google account — no passwords to remember |
| **☁️ Google Drive Storage** | All data is stored in your own Google Drive `appDataFolder` — private, synced, always accessible |
| **📦 Product Catalog** | Add, edit, and manage products with name, size/variant, and pricing |
| **👥 Customer Directory** | Full customer management with name, location, phone (10-digit validated), and email |
| **🧾 Smart Billing** | Create detailed bills — pick a customer, add products, auto-calculated totals |
| **📄 PDF Invoices** | Download professional PDF invoices with your firm name, logo, and itemized breakdown |
| **🖼️ Logo Upload** | Upload a PNG business logo that appears on every generated PDF |
| **📊 Dashboard** | At-a-glance stats — total products, customers, bills, revenue, and recent activity |
| **🎨 Theme Toggle** | Switch between dark and light mode (persists across sessions) |
| **📱 Responsive Design** | Works on desktop, tablet, and mobile devices |
| **📞 Phone Validation** | All phone number fields enforce exactly 10 digits |

---

## 🗂️ Project Structure

```
Biztrack/
├── index.html              # Landing / marketing page
├── login.html              # Google Sign-In page
├── signup.html             # Google Sign-Up page (same OAuth flow)
├── dashboard.html          # Main dashboard with stats & recent bills
├── products.html           # Product catalog (CRUD)
├── customers.html          # Customer directory (CRUD + billing history)
├── billing.html            # Bill creation with typeahead & PDF download
├── settings.html           # Account settings (firm name, logo, theme, delete)
├── privacy-policy.html     # Privacy policy
├── terms.html              # Terms of service
├── infrastructure.png      # App favicon / icon
├── manifest.json           # PWA manifest
├── robots.txt              # SEO robots config
├── ads.txt                 # Ads declarations
├── README.md
│
├── css/
│   ├── landing.css         # Styles for the landing page (index.html)
│   ├── auth.css            # Styles for login & signup pages
│   ├── legal.css           # Styles for privacy policy & terms pages
│   └── shared.css          # Shared styles for all protected pages
│                            (sidebar, topbar, cards, tables, modals, etc.)
│
└── js/
    ├── storage.js          # Data layer — Google Drive API + local cache
    ├── auth.js             # Authentication — Google OAuth via GIS
    └── ui.js               # UI utilities — Toast, Modal, Sidebar, Theme,
                             Typeahead, formatting helpers
```

---

## 🏗️ Architecture

### Authentication Flow

```
User clicks "Sign in with Google"
         │
         ▼
┌─────────────────────────┐
│  Google Identity         │
│  Services (GIS)          │
│  OAuth 2.0 popup         │
└──────────┬──────────────┘
           │ access_token
           ▼
┌─────────────────────────┐
│  auth.js                 │
│  • Fetches Google profile│
│    (name, email, picture)│
│  • Stores session in     │
│    localStorage          │
│  • Calls syncFromDrive() │
└──────────┬──────────────┘
           │
           ▼
    Redirect to dashboard
```

### Data Storage Flow

```
┌─────────────────┐      ┌──────────────────┐
│  Page actions     │─────▶│  storage.js       │
│  (add product,    │      │  • Cache read/    │
│   create bill,    │      │    write (fast)   │
│   edit customer)  │      │  • Drive write    │
└─────────────────┘      │    (persistent)   │
                          └────────┬─────────┘
                                   │
                    ┌──────────────▼──────────────┐
                    │  Google Drive appDataFolder  │
                    │                              │
                    │  biztrack_products.json       │
                    │  biztrack_customers.json      │
                    │  biztrack_bills.json          │
                    │  biztrack_settings.json       │
                    │  (firm name, logo, prefs)     │
                    └──────────────────────────────┘
```

**How it works:**
1. On login, `syncFromDrive()` pulls all JSON files from Drive into `sessionStorage` (local cache)
2. All reads (`getProducts()`, `getCustomers()`, etc.) hit the local cache — instant
3. All writes (`addProduct()`, `addBill()`, etc.) update the cache AND fire an async write to Google Drive
4. Session info (access token, user profile) lives in `localStorage`
5. Theme preference lives in `localStorage` (local-only)

---

## 📄 Pages — Detailed Breakdown

### `index.html` — Landing Page
- Public marketing page with hero section, feature highlights, "How it works" steps
- CTA buttons link to signup/login
- If the user is already logged in, the hero CTA changes to "Go to Dashboard"
- Includes Google Analytics tracking
- SEO optimized with meta tags, Open Graph, and sitemap hints

### `login.html` — Login
- Styled "Sign in with Google" button with the official Google logo
- After successful OAuth, shows a loading spinner and redirects to dashboard
- If already logged in, auto-redirects to dashboard (`Auth.redirectIfAuthed()`)

### `signup.html` — Sign Up
- Same Google OAuth flow as login (first sign-in automatically creates the account)
- "Sign up with Google" button branding
- Data is initialized as empty on first login (no pre-existing data)

### `dashboard.html` — Dashboard
- **Stats grid**: Products count, Customers count, Bills count, Total Revenue
- **Recent Bills table**: Last 8 bills with bill number, customer, date, items, and amount
- **Quick Links**: Cards linking to Products, Customers, and Billing pages
- Shows personalized welcome message with the user's first name

### `products.html` — Product Catalog
- **Table view**: Sortable list of all products with name, size/variant, price, and date added
- **Search**: Real-time filtering by product name or size
- **Add/Edit Modal**: Form with product name (required), size/variant (optional), and price (required)
- **Delete**: Confirmation modal before deletion

### `customers.html` — Customer Directory
- **List View**: Table of all customers with name, location, phone, and bill count
- **Search**: Real-time filtering by name, location, or phone
- **Detail View**: Click "View" to see:
  - Customer info panel (name, location, phone, email, member since)
  - Full billing history with PDF download per bill
  - Edit button and "New Bill" shortcut
- **Add/Edit Modal**: Customer name (required), location, phone (10-digit validated), email
- **Phone Validation**: If phone is provided, it must be exactly 10 digits or save is blocked

### `billing.html` — Create Bill
- **Bill Header**: Auto-generated bill number (`BILL-YYYYMMDD-XXXX`), date picker
- **Customer Selection**: Typeahead search with keyboard navigation (arrow keys + Enter)
- **Quick Add Customer**: Inline form to add a new customer without leaving the billing page (with 10-digit phone validation)
- **Item Rows**: Each row has:
  - Product name (typeahead from product catalog)
  - Size/variant (auto-populated or dropdown if multiple sizes exist)
  - Unit price (auto-filled from product, editable)
  - Quantity
  - Row total (auto-calculated)
- **Bill Summary**: Live sidebar showing all items, unit breakdowns, and grand total
- **Submit Bill**: Saves to storage and enables PDF download
- **PDF Generation**: Uses `jsPDF` + `jsPDF-AutoTable` to create a professional A4 invoice with:
  - Purple branded header with "BizTrack" branding
  - Bill number and date
  - Seller block (firm name + optional logo)
  - Customer block (name, location, phone)
  - Itemized table with striped rows
  - Grand total highlight
  - Footer with thank-you message

### `settings.html` — Account Settings
- **Profile Info**: Displays name, email, and member since date (from Google profile)
- **Firm/Business Name**: Editable text field — this name appears on all PDF invoices
- **Business Logo**: Upload a PNG (max 200KB) that appears on all PDF invoices
- **Appearance**: Toggle dark/light theme
- **Data Summary**: Shows current counts of products, customers, and bills
- **Danger Zone**: Delete account with 2-step confirmation — removes all data from Google Drive

---

## 🔧 JavaScript Modules

### `js/storage.js` — Data Layer

| Function | Description |
|----------|-------------|
| `syncFromDrive()` | Loads all data from Google Drive `appDataFolder` into local cache |
| `isSynced()` | Returns `true` if Drive data has been loaded |
| `getProducts() / setProducts()` | Read / write product array (cache + Drive) |
| `addProduct(product)` | Add a product with auto-generated ID and timestamp |
| `updateProduct(id, data)` | Merge updates into an existing product |
| `deleteProduct(id)` | Remove a product by ID |
| `getCustomers() / setCustomers()` | Read / write customer array |
| `addCustomer(customer)` | Add a customer with auto-generated ID, timestamp, and empty `billIds` |
| `updateCustomer(id, data)` | Merge updates into an existing customer |
| `deleteCustomer(id)` | Remove a customer |
| `findCustomerById(id)` | Find a single customer by ID |
| `getBills() / setBills()` | Read / write bills array |
| `addBill(bill)` | Add a bill and link it to the customer's `billIds` |
| `getBillsByCustomer(id)` | Get all bills for a specific customer |
| `updateBill(id, data) / deleteBill(id)` | Update or delete a bill |
| `getSettings() / setSettings() / updateSettings()` | Read / write / merge settings (firm name, logo) |
| `getTheme() / setTheme()` | Theme preference (localStorage only) |
| `getStats()` | Returns `{ products, customers, bills, revenue }` counts |
| `deleteAllDriveData()` | Deletes all JSON files from Drive `appDataFolder` |
| `genId()` | Generates unique IDs using timestamp + random string |

### `js/auth.js` — Authentication

| Function | Description |
|----------|-------------|
| `initGoogleAuth(onSuccess)` | Initializes the Google Identity Services token client |
| `signIn()` | Opens the Google OAuth consent popup |
| `logout()` | Revokes the Google token, clears session, redirects to landing |
| `guard()` | Redirects to login if not authenticated (call on every protected page) |
| `redirectIfAuthed()` | Redirects to dashboard if already logged in (call on login/signup) |
| `isLoggedIn()` | Returns `true` if a session exists |
| `getUser() / getSession()` | Returns the current session object |
| `ensureSync()` | Ensures Drive data is synced (calls `syncFromDrive()` if needed) |
| `updateUser(data)` | Updates user settings in Drive and session |
| `updateSession(data)` | Updates session in localStorage (+ persists logo to Drive) |
| `deleteAccount()` | Deletes all data from Drive (async) |

### `js/ui.js` — UI Utilities

| Module/Function | Description |
|-----------------|-------------|
| `Toast.success/error/warning/info(msg)` | Animated toast notifications |
| `Modal.open(id) / Modal.close(id)` | Open/close modal overlays |
| `Modal.confirm(title, msg, onYes)` | Confirmation dialog with Cancel/Confirm buttons |
| `Sidebar.init()` | Initializes hamburger toggle for mobile sidebar |
| `Theme.init() / Theme.toggle()` | Theme management (dark/light mode) |
| `initSidebarUser()` | Populates sidebar with user name, role, and Google profile picture |
| `guardPageshow()` | Handles bfcache — re-validates session when page is restored |
| `initTypeahead(input, opts)` | Reusable typeahead dropdown with keyboard navigation |
| `formatCurrency(amount)` | Formats as `₹1,234.56` |
| `formatAmt(amount)` | Formats as `Rs. 1,234.56` (for PDF — no ₹ symbol) |
| `formatDate(isoStr)` | Formats as `04 Mar 2026` |
| `generateBillNo()` | Generates `BILL-20260304-XXXX` |

---

## 🚀 Setup & Deployment

### Prerequisites

1. A **Google Cloud Console** project with:
   - **Google Drive API** enabled
   - **OAuth 2.0 Client ID** (Web application type)
   - Authorized JavaScript origins set to your domain

### Configuration

To use your own Google Cloud project, set `GOOGLE_CLIENT_ID` near the top of `js/auth.js`:

```javascript
const GOOGLE_CLIENT_ID = 'YOUR_CLIENT_ID.apps.googleusercontent.com';
```

> The OAuth client ID is public by design — it identifies the app, it is not a secret.

### Run locally

BizTrack is a static site: no build step and no dependencies. It must be served over HTTP (opening the HTML files with `file://` won't work with Google Sign-In).

```bash
npx serve -l 5500 .        # or: python -m http.server 5500
```

Then open `http://localhost:5500`.

**Google Sign-In:** the OAuth client's **Authorized JavaScript origins** (Google Cloud Console → APIs & Services → Credentials) must include the exact local URL you use, e.g. `http://localhost:5500`. `localhost` and `127.0.0.1` count as different origins, and a different port needs its own entry. Otherwise sign-in fails with an `origin_mismatch` error.

### Deploying to Production

1. Deploy the entire folder to any static hosting:
   - **GitHub Pages**
   - **Netlify**
   - **Vercel**
   - **Firebase Hosting**
   - **Any web server** (Apache, Nginx)

2. Add your production URL to the OAuth Client ID's **Authorized JavaScript origins** in Google Cloud Console

3. Make sure Google Analytics tag in `index.html` matches your property ID

---

## 🎨 Design System

### Color Palette

| Token | Dark Mode | Light Mode | Usage |
|-------|-----------|------------|-------|
| `--accent` | `#6c63ff` | `#6c63ff` | Primary brand / buttons |
| `--success` | `#22d3a4` | `#22d3a4` | Positive amounts, confirmations |
| `--danger` | `#f43f5e` | `#f43f5e` | Delete, errors |
| `--warning` | `#f59e0b` | `#f59e0b` | Warnings |
| `--surface` | `#1a1a2e` | `#ffffff` | Cards, modals |
| `--bg` | `#0f1117` | `#f4f5f7` | Page background |

### Typography

- **Font**: Inter (via Google Fonts)
- Weights: 300 (light), 400 (regular), 500 (medium), 600 (semi-bold), 700 (bold), 800 (extra-bold)

### Components

- **Cards** — Rounded containers with border and surface background
- **Buttons** — Primary (accent), Secondary (border), Ghost (transparent), Danger (red)
- **Modals** — Overlay + centered box with header, body, footer
- **Toasts** — Bottom-right animated notifications
- **Tables** — Responsive with data-label attributes for mobile
- **Badges** — Small colored labels (purple, gray, etc.)
- **Sidebar** — Fixed left navigation with hamburger toggle on mobile

---

## 📞 Validation Rules

| Field | Rule | Where |
|-------|------|-------|
| Phone number | Must be exactly **10 digits** if provided (optional field) | `customers.html` modal, `billing.html` Quick Add Customer |
| Product name | Required, max 120 characters | `products.html` modal |
| Product price | Required, must be ≥ 0 | `products.html` modal |
| Customer name | Required, max 120 characters | `customers.html` modal |
| Firm name | Required (non-empty) when saving | `settings.html` |
| Bill number | Required (auto-generated) | `billing.html` |
| Customer selection | Required (must pick from typeahead) | `billing.html` |
| At least 1 item | Required to submit a bill | `billing.html` |
| Logo file | PNG only, max 200KB | `settings.html` |

---

## 🔒 Security & Privacy

- **No external backend** — BizTrack is a 100% client-side application
- **Google OAuth 2.0** — Industry-standard authentication; no passwords stored
- **Data in YOUR Drive** — All business data is stored in the user's own Google Drive `appDataFolder`, invisible in the Drive UI
- **No data collection** — BizTrack does not send data to any third-party servers (except Google APIs for auth and storage)
- **Token-based** — Google access tokens are stored in `localStorage` for the session duration

---

## 📋 Browser Support

| Browser | Supported |
|---------|-----------|
| Chrome 80+ | ✅ |
| Firefox 78+ | ✅ |
| Safari 14+ | ✅ |
| Edge 80+ | ✅ |
| Mobile Chrome/Safari | ✅ |

---

## 📝 License

This project is proprietary. All rights reserved.

---

## 🙏 Credits

- **jsPDF** — PDF generation ([github.com/parallax/jsPDF](https://github.com/parallax/jsPDF))
- **jsPDF-AutoTable** — Table plugin for jsPDF ([github.com/simonbengtsson/jsPDF-AutoTable](https://github.com/simonbengtsson/jsPDF-AutoTable))
- **Google Identity Services** — OAuth 2.0 authentication
- **Google Drive API v3** — Cloud file storage
- **Google Fonts** — Inter typeface
