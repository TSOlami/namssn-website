import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { describeDownloadError } from "../../offline/download";
import { formatBytes, formatUploadDate, getPreviewPath } from "../../utils/resources";
import FileIcon from "./FileIcon";
import ResourceMenu from "./ResourceMenu";
import SaveButton from "./SaveButton";

const titleClass = "line-clamp-3 break-words font-medium text-gray-900 hover:text-blue-800 hover:underline";

const ResourceItem = ({ resource, showLevel = false, hideSave = false }) => {
	const savedSize = useSelector((state) => state.offline.files[resource.id]?.size);
	const job = useSelector((state) => state.offline.jobs[resource.id]);
	const { title, description, level, uploaderName, uploadedAt, size, isLarge } = resource;

	const facts = [
		formatBytes(savedSize ?? size),
		showLevel && (level === "N/A" ? "Telegram" : level),
		uploaderName,
		formatUploadDate(uploadedAt),
	].filter(Boolean);

	return (
		<li className="flex items-start gap-3 py-3">
			<span className="pt-2.5"><FileIcon title={title} /></span>
			<div className="min-w-0 flex-1 py-1">
				{isLarge ? (
					<a href={resource.id} target="_blank" rel="noopener noreferrer" className={titleClass}>{title}</a>
				) : (
					<Link to={getPreviewPath(resource)} state={{ resource }} className={titleClass}>{title}</Link>
				)}
				{description && <p className="mt-0.5 line-clamp-2 break-words text-sm text-gray-700">{description}</p>}
				<p className="mt-0.5 break-words text-sm text-gray-600">{facts.join(" · ")}</p>
				{isLarge && <p className="mt-0.5 text-sm text-gray-600">Large file. Opens in Telegram and can&apos;t be saved here.</p>}
				{job?.status === "failed" && <p role="alert" className="mt-0.5 text-sm text-red-700">{describeDownloadError(job.error)}</p>}
				{job?.status === "waiting" && <p className="mt-0.5 text-sm text-gray-700">Continues when you&apos;re back online.</p>}
			</div>
			{!hideSave && <SaveButton resource={resource} />}
			<ResourceMenu resource={resource} />
		</li>
	);
};

export default ResourceItem;
