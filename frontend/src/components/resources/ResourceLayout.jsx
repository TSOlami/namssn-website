import { useSelector } from "react-redux";
import AnnouncementContainer from "../AnnouncementContainer";
import HeaderComponent from "../nav/HeaderComponent";
import Sidebar from "../nav/Sidebar";

/** Page frame for the resource screens. Saved files stay reachable after a session expires, so the user may be signed out. */
const ResourceLayout = ({ title, back, children }) => {
	const isSignedIn = useSelector((state) => Boolean(state.auth.userInfo));

	if (!isSignedIn) {
		return (
			<main className="mx-auto w-full max-w-3xl px-4 pb-24">
				<h1 className="border-b-2 border-blue-700 py-4 text-xl font-bold text-blue-900">{title}</h1>
				{children}
			</main>
		);
	}

	return (
		<div className="flex">
			<Sidebar />
			<div className="min-w-0 flex-1">
				<div className="sticky top-0 z-[300] bg-white">
					<HeaderComponent title={title} url={back ? undefined : "search"} back={back} />
				</div>
				<main className="mx-auto w-full max-w-3xl px-4 pb-24">{children}</main>
			</div>
			<div className="hidden flex-shrink-0 bg-gray-200 lg:block">
				<AnnouncementContainer />
			</div>
		</div>
	);
};

export default ResourceLayout;
