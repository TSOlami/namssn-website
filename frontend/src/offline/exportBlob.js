/** Put a copy in the device's Downloads, where other apps can open it. */
export const exportBlob = (blob, title) => {
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = title;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 60000);
};
