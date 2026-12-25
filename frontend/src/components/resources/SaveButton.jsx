import { useDispatch, useSelector } from "react-redux";
import { FaCheck } from "react-icons/fa6";
import { cancelSave, canSave, saveForOffline, storeFile } from "../../redux/slices/offlineSlice";
import { describeDownloadError } from "../../offline/download";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { toast } from "react-toastify";

const base = "relative flex h-11 w-[4.5rem] flex-shrink-0 items-center justify-center overflow-hidden rounded-lg text-sm font-medium tabular-nums";

/**
 * Saves one file to the device and shows where that stands.
 * Pass `blob` when the bytes are already loaded so saving costs no extra data.
 */
const SaveButton = ({ resource, blob }) => {
	const dispatch = useDispatch();
	const isOnline = useOnlineStatus();
	const isReady = useSelector((state) => state.offline.ready);
	const isSaved = useSelector((state) => Boolean(state.offline.files[resource.id]));
	const job = useSelector((state) => state.offline.jobs[resource.id]);

	if (!canSave(resource) || !isReady) return null;

	if (isSaved) {
		return (
			<span className={`${base} gap-1.5 text-green-800`}>
				<FaCheck aria-hidden="true" /> Saved
			</span>
		);
	}

	if (job && job.status !== "failed") {
		const label = { queued: "Queued", waiting: "Waiting" }[job.status] ?? (job.percent === null ? "Saving" : `${job.percent}%`);
		return (
			<button
				type="button"
				onClick={() => dispatch(cancelSave(resource.id))}
				aria-label={`${label}. Cancel saving ${resource.title}`}
				title="Cancel"
				className={`${base} border border-blue-700 text-blue-900 active:bg-blue-50`}
			>
				<span
					aria-hidden="true"
					className="absolute inset-0 origin-left bg-blue-100 transition-transform duration-200 ease-out"
					style={{ transform: `scaleX(${(job.percent ?? 0) / 100})` }}
				/>
				<span className="relative">{label}</span>
			</button>
		);
	}

	const handleSave = () => {
		if (!blob) return dispatch(saveForOffline(resource));
		return dispatch(storeFile(resource, blob)).catch((error) => toast.error(describeDownloadError(error.code)));
	};

	return (
		<button
			type="button"
			onClick={handleSave}
			disabled={!isOnline && !blob}
			aria-label={`${job ? "Retry saving" : "Save"} ${resource.title} for offline use`}
			className={`${base} border border-gray-400 text-gray-900 hover:border-blue-700 hover:text-blue-800 active:bg-gray-100 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-500`}
		>
			{job ? "Retry" : "Save"}
		</button>
	);
};

export default SaveButton;
