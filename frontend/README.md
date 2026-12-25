# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Offline access

Students can save learning resources to their device and open them without internet.

- **App shell:** `vite-plugin-pwa` precaches the app and PDF viewer. The service worker registers after sign-in, and only in production builds (`npm run build`, then `npm run preview`).
- **Saved files:** bytes and details live in IndexedDB (`src/offline/db.js`). Downloads run two at a time through `src/redux/slices/offlineSlice.js`.
- **Resource lists:** network first, falling back to the last copy after 5 seconds.
- **Not saveable:** files over 19 MB, which exist only as Telegram links.

`/resources/saved` and `/resources/preview/:title` are open to signed-out users so an expired session never locks students out of files already on their device.
