import { useSyncExternalStore } from "react";

// The browser offers the prompt once, early in the page's life, so listen from module load
let promptEvent = null;
const listeners = new Set();
const setPrompt = (event) => {
	promptEvent = event;
	listeners.forEach((listener) => listener());
};

window.addEventListener("beforeinstallprompt", (event) => {
	event.preventDefault();
	setPrompt(event);
});
window.addEventListener("appinstalled", () => setPrompt(null));

const subscribe = (listener) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

/**
 * `install` is set when the browser can show its own dialog.
 * `needsManualInstall` is true on iOS browsers, where the user has to go through the Share menu.
 */
export const useInstallPrompt = () => {
	const event = useSyncExternalStore(subscribe, () => promptEvent);
	return {
		install: event && (async () => {
			await event.prompt();
			setPrompt(null);
		}),
		needsManualInstall: navigator.standalone === false,
	};
};
