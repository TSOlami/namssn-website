import { getResourcesUrl } from "../config/api";

export const LEVELS = ["100 Level", "200 Level", "300 Level", "400 Level", "500 Level"];
export const TELEGRAM_KEY = "N/A";

const MIME_TYPES = {
	pdf: "application/pdf",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	png: "image/png",
	txt: "text/plain",
	doc: "application/msword",
	docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	ppt: "application/vnd.ms-powerpoint",
	pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
	xls: "application/vnd.ms-excel",
	xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

const KINDS = {
	pdf: "pdf",
	jpg: "image", jpeg: "image", png: "image",
	txt: "text",
	doc: "word", docx: "word",
	ppt: "slides", pptx: "slides",
	xls: "sheet", xlsx: "sheet",
};

const extensionOf = (title = "") => (title.includes(".") ? title.split(".").pop().toLowerCase() : "");

export const getFileKind = (title) => KINDS[extensionOf(title)] ?? "other";
export const getMimeType = (title) => MIME_TYPES[extensionOf(title)] ?? "application/octet-stream";
export const isOfficeKind = (kind) => ["word", "slides", "sheet"].includes(kind);

/** The API sends each resource as { [telegramFileId]: details }. Flatten it to one plain object. */
export const toResource = (entry) => {
	const id = Object.keys(entry ?? {})[0];
	const details = id && entry[id];
	if (!details) return null;
	return {
		id,
		title: details.title || "Untitled file",
		description: details.description || "",
		level: details.semester || "",
		uploaderName: details.uploaderUsername || "",
		uploaderId: details.uploaderId || null,
		uploadedAt: details.date || "",
		size: details.size || null,
		// Files over Telegram's 20MB bot limit are stored as a t.me link instead of a file id
		isLarge: details.isLarge === true || id.startsWith("http"),
	};
};

export const toResources = (entries) => (Array.isArray(entries) ? entries.map(toResource).filter(Boolean) : []);

const resourceBase = () => getResourcesUrl().replace(/\/$/, "");

export const getFileUrl = ({ id, title }) => `${resourceBase()}/${encodeURIComponent(id)}+${encodeURIComponent(title)}`;

export const getPreviewPath = ({ id, title }) =>
	`/resources/preview/${encodeURIComponent(title)}?id=${encodeURIComponent(id)}`;

/** Links shared before previews used ?id= carried the whole file URL. Only the id is taken from it. */
export const getIdFromLegacyUrl = (fileUrl) => {
	if (typeof fileUrl !== "string") return null;
	const id = fileUrl.split("/resources/").pop().split("+")[0];
	return /^[\w-]+$/.test(id) ? id : null;
};

export const formatBytes = (bytes) => {
	if (!bytes) return "";
	if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
	const megabytes = bytes / (1024 * 1024);
	return `${megabytes < 10 ? megabytes.toFixed(1) : Math.round(megabytes)} MB`;
};

export const formatUploadDate = (value) => {
	const date = new Date(value);
	if (!value || Number.isNaN(date.getTime())) return "";
	return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

export const matchesSearch = (resource, query) => {
	const needle = query.trim().toLowerCase();
	return !needle || `${resource.title} ${resource.description}`.toLowerCase().includes(needle);
};
