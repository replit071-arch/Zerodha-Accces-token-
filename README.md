# Zerodha Access Token Generator

A production-ready web application to exchange a Zerodha Kite Connect **request token** for an **access token**. The app does **not** automate Zerodha login — you obtain the request token manually from Kite Connect and paste it here.

## Architecture

```text
zerodha-token-generator/
├── frontend/     # React + Vite → Vercel
├── backend/      # Node.js + Express → Render
├── .gitignore
└── README.md
```

**Flow:**

```text
request_token → SHA-256 checksum → POST api.kite.trade/session/token → access_token
```

The API secret never leaves the backend server.

---

## Prerequisites

- [Node.js](https://nodejs.org/) 18 or later
- A [Zerodha Kite Connect](https://developers.kite.trade/) app with API key and secret

---

## Local Setup

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd zerodha-token-generator
```

### 2. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`:

```env
ZERODHA_API_KEY=your_api_key
ZERODHA_API_SECRET=your_api_secret
PORT=3000
FRONTEND_URL=http://localhost:5173
```

Start the backend:

```bash
npm start
```

For development with auto-restart:

```bash
npm run dev
```

Health check: [http://localhost:3000/api/health](http://localhost:3000/api/health)

### 3. Frontend setup

Open a new terminal:

```bash
cd frontend
npm install
cp .env.example .env
```

Edit `frontend/.env`:

```env
VITE_API_URL=http://localhost:3000
```

Start the frontend:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
|---|---|
| `ZERODHA_API_KEY` | Your Kite Connect API key |
| `ZERODHA_API_SECRET` | Your Kite Connect API secret (backend only) |
| `PORT` | Server port (default: `3000`, Render uses `10000`) |
| `FRONTEND_URL` | Allowed CORS origin(s). Comma-separated for multiple URLs |

### Frontend (`frontend/.env`)

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend URL without trailing slash |

> Never commit `.env` files. Only `.env.example` files are tracked.

---

## Zerodha API Credentials

1. Log in to [Kite Connect Developer Console](https://developers.kite.trade/)
2. Create an app and note your **API Key** and **API Secret**
3. Set the redirect URL in your Kite app (e.g. `http://127.0.0.1` for local testing)
4. Manually log in via Kite Connect and complete the OAuth flow
5. Copy the `request_token` from the redirect URL query string
6. Paste it into this application

This app only exchanges the request token for an access token — it does not handle login, OTP, 2FA, or CAPTCHA.

---

## How to Use

1. Obtain a `request_token` from Zerodha/Kite Connect manually
2. Open the frontend application
3. Paste the request token into the input field
4. Click **Generate Access Token**
5. Copy the access token using the **Copy** button
6. Use **Clear / Reset** to start over

Request tokens are single-use and expire quickly — generate a new one if needed.

---

## API Reference

### `GET /api/health`

```json
{
  "success": true,
  "message": "Backend is running"
}
```

### `POST /api/generate-token`

**Request:**

```json
{
  "request_token": "REQUEST_TOKEN_HERE"
}
```

**Success (200):**

```json
{
  "success": true,
  "data": {
    "access_token": "..."
  },
  "message": "Token Generated Successfully"
}
```

**Error (4xx/5xx):**

```json
{
  "success": false,
  "message": "Request token is invalid or expired."
}
```

---

## CORS Configuration

The backend allows requests only from origins listed in `FRONTEND_URL`.

**Local development:**

```env
FRONTEND_URL=http://localhost:5173
```

**Production:**

```env
FRONTEND_URL=https://your-app.vercel.app
```

**Multiple origins** (e.g. production + preview URLs):

```env
FRONTEND_URL=https://your-app.vercel.app,https://your-app-git-main.vercel.app
```

Wildcard (`*`) is not used — each origin must be explicitly listed.

---

## Deploy to Vercel (Frontend)

1. Push the repository to GitHub
2. Import the project in [Vercel](https://vercel.com/)
3. Set **Root Directory** to `frontend` (click **Edit** next to Root Directory)
4. Do **not** use `npm run dev` anywhere in Vercel. That is for local development only.
5. Override settings if needed:
   - **Install Command:** `npm install` (or leave blank)
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Development Command:** leave empty
6. Add environment variable:
   - `VITE_API_URL` = `https://your-render-backend.onrender.com` (no trailing slash)
7. Deploy

Open the Vercel URL in the browser. The UI is the frontend, not the Render URL.

---

## Deploy to Render (Backend)

1. Create a new **Web Service** on [Render](https://render.com/)
2. Connect your GitHub repository
3. Set **Root Directory** to `backend`
4. Configure:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. Add environment variables:

```env
ZERODHA_API_KEY=YOUR_KEY
ZERODHA_API_SECRET=YOUR_SECRET
FRONTEND_URL=https://YOUR-VERCEL-APP.vercel.app
PORT=10000
```

6. Deploy and copy the Render service URL
7. Update `VITE_API_URL` on Vercel to point to your Render backend
8. Ensure `FRONTEND_URL` on Render matches your Vercel URL exactly (including `https://`)

---

## Security

- API secret exists **only** on the Render backend
- Secrets are never sent to the browser or logged
- Tokens are not stored in localStorage, sessionStorage, or a database
- Rate limiting: 20 requests per 15 minutes per IP on `/api/generate-token`
- Generic error messages — no stack traces or internal details exposed
- HTTPS required in production (Vercel and Render provide this by default)

---

## Local Commands (Quick Reference)

**Backend:**

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your credentials
npm start
```

**Frontend:**

```bash
cd frontend
npm install
cp .env.example .env
# Edit .env with VITE_API_URL=http://localhost:3000
npm run dev
```

---

## License

MIT
