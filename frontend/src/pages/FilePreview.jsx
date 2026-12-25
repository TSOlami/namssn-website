import { Suspense, lazy, useEffect, useState } from "react";
import { useSelector, useStore } from "react-redux";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { IoChevronBackSharp } from "react-icons/io5";
import { ResourceMenu, ResourceNotice, SaveButton } from "../components/resources";
import { primaryButton } from "../components/resources/styles";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { readBlob } from "../offline/db";
import { describeDownloadError, downloadFile } from "../offline/download";
import { exportBlob } from "../offline/exportBlob";
import { getFileKind, getFileUrl, getIdFromLegacyUrl, isOfficeKind } from "../utils/resources";

const PdfViewer = lazy(() => import("../components/pdf/PdfViewer"));

const OFFICE_VIEWER = "https://view.officeapps.live.com/op/embed.aspx?src=";

/** Read the saved copy if there is one, otherwise download the file. */
const useFile = (resource, isEnabled) => {
	const store = useStore();
	const isReady = useSelector((state) => state.offline.ready);
	const [attempt, setAttempt] = useState(0);
	const [file, setFile] = useState({ status: "loading" });
	const { id, title } = resource;

	useEffect(() => {
		if (!isReady || !isEnabled) return undefined;
		const controller = new AbortController();
		const update = (next) => { if (!controller.signal.aborted) setFile(next); };

		(async () => {
			update({ status: "loading" });
			try {
				const saved = store.getState().offline.files[id] && (await readBlob(id).catch(() => null));
				const blob = saved || (await downloadFile({ id, title }, {
					signal: controller.signal,
					onProgress: (received, total) => total && update({ status: "loading", percent: Math.floor((received / total) * 100) }),
				}));
				update({ status: "ready", blob });
			} catch (error) {
				update({ status: "failed", error: error.code });
			}
		})();

		return () => controller.abort();
	}, [store, isReady, isEnabled, id, title, attempt]);

	return { ...file, retry: () => setAttempt((count) => count + 1) };
};

const ImageView = ({ blob, title }) => {
	const [url, setUrl] = useState(null);
	useEffect(() => {
		const objectUrl = URL.createObjectURL(blob);
		setUrl(objectUrl);
		return () => URL.revokeObjectURL(objectUrl);
	}, [blob]);
	return (
		<div className="flex h-full items-center justify-center overflow-auto bg-gray-200 p-2">
			{url && <img src={url} alt={title} className="max-h-full max-w-full object-contain" />}
		</div>
	);
};

const TextView = ({ blob }) => {
	const [text, setText] = useState("");
	useEffect(() => {
		let isActive = true;
		blob.text().then((content) => { if (isActive) setText(content); });
		return () => { isActive = false; };
	}, [blob]);
	return <pre className="mx-auto h-full max-w-3xl overflow-auto whitespace-pre-wrap break-words p-4 font-roboto">{text}</pre>;
};

const ExternalAppNotice = ({ title, blob, reason }) => (
	<ResourceNotice
		title={reason}
		action={<button type="button" onClick={() => exportBlob(blob, title)} className={primaryButton}>Download to device</button>}
	>
		Download it, then open it from your device&apos;s files with an app such as WPS Office.
	</ResourceNotice>
);

const FileContent = ({ resource, kind, blob }) => {
	const [hasFailed, setHasFailed] = useState(false);
	const { title } = resource;
	if (hasFailed) return <ExternalAppNotice title={title} blob={blob} reason="This PDF can't be shown here" />;
	if (kind === "pdf") return <PdfViewer blob={blob} onError={() => setHasFailed(true)} />;
	if (kind === "image") return <ImageView blob={blob} title={title} />;
	if (kind === "text") return <TextView blob={blob} />;
	return <ExternalAppNotice title={title} blob={blob} reason="This file opens in another app" />;
};

const Loading = ({ percent }) => (
	<p role="status" className="py-16 text-center tabular-nums text-gray-700">
		{percent ? `Loading file, ${percent}%` : "Loading file"}
	</p>
);

const Preview = ({ resource }) => {
	const navigate = useNavigate();
	const location = useLocation();
	const isOnline = useOnlineStatus();
	const isReady = useSelector((state) => state.offline.ready);
	const isSaved = useSelector((state) => Boolean(state.offline.files[resource.id]));
	const kind = getFileKind(resource.title);
	// Office's hosted viewer needs internet and fetches the file itself
	const usesOfficeViewer = isOfficeKind(kind) && isOnline && isReady && !isSaved;
	const { status, blob, percent, error, retry } = useFile(resource, isReady && !usesOfficeViewer);

	const goBack = () => (location.key === "default" ? navigate("/resources", { replace: true }) : navigate(-1));

	const renderBody = () => {
		if (usesOfficeViewer) {
			return <iframe title={resource.title} src={OFFICE_VIEWER + encodeURIComponent(getFileUrl(resource))} className="h-full w-full border-0" />;
		}
		if (status === "failed") {
			return (
				<ResourceNotice
					title={isOnline ? "The file didn't load" : "This file isn't saved on this device"}
					action={<button type="button" onClick={retry} className={primaryButton}>Try again</button>}
				>
					{isOnline ? describeDownloadError(error) : "Connect to the internet to open it, then tap Save to keep it."}
				</ResourceNotice>
			);
		}
		if (status !== "ready") return <Loading percent={percent} />;
		return (
			<Suspense fallback={<Loading />}>
				<FileContent resource={resource} kind={kind} blob={blob} />
			</Suspense>
		);
	};

	return (
		<div className="flex h-screen h-[100dvh] flex-col bg-white">
			<header className="relative z-10 flex items-center gap-2 border-b border-gray-200 px-2 pb-1 pt-[calc(0.25rem+env(safe-area-inset-top,0px))]">
				<button type="button" onClick={goBack} aria-label="Go back" className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-xl hover:bg-gray-100 active:bg-gray-200">
					<IoChevronBackSharp aria-hidden="true" />
				</button>
				<h1 className="min-w-0 flex-1 truncate font-medium text-gray-900">{resource.title}</h1>
				<SaveButton resource={resource} blob={blob} />
				<ResourceMenu resource={resource} blob={blob} onDeleted={goBack} />
			</header>
			<main className="min-h-0 flex-1">{renderBody()}</main>
		</div>
	);
};

const FilePreview = () => {
	const { title } = useParams();
	const { state } = useLocation();
	const [searchParams] = useSearchParams();
	const id = searchParams.get("id") || getIdFromLegacyUrl(searchParams.get("fileUrl"));
	const saved = useSelector((store) => store.offline.files[id]);

	if (!id) {
		return <ResourceNotice title="This link is incomplete">Open the file again from Learning Resources.</ResourceNotice>;
	}

	const linked = state?.resource?.id === id ? state.resource : null;
	const resource = linked ?? saved ?? { id, title, description: "", level: "", uploaderName: "", uploaderId: null, uploadedAt: "", size: null, isLarge: false };
	return <Preview key={id} resource={resource} />;
};

export default FilePreview;
