import { useSyncExternalStore } from "react";

const subscribe = (onChange) => {
	window.addEventListener("online", onChange);
	window.addEventListener("offline", onChange);
	return () => {
		window.removeEventListener("online", onChange);
		window.removeEventListener("offline", onChange);
	};
};

export const useOnlineStatus = () => useSyncExternalStore(subscribe, () => navigator.onLine);
