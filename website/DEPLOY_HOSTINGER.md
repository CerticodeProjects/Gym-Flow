# GymFlow Website & Backend — Hostinger Deployment Handoff Guide

Recommended layout on Hostinger (same plan, 2 targets):

| Component | Target Folder on Hostinger | Example URL |
|---|---|---|
| **Website (React + Vite)** | Contents of `website/dist/` → `public_html/` | `https://yourdomain.com` |
| **Backend (Laravel 11, PHP 8.2+)** | `backend/` (subdomain document root → `backend/public/`) | `https://api.yourdomain.com` |

> **Before deploying:** Make sure all latest changes in `website/` and `backend/` are committed to `main` (specifically `website/src/services/adminStorage.ts` and `adminAgentService.ts`, which removed hardcoded dev seed users and enforce Bearer auth).

---

## 1. Backend Setup (`backend/` → `https://api.yourdomain.com`)

1. Point the `api.yourdomain.com` subdomain's document root to `backend/public`.
2. Ensure PHP version is **8.2+**.
3. Create a MySQL database in Hostinger hPanel.
4. Copy `backend/.env.example` to `backend/.env` and set production values:
   ```env
   APP_NAME=GymFlow
   APP_ENV=production
   APP_DEBUG=false
   APP_URL=https://api.yourdomain.com

   # Comma-separated frontend origins, NO trailing slash
   CORS_ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

   # Optional: verify Google id_token audience against your OAuth Client ID(s)
   GOOGLE_CLIENT_ID=169743966623-vgg6dq8bv0on98odos7f48f287heehq8.apps.googleusercontent.com

   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=your_hostinger_db_name
   DB_USERNAME=your_hostinger_db_user
   DB_PASSWORD=your_hostinger_db_password

   # Set AI keys if AI Coach / Admin Agent will be enabled
   AI_PROVIDER=gemini
   GEMINI_API_KEY=
   GROQ_API_KEY=
   ```
5. Run over SSH in `backend/`:
   ```bash
   composer install --no-dev --optimize-autoloader
   php artisan key:generate
   php artisan migrate --force
   php artisan storage:link
   php artisan config:cache
   php artisan route:cache
   ```
6. Make sure `storage/` and `bootstrap/cache/` are writable by the web server.

---

## 2. Website Build & Upload (`website/` → `https://yourdomain.com`)

> **Important:** Vite bakes `VITE_*` variables into the JS bundle at **build time**. Configure `.env.production` (or pass env vars) **before** running `npm run build`.

1. Copy `website/.env.example` to `website/.env.production` and fill in the live URLs:
   ```env
   VITE_API_URL=https://api.yourdomain.com/api/v1
   VITE_GOOGLE_CLIENT_ID=169743966623-vgg6dq8bv0on98odos7f48f287heehq8.apps.googleusercontent.com
   ```
   - `VITE_API_URL` must **not** have a trailing slash.
   - If you leave `VITE_API_URL` blank, the site falls back to same-origin `/api/v1` (only works if `/api/v1` is reverse-proxied to Laravel on the same domain).
2. Build the production bundle:
   ```bash
   cd website
   npm ci
   npm run build
   ```
3. Upload **everything inside `website/dist/`** to Hostinger `public_html/`.
   - Verify `.htaccess` (copied automatically from `website/public/.htaccess`) is present in `public_html/.htaccess` (enable "Show Hidden Files" in Hostinger File Manager to verify).
   - This prevents 404 errors when refreshing `/admin`, `/admin/login`, or `/exercises`.

---

## 3. Google Cloud Console Setup (Google OAuth)

In **Google Cloud Console → APIs & Services → Credentials**:
1. Open OAuth 2.0 Web Client ID `169743966623-vgg6dq8bv0on98odos7f48f287heehq8.apps.googleusercontent.com` (or create a new Web Client ID and update `VITE_GOOGLE_CLIENT_ID` + rebuild).
2. Under **Authorized JavaScript origins**, add:
   - `https://yourdomain.com`
   - `https://www.yourdomain.com`
3. Under **Authorized redirect URIs**, add:
   - `https://yourdomain.com`
   - `https://www.yourdomain.com`
4. Save changes (can take a few minutes to propagate).

> Without this step, Google Sign-In on the live website will fail with `Error 400: origin_mismatch`.

---

## 4. Post-Deploy Smoke Test

- [ ] Landing page loads cleanly over HTTPS with no mixed-content errors
- [ ] Hard refresh on `https://yourdomain.com/exercises` and `https://yourdomain.com/admin/login` returns 200 (not 404)
- [ ] Browser DevTools Console has **no** `[GymFlow] VITE_API_URL is not set` warning and **no** CORS errors
- [ ] Contact form submits successfully (`POST /api/v1/contact`)
- [ ] Admin login works (`POST /api/v1/admin/login`)
- [ ] AI Chatbot responds (`POST /api/v1/chat`)
- [ ] Google Sign-In opens cleanly and syncs with backend (`POST /api/v1/auth/google`)
