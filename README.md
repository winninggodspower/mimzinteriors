This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Image storage migration: Cloudinary to Cloudflare R2

New admin uploads use Cloudflare R2. Existing public Cloudinary images can be copied to R2 and their MongoDB URLs and object keys updated with the migration script.

1. Create an R2 bucket, generate an R2 API token with object read/write permissions for that bucket, and connect a public custom domain to the bucket. Set `R2_PUBLIC_BASE_URL` to that HTTPS domain.
2. Configure the bucket's CORS policy to allow `PUT` from your production site and `http://localhost:3000`, with the `Content-Type` request header.
3. Configure these environment variables locally and in the app hosting environment:
   - `CLOUDFLARE_ACCOUNT_ID`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_BUCKET_NAME`
   - `R2_PUBLIC_BASE_URL`
   - `MONGODB_URI` (needed for the migration script)
   - Keep `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` set during cutover so existing Cloudinary-backed records can still be deleted.
4. Preview the number of records that will be migrated, then run the copy:

   ```bash
   node --env-file=.env.local scripts/migrate-cloudinary-to-r2.cjs --dry-run
   node --env-file=.env.local scripts/migrate-cloudinary-to-r2.cjs
   ```

The script copies images without deleting their Cloudinary originals. It is safe to rerun: only records that still point to `res.cloudinary.com` are migrated. Verify the site and R2 objects before removing the Cloudinary credentials or subscription. R2's public domain must be configured before building the app so Next.js can allow it as an image source.

## Getting Started

Copy `.env.example` to `.env.local` and fill in the values before running the app:

```powershell
Copy-Item .env.example .env.local
```

Keep `.env.local` private; it is ignored by Git.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
