import { describe, expect, it } from "vitest";
import { formatBytes, getFileKind, getFileUrl, getIdFromLegacyUrl, getPreviewPath, toResource } from "../../src/utils/resources";

describe("resource helpers", () => {
	it("flattens an API entry and treats Telegram links as large files", () => {
		expect(toResource({ abc: { title: "Notes.PDF", semester: "200 Level", isLarge: false } }))
			.toMatchObject({ id: "abc", title: "Notes.PDF", level: "200 Level", isLarge: false });
		expect(toResource({ "https://t.me/c/1/2": { title: "Big.pdf" } }).isLarge).toBe(true);
		expect(toResource({})).toBeNull();
	});

	it("escapes titles in links", () => {
		const resource = { id: "abc", title: "A+B & 50%?.pdf" };
		expect(getFileUrl(resource)).toMatch(/\/abc\+A%2BB%20%26%2050%25%3F\.pdf$/);
		expect(getPreviewPath(resource)).toBe("/resources/preview/A%2BB%20%26%2050%25%3F.pdf?id=abc");
	});

	it("takes only a file id from old preview links", () => {
		expect(getIdFromLegacyUrl("https://api.example.com/api/v1/users/resources/abc-1_2+Notes.pdf")).toBe("abc-1_2");
		expect(getIdFromLegacyUrl("https://evil.example/page.html")).toBeNull();
	});

	it("names kinds and sizes", () => {
		expect(["a.pdf", "a.PPTX", "a.xls", "notes"].map(getFileKind)).toEqual(["pdf", "slides", "sheet", "other"]);
		expect([formatBytes(900), formatBytes(2.44 * 1048576), formatBytes(15 * 1048576)]).toEqual(["1 KB", "2.4 MB", "15 MB"]);
	});
});
