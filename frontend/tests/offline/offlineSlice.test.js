import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import offlineReducer, {
	cancelSave, loadSavedFiles, removeSaved, resumeWaiting, saveForOffline,
} from "../../src/redux/slices/offlineSlice";
import { listSaved, readBlob } from "../../src/offline/db";

const makeStore = () => configureStore({ reducer: { offline: offlineReducer } });
const file = (id, extra) => ({ id, title: `${id}.pdf`, isLarge: false, ...extra });

const respondWith = (body, { status = 200 } = {}) => {
	const chunks = [new TextEncoder().encode(body)];
	return {
		ok: status === 200,
		status,
		headers: new Map([["content-length", String(body.length)]]),
		body: { getReader: () => ({ read: async () => (chunks.length ? { done: false, value: chunks.shift() } : { done: true }) }) },
	};
};

const setOnline = (value) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);

describe("saving files for offline use", () => {
	beforeEach(async () => {
		vi.restoreAllMocks();
		setOnline(true);
		for (const saved of await listSaved()) await makeStore().dispatch(removeSaved(saved.id));
	});

	it("saves bytes and details that a fresh session can read back", async () => {
		global.fetch = vi.fn(async () => respondWith("%PDF"));
		const store = makeStore();
		store.dispatch(saveForOffline(file("a")));
		await vi.waitFor(() => expect(store.getState().offline.files.a).toMatchObject({ size: 4 }));
		expect(store.getState().offline.jobs).toEqual({});

		const nextSession = makeStore();
		await nextSession.dispatch(loadSavedFiles());
		expect(nextSession.getState().offline.files.a.title).toBe("a.pdf");
		expect(await readBlob("a")).toBeDefined();
	});

	it("runs two downloads at a time and skips files it can't or needn't save", async () => {
		const release = [];
		global.fetch = vi.fn(() => new Promise((resolve) => release.push(() => resolve(respondWith("x")))));
		const store = makeStore();
		store.dispatch(saveForOffline([file("a"), file("b"), file("c"), file("big", { isLarge: true })]));
		store.dispatch(saveForOffline(file("a")));
		expect(fetch).toHaveBeenCalledTimes(2);
		release[0]();
		await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
		release[1](); release[2]();
		await vi.waitFor(() => expect(Object.keys(store.getState().offline.files).sort()).toEqual(["a", "b", "c"]));
	});

	it("waits while offline and finishes when the connection returns", async () => {
		setOnline(false);
		global.fetch = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
		const store = makeStore();
		store.dispatch(saveForOffline(file("a")));
		await vi.waitFor(() => expect(store.getState().offline.jobs.a.status).toBe("waiting"));

		setOnline(true);
		global.fetch = vi.fn(async () => respondWith("ok"));
		store.dispatch(resumeWaiting());
		await vi.waitFor(() => expect(store.getState().offline.files.a).toBeDefined());
	});

	it.each([[404, "missing"], [429, "busy"], [502, "server"]])("reports HTTP %i as %s without retrying", async (status, code) => {
		global.fetch = vi.fn(async () => respondWith("", { status }));
		const store = makeStore();
		store.dispatch(saveForOffline(file("a")));
		await vi.waitFor(() => expect(store.getState().offline.jobs.a).toMatchObject({ status: "failed", error: code }));
		expect(fetch).toHaveBeenCalledTimes(1);
		expect(await listSaved()).toEqual([]);
	});

	it("cancels cleanly and lets the next file start", async () => {
		global.fetch = vi.fn((url, { signal }) => new Promise((_, reject) => {
			signal.addEventListener("abort", () => reject(new Error("aborted")));
		}));
		const store = makeStore();
		store.dispatch(saveForOffline([file("a"), file("b"), file("c")]));
		store.dispatch(cancelSave("a"));
		await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
		expect(store.getState().offline.jobs.a).toBeUndefined();
		store.dispatch(cancelSave("b"));
		store.dispatch(cancelSave("c"));
	});
});
