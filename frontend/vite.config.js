/* eslint-env node */
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function getApiTarget(mode) {
	const rootDir = path.resolve(__dirname, "..");
	const env = loadEnv(mode, rootDir, "");
	const raw = env.VITE_REACT_APP_API_URL || process.env.VITE_REACT_APP_API_URL;
	const base = typeof raw === "string" && raw ? (raw.endsWith("/") ? raw.slice(0, -1) : raw) : "";
	if (base) return base;
	return mode === "development" ? "http://localhost:5000" : "https://api-namssn-futminna.onrender.com";
}

const offlineSupport = VitePWA({
	// The app asks before switching versions (see OfflineManager)
	registerType: "prompt",
	injectRegister: false,
	manifest: {
		id: "/",
		name: "NAMSSN FUTMINNA",
		short_name: "NAMSSN",
		description: "Course materials, e-tests and announcements for mathematical science students at FUT Minna.",
		start_url: "/home",
		display: "standalone",
		theme_color: "#ffffff",
		background_color: "#ffffff",
		icons: [
			{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
			{ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
			{ src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
		],
		shortcuts: [
			{ name: "Saved files", url: "/resources/saved" },
			{ name: "Learning resources", url: "/resources" },
		],
	},
	workbox: {
		// The app shell and PDF viewer. Photos, illustrations and admin screens load on demand.
		globPatterns: ["index.html", "favicon.ico", "assets/js/*.js", "assets/css/*.css", "assets/mjs/*.mjs", "assets/png/{logo,ProfileImg}-*.png", "pdf-fonts/*.pfb"],
		globIgnores: ["assets/js/Admin*.js"],
		navigateFallback: "index.html",
		navigateFallbackDenylist: [/^\/api\//],
		cleanupOutdatedCaches: true,
		runtimeCaching: [
			{
				// Resource lists only. Files are saved on request, in IndexedDB.
				urlPattern: ({ url }) => /\/api\/v1\/users\/(?:[^/]+\/)?resources\/?$/.test(url.pathname),
				handler: "NetworkFirst",
				options: {
					cacheName: "resource-lists",
					networkTimeoutSeconds: 5,
					cacheableResponse: { statuses: [200] },
					matchOptions: { ignoreVary: true },
				},
			},
			{
				urlPattern: ({ url }) => url.origin === "https://fonts.googleapis.com",
				handler: "StaleWhileRevalidate",
				options: { cacheName: "font-styles" },
			},
			{
				urlPattern: ({ url }) => url.origin === "https://fonts.gstatic.com",
				handler: "CacheFirst",
				options: {
					cacheName: "font-files",
					cacheableResponse: { statuses: [0, 200] },
					expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
				},
			},
		],
	},
});

export default defineConfig(({ mode }) => {
	const API_TARGET = getApiTarget(mode);
	return {
	plugins: [react(), offlineSupport],
	server: {
		port: 3000,
		proxy: {
			"/api/v1": {
				target: API_TARGET,
				changeOrigin: true,
			},
		},
	},
	build: {
		sourcemap: false,
		minify: "terser",
		terserOptions: {
			compress: {
				drop_console: true,
				drop_debugger: true,
			},
		},
		rollupOptions: {
			output: {
				manualChunks: {
					'vendor-react': ['react', 'react-dom', 'react-router-dom'],
					'vendor-redux': ['@reduxjs/toolkit', 'react-redux'],
					'vendor-ui': ['framer-motion', 'react-icons', 'react-toastify'],
					'vendor-forms': ['formik', 'yup'],
				},
				chunkFileNames: 'assets/js/[name]-[hash].js',
				entryFileNames: 'assets/js/[name]-[hash].js',
				assetFileNames: 'assets/[ext]/[name]-[hash].[ext]',
			},
		},
		chunkSizeWarningLimit: 500,
	},
	optimizeDeps: {
		include: [
			'react',
			'react-dom',
			'react-router-dom',
			'@reduxjs/toolkit',
			'react-redux',
			'framer-motion',
		],
	},
	test: {
		globals: true,
		environment: "happy-dom",
		setupFiles: "tests/setup.js",
	},
	};
});
