import { useEffect, useRef, useState } from "react";
import { FaMagnifyingGlassMinus, FaMagnifyingGlassPlus } from "react-icons/fa6";
// The viewer reads globals set by the core build, so this import must stay first
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { EventBus, PDFLinkService, PDFViewer } from "pdfjs-dist/legacy/web/pdf_viewer.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/legacy/web/pdf_viewer.css";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

// Caps canvas memory per page so long documents stay open on low-RAM phones
const MAX_CANVAS_PIXELS = 2 ** 23;

const controlClass = "flex h-11 w-11 items-center justify-center rounded-lg text-gray-900 hover:bg-gray-100 active:bg-gray-200";

const PdfViewer = ({ blob, onError }) => {
	const containerRef = useRef(null);
	const viewerRef = useRef(null);
	const onErrorRef = useRef(onError);
	onErrorRef.current = onError;
	const [page, setPage] = useState({ current: 0, total: 0 });

	useEffect(() => {
		const container = containerRef.current;
		const eventBus = new EventBus();
		const linkService = new PDFLinkService({ eventBus, externalLinkTarget: 2 });
		const viewer = new PDFViewer({
			container,
			eventBus,
			linkService,
			annotationEditorMode: pdfjs.AnnotationEditorType.DISABLE,
			maxCanvasPixels: MAX_CANVAS_PIXELS,
		});
		linkService.setViewer(viewer);
		viewerRef.current = viewer;

		let isActive = true;
		let loadingTask;
		let fitsWidth = true;
		const fitWidth = () => { viewer.currentScaleValue = "page-width"; };

		eventBus.on("pagesinit", () => {
			fitWidth();
			setPage({ current: 1, total: viewer.pagesCount });
		});
		eventBus.on("pagechanging", ({ pageNumber }) => setPage({ current: pageNumber, total: viewer.pagesCount }));
		eventBus.on("scalechanging", ({ presetValue }) => { fitsWidth = presetValue === "page-width"; });

		let lastWidth = container.clientWidth;
		const resizeObserver = new ResizeObserver(() => {
			if (container.clientWidth === lastWidth) return;
			lastWidth = container.clientWidth;
			if (viewer.pagesCount && fitsWidth) fitWidth();
		});
		resizeObserver.observe(container);

		(async () => {
			try {
				const data = await blob.arrayBuffer();
				if (!isActive) return;
				loadingTask = pdfjs.getDocument({
					data,
					// Only Symbol and ZapfDingbats are bundled; phones lack them and maths notes need them
					standardFontDataUrl: `${import.meta.env.BASE_URL}pdf-fonts/`,
					useSystemFonts: true,
					isEvalSupported: false,
				});
				const pdf = await loadingTask.promise;
				if (!isActive) return;
				viewer.setDocument(pdf);
				linkService.setDocument(pdf);
			} catch (error) {
				if (isActive) onErrorRef.current(error);
			}
		})();

		return () => {
			isActive = false;
			resizeObserver.disconnect();
			viewer.setDocument(null);
			linkService.setDocument(null);
			loadingTask?.destroy();
		};
	}, [blob]);

	return (
		<div className="flex h-full flex-col">
			<div className="relative min-h-0 flex-1 bg-gray-200">
				<div ref={containerRef} tabIndex={0} aria-label="Document pages" className="absolute inset-0 overflow-auto overscroll-contain">
					<div className="pdfViewer" />
				</div>
				{!page.total && <p role="status" className="absolute inset-x-0 top-1/3 text-center text-gray-700">Opening document</p>}
			</div>
			<div className="flex items-center justify-center gap-2 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom,0px)]">
				<button type="button" onClick={() => viewerRef.current?.decreaseScale()} aria-label="Zoom out" className={controlClass}>
					<FaMagnifyingGlassMinus aria-hidden="true" />
				</button>
				<span className="min-w-[7rem] text-center text-sm tabular-nums text-gray-800">
					{page.total ? `Page ${page.current} of ${page.total}` : ""}
				</span>
				<button type="button" onClick={() => viewerRef.current?.increaseScale()} aria-label="Zoom in" className={controlClass}>
					<FaMagnifyingGlassPlus aria-hidden="true" />
				</button>
			</div>
		</div>
	);
};

export default PdfViewer;
