import { getFileUrl, getMimeType } from "../utils/resources";

// The API host sleeps when idle and can take most of a minute to wake up
const STALL_TIMEOUT_MS = 90000;

export class DownloadError extends Error {
	/** @param {"network"|"busy"|"missing"|"server"|"storage"} code */
	constructor(code) {
		super(code);
		this.name = "DownloadError";
		this.code = code;
	}
}

const codeForStatus = (status) => {
	if (status === 404) return "missing";
	if (status === 429) return "busy";
	return "server";
};

/** Fetch a resource's bytes, reporting progress. Rejects with a DownloadError, or an AbortError if `signal` aborts. */
export const downloadFile = async (resource, { signal, onProgress } = {}) => {
	const request = new AbortController();
	const cancel = () => request.abort();
	if (signal?.aborted) cancel();
	signal?.addEventListener("abort", cancel);

	let stallTimer;
	const resetStallTimer = () => {
		clearTimeout(stallTimer);
		stallTimer = setTimeout(cancel, STALL_TIMEOUT_MS);
	};

	try {
		resetStallTimer();
		const response = await fetch(getFileUrl(resource), { signal: request.signal });
		if (!response.ok) throw new DownloadError(codeForStatus(response.status));

		const total = Number(response.headers.get("content-length")) || resource.size || 0;
		const reader = response.body.getReader();
		const chunks = [];
		let received = 0;
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			chunks.push(value);
			received += value.length;
			resetStallTimer();
			onProgress?.(received, total);
		}
		if (!received) throw new DownloadError("server");
		return new Blob(chunks, { type: getMimeType(resource.title) });
	} catch (error) {
		if (signal?.aborted) throw new DOMException("Download cancelled", "AbortError");
		if (error instanceof DownloadError) throw error;
		throw new DownloadError("network");
	} finally {
		clearTimeout(stallTimer);
		signal?.removeEventListener("abort", cancel);
	}
};

export const describeDownloadError = (code) =>
	({
		network: "The connection dropped. Check your network and try again.",
		busy: "Too many downloads from your network right now. Try again in 15 minutes.",
		missing: "This file is no longer available on the server.",
		server: "The server couldn't send this file. Try again shortly.",
		storage: "Your device is out of space for saved files. Remove some and try again.",
	})[code] ?? "This file couldn't be saved. Try again.";
