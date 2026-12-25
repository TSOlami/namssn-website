import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import apiClient from '../../utils/apiClient';
import { toast } from "react-toastify";
import { useFormik } from "formik";
import * as Yup from 'yup';
import { BiUpload } from "react-icons/bi";
import { FaXmark } from "react-icons/fa6";
import Select from "../Select";
import { getResourcesUrl } from "../../config/api";
import { apiSlice } from "../../redux/slices/apiSlice";

const FileForm = (props) => {
    // Get the user info from the redux store
    const userInfo = useSelector((state) => state.auth.userInfo);
    const dispatch = useDispatch();
    const [progress, setProgress] = useState(0);

    const textStyle = "font-bold font-roboto text-lg"
    const errorStyle = "text-red-500 text-sm";
    const [isLoading, setIsLoading] = useState(false);
    const [inputValue, setInputValue] = useState("");
    const [fileName, setFileName] = useState("Select File");
    const [selectedOption1, setSelectedOption1] = useState("100 Level");
    const [selectedOption2] = useState("option1");
    const handleSelectChange1 = (e) => {
        setSelectedOption1(e.target.value);
        };

    const { show, onClose } = props;
    useEffect(() => {
        if (!show) return undefined;
        const closeOnEscape = (event) => event.key === "Escape" && onClose();
        document.addEventListener("keydown", closeOnEscape);
        return () => document.removeEventListener("keydown", closeOnEscape);
    }, [show, onClose]);

    const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB hard cap for unreliable networks

    const validationSchema = Yup.object().shape({
        file: Yup.mixed().required('Choose a file to upload')
        .test('fileSize', 'File is too large (max 50MB)', (value) => !value || value.size <= MAX_FILE_SIZE_BYTES)
        .test('fileType', 'Videos are not allowed', (value) => !value?.type?.startsWith('video'))
    });

    const formik = useFormik({
        initialValues: {
            file: null,
        },
        validationSchema: validationSchema,
        onSubmit: async (values) => {
            if (userInfo?.isVerified === true) {
                setIsLoading(true);
                setProgress(0);
                const date = new Date();
                const formData = new FormData();
                formData.append('file', values.file);
                formData.append('userId', props.userId);
                formData.append('uploaderName', props.name);
                formData.append('description', inputValue);
                formData.append('date', date);
                formData.append('semester', selectedOption1);
                formData.append('course', selectedOption2)
                try {

                    await toast.promise(apiClient.post(getResourcesUrl().replace(/\/$/, ''), formData, {
                        // Large uploads on slow networks outlast the default 30s
                        timeout: 0,
                        onUploadProgress: (event) => {
                            if (!event.total) return;
                            setProgress(Math.round((event.loaded * 100) / event.total));
                        },
                    }), {
                        pending: 'Uploading file...',
                        success: 'File uploaded successfully',
                    });
                    setIsLoading(false);
                    formik.resetForm();
                    setInputValue("");
                    setFileName("Select File");
                    dispatch(apiSlice.util.invalidateTags(["Resource"]));
                    onClose();
                } catch (err) {
                    toast.error(err?.response?.data?.message || "The file didn't upload. Check your connection and try again.")
                    setIsLoading(false);
                }
            } else {
                toast.error("Only verified students are eligible to upload resources")
            }
        },
    });

    if(show) {
        return (
            <div role="dialog" aria-modal="true" aria-labelledby="upload-title" className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-full w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
                <form onSubmit={formik.handleSubmit}>
                    <div className="mb-4 flex items-center justify-between">
                        <h2 id="upload-title" className="text-lg font-bold">Upload a file</h2>
                        <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-xl text-gray-700 hover:bg-gray-100">
                            <FaXmark aria-hidden="true" />
                        </button>
                    </div>
                    <div>
                        <Select
                            label="Level"
                            value={selectedOption1}
                            onChange={handleSelectChange1}
                            name="dropdown1"
                            options={[
                                { value: "100 Level", label: "Year 1" },
                                { value: "200 Level", label: "Year 2" },
                                { value: "300 Level", label: "Year 3" },
                                { value: "400 Level", label: "Year 4" },
                                { value: "500 Level", label: "Year 5" },
                            ]}
                        />
                    </div>
                    <div className="flex flex-col mt-2 h-[7em]">
                        <span className={textStyle}> File Description </span>
                        <div className="font-roboto h-[100%] w-full mt-1 p-2 border border-gray-400 rounded-md  focus:ring focus:ring-blue-200">
                            <textarea
                            className="w-full resize-y h-full whitespace-wrap outline-none"
                            placeholder="Input file description (optional)"
                            type="text" value={inputValue} maxLength={100} onChange={(e) => setInputValue(e.target.value)} />
                         </div>
                    </div> 
                    <div className="mt-2 flex flex-col">
                        <span className={textStyle}> File </span>
                        <label className="flex justify-between  border border-gray-400 items-center rounded-md w-full h-11 cursor-pointer">
                            <div className="ml-[2em]">
                                {fileName !== "Select File" ? (<span className="font-roboto text-gray-800">
                                    {fileName.length > 20 ? `${fileName.substring(0,15)}...` : fileName}
                                </span>) : (<span className="font-roboto text-gray-400">
                                    {fileName}
                                </span>)}
                            </div>
                            <BiUpload className="mr-[2em]" color="#0f0f0f"/>
                            <input
                            style={{ display: 'none' }} type="file"
                            name="file"
                            onChange={(event) => {
                                formik.setFieldValue("file", event.currentTarget.files[0])
                                if (event.currentTarget.files[0]) {
                                    setFileName(event.currentTarget.files[0].name);
                                }
                            }}
                            onBlur={formik.handleBlur}
                            />
                        </label>
                        {formik.touched.file && formik.errors.file ? (
                            <div className={errorStyle}>{formik.errors.file}</div>
                        ) : null}
                        <p className="mt-1 text-sm text-gray-600">Files over 19 MB open in Telegram and can&apos;t be saved offline.</p>
                    </div> 
                    <div className="flex justify-center mt-4">
                        <button 
                          type="submit" 
                          disabled={isLoading}
                          className={`font-roboto py-2 px-4 bg-blue-600 hover:bg-white hover:border-blue-600 border-2 rounded-lg text-white hover:text-blue-600 ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
                        >
                          {isLoading ? (
                            <span className="flex items-center gap-2">
                              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              Uploading {progress}%
                            </span>
                          ) : 'Upload'}
                        </button>
                    </div>
                </form>
            </div>
            </div>
        )
    }
}

export default FileForm;
