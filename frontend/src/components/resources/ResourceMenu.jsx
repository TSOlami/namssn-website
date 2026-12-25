import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { HiDotsVertical } from "react-icons/hi";
import apiClient from "../../utils/apiClient";
import { getApiUrl } from "../../config/api";
import { apiSlice } from "../../redux/slices/apiSlice";
import { removeSaved } from "../../redux/slices/offlineSlice";
import { readBlob } from "../../offline/db";
import { exportBlob } from "../../offline/exportBlob";
import { downloadFile, describeDownloadError } from "../../offline/download";
import { getFileUrl, getPreviewPath } from "../../utils/resources";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { ConfirmDialog } from "../ConfirmDialog";

const itemClass = "flex min-h-[44px] w-full items-center px-4 text-left text-sm hover:bg-gray-100 focus-visible:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-500";

const isCancelled = (error) => error?.name === "AbortError";

const ResourceMenu = ({ resource, blob, onDeleted }) => {
	const dispatch = useDispatch();
	const isOnline = useOnlineStatus();
	const userInfo = useSelector((state) => state.auth.userInfo);
	const isSaved = useSelector((state) => Boolean(state.offline.files[resource.id]));
	const [isOpen, setIsOpen] = useState(false);
	const [confirming, setConfirming] = useState(null);
	const rootRef = useRef(null);
	const toggleRef = useRef(null);

	const canDelete = userInfo && (userInfo.role === "admin" || (resource.uploaderId && resource.uploaderId === userInfo._id));
	const hasLocalCopy = Boolean(blob) || isSaved;

	useEffect(() => {
		if (!isOpen) return undefined;
		const closeOutside = (event) => {
			if (!rootRef.current?.contains(event.target)) setIsOpen(false);
		};
		const closeOnEscape = (event) => {
			if (event.key !== "Escape") return;
			setIsOpen(false);
			toggleRef.current?.focus();
		};
		document.addEventListener("pointerdown", closeOutside);
		document.addEventListener("keydown", closeOnEscape);
		return () => {
			document.removeEventListener("pointerdown", closeOutside);
			document.removeEventListener("keydown", closeOnEscape);
		};
	}, [isOpen]);

	const getLocalCopy = async () => blob ?? (isSaved ? readBlob(resource.id) : undefined);

	const handleExport = async () => {
		const local = await getLocalCopy();
		if (local) return exportBlob(local, resource.title);
		const download = downloadFile(resource).then((file) => exportBlob(file, resource.title));
		return toast.promise(download, {
			pending: "Downloading file",
			success: "Downloaded to your device",
			error: { render: ({ data }) => describeDownloadError(data?.code) },
		}).catch(() => {});
	};

	// Sends the file itself when possible, so classmates can pass notes around without data
	const handleSendFile = async () => {
		try {
			const local = await getLocalCopy();
			const file = local && new File([local], resource.title, { type: local.type });
			if (file && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
			return toast.info("This browser can't send this type of file. Use Download, then share it from your files.");
		} catch (error) {
			return isCancelled(error) ? undefined : toast.error("The file couldn't be sent. Try again.");
		}
	};

	const handleShareLink = async () => {
		const url = resource.isLarge ? resource.id : window.location.origin + getPreviewPath(resource);
		try {
			if (navigator.share) return await navigator.share({ title: resource.title, url });
			await navigator.clipboard.writeText(url);
			return toast.success("Link copied");
		} catch (error) {
			return isCancelled(error) ? undefined : toast.error("The link couldn't be shared. Try again.");
		}
	};

	const handleRemove = () => dispatch(removeSaved(resource.id)).catch(() => toast.error("The saved copy couldn't be removed. Try again."));

	const handleDelete = async () => {
		const url = resource.isLarge ? getApiUrl(`/api/v1/users/resources/${encodeURIComponent(resource.id)}`) : getFileUrl(resource);
		try {
			const { data } = await apiClient.delete(url);
			if (data !== "Access Approved") return toast.error("You don't have permission to delete this file.");
			dispatch(apiSlice.util.invalidateTags(["Resource"]));
			toast.success("File deleted");
			return onDeleted?.();
		} catch {
			return toast.error("The file couldn't be deleted. Try again.");
		}
	};

	const choose = (action) => () => {
		setIsOpen(false);
		action();
	};

	return (
		<div ref={rootRef} className="relative flex-shrink-0">
			<button
				ref={toggleRef}
				type="button"
				onClick={() => setIsOpen((open) => !open)}
				aria-expanded={isOpen}
				aria-label={`More options for ${resource.title}`}
				className="flex h-11 w-11 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 active:bg-gray-200"
			>
				<HiDotsVertical aria-hidden="true" className="h-5 w-5" />
			</button>
			{isOpen && (
				<div className="absolute right-0 top-full z-20 w-56 overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
					{!resource.isLarge && (
						<button type="button" className={itemClass} disabled={!isOnline && !hasLocalCopy} onClick={choose(handleExport)}>
							Download to device
						</button>
					)}
					{hasLocalCopy && navigator.canShare && (
						<button type="button" className={itemClass} onClick={choose(handleSendFile)}>Send file</button>
					)}
					<button type="button" className={itemClass} onClick={choose(handleShareLink)}>Share link</button>
					{isSaved && (
						<button type="button" className={itemClass} onClick={choose(() => setConfirming("remove"))}>Remove saved copy</button>
					)}
					{canDelete && (
						<button type="button" className={`${itemClass} text-red-700`} disabled={!isOnline} onClick={choose(() => setConfirming("delete"))}>
							Delete for everyone
						</button>
					)}
				</div>
			)}
			<ConfirmDialog
				isOpen={confirming === "remove"}
				onClose={() => setConfirming(null)}
				onConfirm={handleRemove}
				title="Remove saved copy?"
				message="You'll need internet to open this file again."
				confirmLabel="Remove"
			/>
			<ConfirmDialog
				isOpen={confirming === "delete"}
				onClose={() => setConfirming(null)}
				onConfirm={handleDelete}
				title="Delete for everyone?"
				message={`"${resource.title}" will be removed from the library for all students. This can't be undone.`}
				confirmLabel="Delete file"
			/>
		</div>
	);
};

export default ResourceMenu;
