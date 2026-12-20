# Deploying STARNIBO FOOTBALL TV on Cloudflare Pages (Free)

Preferred public URL: **https://starnibofootballtv.pages.dev**
*(If `starnibofootballtv` is already taken on Cloudflare Pages, try free alternatives: `starnibo-football.pages.dev`, `starnibotv.pages.dev`, `starnibo-live.pages.dev`, or `starnibo-tz.pages.dev`.)*

No paid domain purchase and no Google AI Studio public URL are required.

---

## Step 1: Connect Firebase (Free Spark Tier Backend)
1. Visit **https://console.firebase.google.com** on your browser.
2. Tap **Create a project** → name it `starnibo-football-tv` (keep free Spark plan).
3. Enable **Authentication → Sign-in method → Email/Password** (and optional **Phone**).
4. Enable **Firestore Database** in production mode.
5. Deploy the provided `firestore.rules` file in **Firestore → Rules**.
6. Go to **Project Settings → General → Web App (`</>`)** and copy your 6 Firebase values:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
7. *(Optional)* Set `VITE_API_BASE_URL` to your deployed backend API URL (e.g., Render / Railway / Fly.io / Cloud Run) if you use the Express API server for server-side stream protection alongside Cloudflare Pages.

---

## Step 2: Deploy from a Huawei Android Phone (No Laptop Needed!)
1. **Create a free GitHub account** at `https://github.com` in Huawei Browser or Chrome.
2. Create a new repository named `starnibofootballtv`.
3. Upload this project source code to your GitHub repository (from AI Studio's GitHub sync button or GitHub's mobile upload tool).
4. Open **https://dash.cloudflare.com** and sign up for a **free** Cloudflare account.
5. Tap **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
6. Select your GitHub repository `starnibofootballtv`.
7. Use these exact build settings:
   - **Project name:** `starnibofootballtv` *(gives you `https://starnibofootballtv.pages.dev`)*
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
8. Under **Environment variables (Production)**, add your `VITE_FIREBASE_*` keys (and optional `VITE_API_BASE_URL`).
9. Tap **Save and Deploy**. In ~2 minutes, your site is live at `https://starnibofootballtv.pages.dev`!

---

## Step 3: Set Up Your Owner Admin Account
1. Open your live site and go to **My Account → Owner / Admin Sign In**.
2. Complete the **First-Run Admin Setup** (or set `ADMIN_PASSCODE` on your backend server).
3. Inside the **Admin Dashboard**, configure:
   - Your real **Mixx by Yas**, **M-Pesa**, **Airtel Money**, and **HaloPesa** payment numbers
   - Subscription packages (`Daily`, `Weekly`, `Monthly`) and prices in TZS
   - Authorized **HLS (.m3u8)**, **DASH (.mpd)**, or official broadcaster embed URLs for matches

---

## Step 4: Installing as an Android App / Future APK
- **Instant PWA Install:** Open `https://starnibofootballtv.pages.dev` in Chrome on your Huawei/Android phone and tap **Install App** in the header (or browser menu → **Add to Home Screen**).
- **Future Android APK:** Package the live HTTPS Cloudflare URL with **PWABuilder** (`https://www.pwabuilder.com`) or **Capacitor** (`npx cap add android`) to generate a signed `.apk` / `.aab`.
