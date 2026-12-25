import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { deleteFile, listSaved, requestPersistence, saveFile } from "../../offline/db";
import { DownloadError, downloadFile } from "../../offline/download";

const MAX_PARALLEL = 2;
const RETRY_DELAYS_MS = [1000, 4000];

const initialState = {
	// False until the device's saved files have been read
	ready: false,
	// Saved files by id. Bytes stay in IndexedDB.
	files: {},
	// Downloads by id: { resource, status: queued | downloading | waiting | failed, percent, error }
	jobs: {},
};

export const loadSavedFiles = createAsyncThunk("offline/load", listSaved);

const offlineSlice = createSlice({
	name: "offline",
	initialState,
	reducers: {
		jobQueued(state, { payload: resource }) {
			state.jobs[resource.id] = { resource, status: "queued", percent: null, error: null };
		},
		jobUpdated(state, { payload: { id, ...changes } }) {
			if (state.jobs[id]) Object.assign(state.jobs[id], changes);
		},
		jobRemoved(state, { payload: id }) {
			delete state.jobs[id];
		},
		fileSaved(state, { payload: file }) {
			state.files[file.id] = file;
			delete state.jobs[file.id];
		},
		fileRemoved(state, { payload: id }) {
			delete state.files[id];
		},
	},
	extraReducers(builder) {
		builder
			.addCase(loadSavedFiles.fulfilled, (state, { payload }) => {
				payload.forEach((file) => { state.files[file.id] = file; });
				state.ready = true;
			})
			// Storage can be blocked (some private windows). The app still works online.
			.addCase(loadSavedFiles.rejected, (state) => { state.ready = true; });
	},
});

const { jobQueued, jobUpdated, jobRemoved, fileSaved, fileRemoved } = offlineSlice.actions;

const controllers = new Map();

const wait = (ms, signal) =>
	new Promise((resolve) => {
		const timer = setTimeout(resolve, ms);
		signal.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
	});

const downloadWithRetry = async (resource, options) => {
	for (let attempt = 0; ; attempt += 1) {
		try {
			return await downloadFile(resource, options);
		} catch (error) {
			const canRetry = error.code === "network" && navigator.onLine && attempt < RETRY_DELAYS_MS.length;
			if (!canRetry) throw error;
			await wait(RETRY_DELAYS_MS[attempt], options.signal);
		}
	}
};

/** Store bytes that are already in memory, e.g. a file open in the viewer. */
export const storeFile = (resource, blob) => async (dispatch) => {
	try {
		dispatch(fileSaved(await saveFile(resource, blob)));
	} catch {
		throw new DownloadError("storage");
	}
};

const runJob = (resource) => async (dispatch) => {
	const { id } = resource;
	const controller = new AbortController();
	controllers.set(id, controller);
	dispatch(jobUpdated({ id, status: "downloading", percent: null, error: null }));

	let lastPercent = null;
	const onProgress = (received, total) => {
		const percent = total ? Math.min(99, Math.floor((received / total) * 100)) : null;
		if (percent !== lastPercent) {
			lastPercent = percent;
			dispatch(jobUpdated({ id, percent }));
		}
	};

	try {
		const blob = await downloadWithRetry(resource, { signal: controller.signal, onProgress });
		if (!controller.signal.aborted) await dispatch(storeFile(resource, blob));
	} catch (error) {
		if (!controller.signal.aborted) {
			const isWaiting = error.code === "network" && !navigator.onLine;
			dispatch(jobUpdated({ id, status: isWaiting ? "waiting" : "failed", percent: null, error: error.code ?? "server" }));
		}
	} finally {
		// A cancelled file can be queued again before this settles; leave the newer run alone
		if (controllers.get(id) === controller) controllers.delete(id);
		dispatch(runQueue());
	}
};

const runQueue = () => (dispatch, getState) => {
	while (controllers.size < MAX_PARALLEL) {
		const next = Object.values(getState().offline.jobs)
			.find((job) => job.status === "queued" && !controllers.has(job.resource.id));
		if (!next) return;
		dispatch(runJob(next.resource));
	}
};

export const canSave = (resource) => Boolean(resource) && !resource.isLarge;

export const saveForOffline = (resources) => (dispatch, getState) => {
	const { files, jobs } = getState().offline;
	const pending = [resources].flat().filter(
		(resource) => canSave(resource) && !files[resource.id] && !["queued", "downloading"].includes(jobs[resource.id]?.status)
	);
	if (!pending.length) return;
	requestPersistence();
	pending.forEach((resource) => dispatch(jobQueued(resource)));
	dispatch(runQueue());
};

export const cancelSave = (id) => (dispatch) => {
	dispatch(jobRemoved(id));
	controllers.get(id)?.abort();
};

/** Pick up downloads that stopped because the connection went away. */
export const resumeWaiting = () => (dispatch, getState) => {
	Object.values(getState().offline.jobs)
		.filter((job) => job.status === "waiting")
		.forEach((job) => dispatch(jobQueued(job.resource)));
	dispatch(runQueue());
};

export const removeSaved = (id) => async (dispatch) => {
	await deleteFile(id);
	dispatch(fileRemoved(id));
};

export default offlineSlice.reducer;
