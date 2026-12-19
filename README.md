# Everroot — Family Hierarchy

A React family hierarchy prototype built with Vite. It includes POS API sign-in,
a searchable father selector, a family-member form, and a visual family tree.

User sign-in is verified by the POS API. Returned user data (excluding menus)
is held in memory for authenticated requests. Adding a family member sends it
to the EverRoot API with the signed-in user ID, connection string, and token;
the visible family tree is reset when the page is refreshed.

## Getting started

```sh
npm install
npm start
```

Run `npm run build` to create a production build, or `npm run lint` to check the
code. Production files are written to `D:\FS\Development\ReactProject\FHBuild`.

The family tree uses the EverRoot member API. Configure
`VITE_CONNECTION_STRING` in `.env.local` using `.env.example` for anonymous
viewing; when signed in, the connection string returned by the POS API is used.
