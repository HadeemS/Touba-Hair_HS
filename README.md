# Touba Hair Salon

Salon site with client accounts, booking, QR check-in and a salon desk. It runs on Netlify:
React pages in `src/`, one function in `netlify/functions/api.js`, data in Netlify Blobs.

- `npm install`, then `npm run dev` builds the site and serves it with a throwaway database at http://localhost:8110
- `npm test` checks accounts, booking, check-in and the salon desk
- `/staff/setup` makes the owner account. It asks for the `OWNER_SETUP_CODE` set in the Netlify project. Remove that variable afterwards.
- `/check-in` is the page for the QR code

`server/` is the earlier Express and MongoDB server. The site no longer uses it.
