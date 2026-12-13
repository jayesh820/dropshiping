# Tryrix

An online storefront for tryrix.in built with Next.js, TypeScript, Supabase Auth, PostgreSQL and Prisma. Product images use Cloudinary. Checkout supports cash on delivery and Razorpay.

## Local setup

1. Install Node.js 24 and run npm ci.

2. Copy .env.example to .env and supply your own Supabase project URL, keys and PostgreSQL connections. Use a session connection for DIRECT_URL. Keep server credentials private.

3. On a fresh database, run npx prisma migrate deploy and npx prisma generate. Limit direct access to Prisma tables in the Supabase Data API. The optional seed script wipes local orders and catalogue data. Use it only on an empty local development database.

4. Set NEXT_PUBLIC_APP_URL to http://localhost:3001 and add the callback path /auth/callback** to the Supabase redirect allowlist. Configure Google OAuth in Supabase before enabling Google sign-in.

5. Run npm run local to build and serve the store or npm run dev for development. On Windows, START-LOCAL.bat launches the built site.

## Store administration

Verify an email address and sign into the store. From a trusted machine, run npm run create-admin -- your-verified-email with the correct DIRECT_URL. The admin panel is at /admin.

## Payments and preview

Use Razorpay test credentials for local and preview environments. Live keys are restricted to Vercel Production. Configure a separate webhook secret at /api/webhooks/razorpay on a reachable HTTPS endpoint. Verify signature handling, refunds and order status in test mode before launch. Check the sample catalogue against actual supplier listings, prices, images, returns and delivery terms before selling.
