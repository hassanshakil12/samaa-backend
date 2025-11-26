# Complete Deployment Guide for cPanel

## Step-by-Step Deployment Instructions

### Step 1: Upload Files to Server

1. Upload all your project files to: `/home/grcsxovv/api.grcsama.com/backend-/`
2. Make sure `server.cjs` is in the root of `backend-` directory
3. Make sure `package.json` is in the root of `backend-` directory

### Step 2: Install Dependencies via cPanel Terminal or SSH

**Option A: Using cPanel Terminal**

1. Go to cPanel → Terminal
2. Navigate to your project:
   ```bash
   cd /home/grcsxovv/api.grcsama.com/backend-
   ```
3. Activate Node.js environment (if needed):
   ```bash
   source /home/grcsxovv/nodevenv/api.grcsama.com/backend-/10/bin/activate
   ```
4. Install dependencies:
   ```bash
   npm install
   ```

**Option B: Using cPanel "Run NPM Install" Button**

1. Go to cPanel → Node.js Selector
2. Find your application "API.GRCSAMA.COM/"
3. Click the "► Run NPM Install" button
4. Wait for it to complete

### Step 3: Configure cPanel Node.js Application

1. Go to cPanel → Node.js Selector
2. Find your application "API.GRCSAMA.COM/"
3. Configure these settings:
   - **Node.js version:** Select `18.20.8` (or latest available)
   - **Application mode:** `Development` or `Production`
   - **Application root:** `api.grcsama.com/backend-`
   - **Application URL:** `api.grcsama.com`
   - **Application startup file:** `server.cjs` ⚠️ **IMPORTANT: Just `server.cjs`, NOT `backend-/server.cjs`**

### Step 4: Set Environment Variables

1. In the same cPanel Node.js page, scroll to "Environment variables" section
2. Click "ADD VARIABLE" button
3. Add these variables one by one:
   - `NODE_ENV` = `production` (or `development`)
   - `PORT` = `3000` (or your desired port)
   - `MONGODB_URI` = `your_mongodb_connection_string`
   - `JWT_SECRET` = `your_jwt_secret_key`
   - `JWT_EXPIRE` = `7d`
   - `ADMIN_EMAIL` = `admin@samaa.com`
   - `ADMIN_PASSWORD` = `Admin@123`
   - `ADMIN_NAME` = `Admin User`
   - `LOG_LEVEL` = `INFO`
   - `LOG_TO_FILE` = `false` (or `true` if you want file logging)

### Step 5: Save and Start Application

1. Click "SAVE" or "UPDATE" button (blue button at top)
2. Click "RESTART APP" button
3. Wait for the application to start

### Step 6: Verify Deployment

1. Check the logs in `stderr.log` file (should be in `backend-` directory)
2. Visit your health check endpoint: `https://api.grcsama.com/health`
3. If you see a JSON response, the server is running!

## Troubleshooting

### If you see "Cannot find module" errors:

- Run `npm install` again in the project directory
- Make sure `node_modules` folder exists in `backend-` directory

### If you see path errors:

- Double-check the "Application startup file" is exactly: `server.cjs`
- Make sure `server.cjs` file exists in the root of `backend-` directory

### If server doesn't start:

1. Check `stderr.log` for detailed error messages
2. Verify all environment variables are set correctly
3. Make sure MongoDB connection string is correct
4. Check Node.js version matches (should be 18.x)

## File Structure Should Look Like:

```
backend-/
├── server.cjs          ← CommonJS wrapper (for cPanel)
├── package.json
├── package-lock.json
├── node_modules/       ← After npm install
├── src/
│   ├── server.js       ← ES Module server
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   └── utils/
├── uploads/
├── logs/               ← If LOG_TO_FILE=true
└── stderr.log          ← Error logs
```

## Important Notes:

- `server.cjs` is the entry point for cPanel
- `src/server.js` is your actual ES module server
- Always use `server.cjs` as the startup file in cPanel
- Make sure to run `npm install` after uploading files
- Environment variables must be set in cPanel, not in `.env` file (cPanel doesn't read `.env` files)
