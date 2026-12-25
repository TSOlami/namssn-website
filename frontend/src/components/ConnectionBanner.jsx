import { Link, useLocation } from "react-router-dom";
import { useOnlineStatus } from "../hooks/useOnlineStatus";

const ConnectionBanner = () => {
	const isOnline = useOnlineStatus();
	const { pathname } = useLocation();
	// These screens already work offline, and the viewer needs its full height
	const isRedundant = pathname === "/resources/saved" || pathname.startsWith("/resources/preview/");

	return (
		<div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-[350] flex justify-center px-4 md:bottom-4">
			{!isOnline && !isRedundant && (
				<p className="pointer-events-auto flex items-center gap-3 rounded-lg bg-gray-900 pl-4 text-white shadow-lg">
					You&apos;re offline
					<Link to="/resources/saved" className="flex min-h-[44px] items-center rounded-lg px-4 font-medium text-blue-300 hover:text-white">Open saved files</Link>
				</p>
			)}
		</div>
	);
};

export default ConnectionBanner;
