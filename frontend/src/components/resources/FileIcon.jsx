import {
	FaRegFile, FaRegFileExcel, FaRegFileImage, FaRegFileLines, FaRegFilePdf, FaRegFilePowerpoint, FaRegFileWord,
} from "react-icons/fa6";
import { getFileKind } from "../../utils/resources";

const ICONS = {
	pdf: [FaRegFilePdf, "text-red-600"],
	word: [FaRegFileWord, "text-blue-700"],
	slides: [FaRegFilePowerpoint, "text-orange-600"],
	sheet: [FaRegFileExcel, "text-green-700"],
	image: [FaRegFileImage, "text-purple-700"],
	text: [FaRegFileLines, "text-gray-600"],
	other: [FaRegFile, "text-gray-600"],
};

const FileIcon = ({ title }) => {
	const [Icon, color] = ICONS[getFileKind(title)];
	return <Icon aria-hidden="true" className={`h-6 w-6 flex-shrink-0 ${color}`} />;
};

export default FileIcon;
