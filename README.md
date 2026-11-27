# [Studio Name]

An online gallery of original digital art. Next.js 15 + Supabase.

## Demo data (removable)

`supabase/seed.sql` creates three clearly fake demo artists (`demo_ada`, `demo_bram`,
`demo_cleo`; password `demo-password-123`). After `npx supabase db reset`, add their demo
artworks — 16 generated gradient images titled "Demo study 01…16", plus a few likes — with:

```sh
npm run seed:artworks   # npx tsx --conditions=react-server scripts/seed-artworks.ts
```

The script skips itself if the demo artists already have artworks. To remove all demo data,
delete the `demo_` users in Supabase Auth (their profiles, artworks and likes cascade) and
their folders in the `originals` and `previews` storage buckets, or just reset the local database.
Don't run the seed script against production.
