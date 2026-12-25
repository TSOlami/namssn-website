import { openDB } from "idb";

// Details and bytes live in separate stores so listing saved files never loads the files themselves.
const DETAILS = "details";
const BLOBS = "blobs";

let connection;
const getDb = () => {
	connection ??= openDB("namssn-offline", 1, {
		upgrade(db) {
			db.createObjectStore(DETAILS, { keyPath: "id" });
			db.createObjectStore(BLOBS);
		},
		terminated() {
			connection = undefined;
		},
	}).catch((error) => {
		connection = undefined;
		throw error;
	});
	return connection;
};

export const listSaved = async () => (await getDb()).getAll(DETAILS);

export const readBlob = async (id) => (await getDb()).get(BLOBS, id);

/** One transaction for both stores: a file is either fully saved or not saved at all. */
export const saveFile = async (resource, blob) => {
	const details = { ...resource, size: blob.size, savedAt: Date.now() };
	const tx = (await getDb()).transaction([DETAILS, BLOBS], "readwrite");
	await Promise.all([
		tx.objectStore(DETAILS).put(details),
		tx.objectStore(BLOBS).put(blob, resource.id),
		tx.done,
	]);
	return details;
};

export const deleteFile = async (id) => {
	const tx = (await getDb()).transaction([DETAILS, BLOBS], "readwrite");
	await Promise.all([tx.objectStore(DETAILS).delete(id), tx.objectStore(BLOBS).delete(id), tx.done]);
};

/** Ask the browser not to evict saved files when the device runs low on space. */
export const requestPersistence = async () => {
	try {
		if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
	} catch {
		// Best effort: files still save, the browser just keeps the right to clear them
	}
};
