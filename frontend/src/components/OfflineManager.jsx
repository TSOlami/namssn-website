import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { registerSW } from "virtual:pwa-register";
import { loadSavedFiles, resumeWaiting } from "../redux/slices/offlineSlice";

const promptForUpdate = (update) =>
	toast.info(
		<span className="flex items-center justify-between gap-3">
			A new version is ready.
			<button type="button" onClick={() => update(true)} className="min-h-[44px] flex-shrink-0 font-medium text-blue-800 underline">Reload</button>
		</span>,
		{ toastId: "app-update", autoClose: false, closeOnClick: false }
	);

/** Starts everything behind offline access. Renders nothing. */
const OfflineManager = () => {
	const dispatch = useDispatch();
	const isSignedIn = useSelector((state) => Boolean(state.auth.userInfo));

	useEffect(() => {
		dispatch(loadSavedFiles());
		const resume = () => dispatch(resumeWaiting());
		window.addEventListener("online", resume);
		return () => window.removeEventListener("online", resume);
	}, [dispatch]);

	// Visitors reading the public pages shouldn't pay to download the whole app.
	// Updates wait for a tap: reloading by itself could wipe a test in progress.
	const needsServiceWorker = isSignedIn || Boolean(navigator.serviceWorker?.controller);
	useEffect(() => {
		if (!needsServiceWorker) return;
		const update = registerSW({ onNeedRefresh: () => promptForUpdate(update) });
	}, [needsServiceWorker]);

	return null;
};

export default OfflineManager;
