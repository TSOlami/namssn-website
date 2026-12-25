import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { ResourceLayout, ResourceList, ResourceNotice } from "../components/resources";
import { primaryButton, searchInput, secondaryButton } from "../components/resources/styles";
import { ResourceListSkeleton } from "../components/skeletons";
import { useInstallPrompt } from "../hooks/useInstallPrompt";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { formatBytes, matchesSearch } from "../utils/resources";

const SEARCH_THRESHOLD = 8;

const InstallHint = () => {
	const { install, needsManualInstall } = useInstallPrompt();
	if (!install && !needsManualInstall) return null;
	return (
		<div className="mt-6 flex flex-col items-start gap-3 rounded-lg bg-blue-50 p-4 text-blue-950 sm:flex-row sm:items-center sm:justify-between">
			<p>
				{install
					? "Install the app to open your files from the home screen."
					: "To keep saved files from being cleared, tap Share in your browser, then Add to Home Screen. Save files again in the installed app."}
			</p>
			{install && <button type="button" onClick={install} className={`${primaryButton} flex-shrink-0`}>Install app</button>}
		</div>
	);
};

const SavedResources = () => {
	const { ready, files, jobs } = useSelector((state) => state.offline);
	const isSignedIn = useSelector((state) => Boolean(state.auth.userInfo));
	const isOnline = useOnlineStatus();
	const [query, setQuery] = useState("");

	const saved = useMemo(() => Object.values(files).sort((a, b) => b.savedAt - a.savedAt), [files]);
	const inProgress = useMemo(() => Object.values(jobs).map((job) => job.resource), [jobs]);
	const matches = saved.filter((file) => matchesSearch(file, query));
	const totalSize = saved.reduce((sum, file) => sum + file.size, 0);

	const renderBody = () => {
		if (!ready) return <ResourceListSkeleton count={3} />;
		if (!saved.length && !inProgress.length) {
			return (
				<ResourceNotice
					title="No saved files"
					action={isOnline && <Link to={isSignedIn ? "/resources" : "/signin"} className={primaryButton}>{isSignedIn ? "Browse resources" : "Sign in to browse"}</Link>}
				>
					Tap Save next to any resource and it will open here without internet.
				</ResourceNotice>
			);
		}
		return (
			<>
				{inProgress.length > 0 && (
					<section className="pt-4">
						<h2 className="font-bold text-gray-900">Saving</h2>
						<ResourceList resources={inProgress} showLevel />
					</section>
				)}
				{saved.length > 0 && (
					<section className="pt-4">
						<h2 className="font-bold text-gray-900">
							{saved.length} {saved.length === 1 ? "file" : "files"} on this device, {formatBytes(totalSize)}
						</h2>
						{saved.length > SEARCH_THRESHOLD && (
							<input
								type="search"
								value={query}
								onChange={(event) => setQuery(event.target.value)}
								placeholder="Search saved files"
								aria-label="Search saved files"
								enterKeyHint="search"
								className={`${searchInput} mt-3`}
							/>
						)}
						{matches.length ? <ResourceList resources={matches} showLevel hideSave /> : (
							<ResourceNotice title={`No saved files match "${query.trim()}"`} />
						)}
					</section>
				)}
				<InstallHint />
			</>
		);
	};

	return (
		<ResourceLayout title="Saved files" back>
			{!isSignedIn && isOnline && <Link to="/signin" className={`${secondaryButton} mt-4`}>Sign in</Link>}
			{renderBody()}
		</ResourceLayout>
	);
};

export default SavedResources;
