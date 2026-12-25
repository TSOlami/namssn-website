import { useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { BiCaretDown, BiCaretUp } from "react-icons/bi";
import { FileForm } from "../components";
import { ResourceLayout, ResourceList, ResourceNotice } from "../components/resources";
import { primaryButton, secondaryButton } from "../components/resources/styles";
import { ResourcePageSkeleton } from "../components/skeletons";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { useGetResourcesQuery } from "../redux";
import { LEVELS, TELEGRAM_KEY, toResources } from "../utils/resources";

// The overview endpoint returns at most this many of the newest files per level
const OVERVIEW_LIMIT = 6;

const SECTIONS = [
	...LEVELS.map((level) => ({ key: level, label: level, path: `/resources/${encodeURIComponent(level)}` })),
	{ key: TELEGRAM_KEY, label: "Telegram", path: "/resources/telegram" },
];

const LevelSection = ({ label, path, resources, defaultOpen }) => {
	const [isOpen, setIsOpen] = useState(defaultOpen);
	const Caret = isOpen ? BiCaretUp : BiCaretDown;
	const panelId = `resources-${label.replace(/\s/g, "-")}`;

	return (
		<section className="mt-4">
			<h2>
				<button
					type="button"
					onClick={() => setIsOpen((open) => !open)}
					aria-expanded={isOpen}
					aria-controls={panelId}
					className="flex min-h-[48px] w-full items-center justify-between rounded-lg bg-gray-900 px-4 text-left font-bold text-white hover:bg-gray-800 active:bg-gray-700"
				>
					{label}
					<Caret aria-hidden="true" />
				</button>
			</h2>
			{isOpen && (
				<div id={panelId}>
					<ResourceList resources={resources} />
					{resources.length >= OVERVIEW_LIMIT && (
						<Link to={path} className={`${secondaryButton} mt-2 w-full`}>See all {label} files</Link>
					)}
				</div>
			)}
		</section>
	);
};

const Resources = () => {
	const userInfo = useSelector((state) => state.auth.userInfo);
	const savedCount = useSelector((state) => Object.keys(state.offline.files).length);
	const isOnline = useOnlineStatus();
	const { data, isLoading, isError, refetch } = useGetResourcesQuery();
	const [isUploadOpen, setIsUploadOpen] = useState(false);

	const sections = SECTIONS
		.map((section) => ({ ...section, resources: toResources(data?.[section.key]) }))
		.filter((section) => section.resources.length > 0);
	const ownLevel = sections.find((section) => section.key === `${userInfo?.level} Level`) ?? sections[0];

	const renderBody = () => {
		if (isLoading) return <ResourcePageSkeleton />;
		if (isError && !data) {
			return isOnline ? (
				<ResourceNotice
					title="Resources didn't load"
					action={<button type="button" onClick={refetch} className={primaryButton}>Try again</button>}
				>
					The server didn&apos;t respond. It may be starting up, so give it a minute.
				</ResourceNotice>
			) : (
				<ResourceNotice title="You're offline" action={<Link to="/resources/saved" className={primaryButton}>Open saved files</Link>}>
					Connect once to load the library on this device.
				</ResourceNotice>
			);
		}
		if (!sections.length) return <ResourceNotice title="No files yet">Upload lecture notes or past questions to start the library.</ResourceNotice>;
		return sections.map((section) => (
			<LevelSection key={section.key} {...section} defaultOpen={section.key === ownLevel.key} />
		));
	};

	return (
		<ResourceLayout title="Resources">
			<div className="flex flex-wrap items-center gap-3 pt-4">
				<Link to="/resources/saved" className={secondaryButton}>
					Saved files{savedCount > 0 && ` (${savedCount})`}
				</Link>
				<button type="button" onClick={() => setIsUploadOpen(true)} disabled={!isOnline} className={primaryButton}>
					Upload a file
				</button>
			</div>
			{renderBody()}
			<FileForm name={userInfo?.name} userId={userInfo?._id} show={isUploadOpen} onClose={() => setIsUploadOpen(false)} />
		</ResourceLayout>
	);
};

export default Resources;
