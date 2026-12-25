import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import { ResourceLayout, ResourceList, ResourceNotice } from "../components/resources";
import { primaryButton, searchInput, secondaryButton } from "../components/resources/styles";
import { ResourceListSkeleton } from "../components/skeletons";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { useGetResourcesByLevelQuery } from "../redux";
import { cancelSave, canSave, saveForOffline } from "../redux/slices/offlineSlice";
import { LEVELS, formatBytes, matchesSearch, toResources } from "../utils/resources";
import ErrorPage from "./ErrorPage";

const SaveAll = ({ resources }) => {
	const dispatch = useDispatch();
	const isOnline = useOnlineStatus();
	const { ready, files, jobs } = useSelector((state) => state.offline);

	const savable = resources.filter((resource) => canSave(resource) && jobs[resource.id]?.error !== "missing");
	const unsaved = savable.filter((resource) => !files[resource.id]);
	const active = unsaved.filter((resource) => ["queued", "downloading", "waiting"].includes(jobs[resource.id]?.status));
	if (!ready || !savable.length) return null;

	if (!unsaved.length) return <p className="text-sm font-medium text-green-800">All {savable.length} files are saved on this device.</p>;

	if (active.length) {
		return (
			<button type="button" onClick={() => active.forEach(({ id }) => dispatch(cancelSave(id)))} className={secondaryButton}>
				Stop saving ({active.length} left)
			</button>
		);
	}

	// Older uploads have no recorded size, so only quote a total when it's complete
	const totalSize = unsaved.every(({ size }) => size) && formatBytes(unsaved.reduce((sum, { size }) => sum + size, 0));
	const count = unsaved.length === savable.length ? `all ${unsaved.length}` : `${unsaved.length} more`;
	return (
		<button type="button" onClick={() => dispatch(saveForOffline(unsaved))} disabled={!isOnline} className={primaryButton}>
			Save {count} offline{totalSize && ` (${totalSize})`}
		</button>
	);
};

const LevelResources = () => {
	const { level } = useParams();
	const [query, setQuery] = useState("");
	const isOnline = useOnlineStatus();
	const isKnownLevel = level === "telegram" || LEVELS.includes(level);
	const { data, isError, refetch } = useGetResourcesByLevelQuery(level, { skip: !isKnownLevel });

	const resources = useMemo(() => toResources(data), [data]);
	const matches = useMemo(() => resources.filter((resource) => matchesSearch(resource, query)), [resources, query]);

	if (!isKnownLevel) return <ErrorPage />;

	const renderBody = () => {
		if (isError && !data) {
			return isOnline ? (
				<ResourceNotice
					title="These files didn't load"
					action={<button type="button" onClick={refetch} className={primaryButton}>Try again</button>}
				>
					The server didn&apos;t respond. It may be starting up, so give it a minute.
				</ResourceNotice>
			) : (
				<ResourceNotice title="You're offline" action={<Link to="/resources/saved" className={primaryButton}>Open saved files</Link>}>
					This list hasn&apos;t been opened on this device yet.
				</ResourceNotice>
			);
		}
		if (!data) return <ResourceListSkeleton count={6} />;
		if (!resources.length) return <ResourceNotice title="No files here yet" />;
		return (
			<>
				<div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
					<input
						type="search"
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder={`Search ${resources.length} files`}
						aria-label="Search these files"
						enterKeyHint="search"
						className={searchInput}
					/>
					<div className="flex-shrink-0"><SaveAll resources={resources} /></div>
				</div>
				{matches.length ? <ResourceList resources={matches} /> : (
					<ResourceNotice title={`No files match "${query.trim()}"`} />
				)}
			</>
		);
	};

	return (
		<ResourceLayout title={level === "telegram" ? "Telegram files" : `${level} files`} back>
			{renderBody()}
		</ResourceLayout>
	);
};

export default LevelResources;
