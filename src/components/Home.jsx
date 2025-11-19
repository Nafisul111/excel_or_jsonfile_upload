
import { useContext, useState } from "react";
import axios from "axios";
import NotesContext from "../context/NotesContext";

const Home = () => {
    const [file, setFile] = useState(null);
    const [message, setMessage] = useState("");
    const [progress, setProgress] = useState(0);
    const [uploading, setUploading] = useState(false);

    const { data, setData } = useContext(NotesContext)

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!file) return alert("Please select a file!");

        setMessage("");
        setProgress(0);
        // setData([]);
        setUploading(true);

        const formData = new FormData();
        formData.append("file", file);

        try {
            const response = await axios.post("http://192.168.1.20:5000/api/upload", formData, {
                headers: { "Content-Type": "multipart/form-data" },
                onUploadProgress: (event) => {
                    if (event.total) {
                        const percent = Math.round((event.loaded * 100) / event.total);
                        setProgress(percent < 99 ? percent : 99);
                    }
                },
            });

            const resData = response.data;
            setMessage(resData.message || " File uploaded successfully!");
            setProgress(100);
            // setData(resData.data || []);
        } catch (error) {
            console.error(error);
            setMessage("Upload failed. Please try again.");
        } finally {
            setUploading(false);
        }
    };


    return (
        <div className="flex flex-col items-center gap-6 p-8 bg-white rounded-2xl shadow-xl w-[90%] max-w-3xl mx-auto mt-10 border">
            <h2 className="text-2xl font-bold text-gray-700">Upload CSV / Excel File</h2>

            {/* Upload form */}
            <form
                onSubmit={handleUpload}
                className="flex flex-col sm:flex-row gap-3 w-full justify-center"
            >
                <input
                    type="file"
                    accept=".csv, .xlsx, .xls"
                    onChange={(e) => setFile(e.target.files[0])}
                    disabled={uploading}
                    className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full sm:w-2/3 disabled:opacity-50"
                />
                <button
                    type="submit"
                    disabled={uploading}
                    className={`px-6 py-2 text-white rounded-lg transition duration-200 ${uploading
                        ? "bg-blue-400 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700"
                        }`}
                >
                    {uploading ? "Uploading..." : "Upload"}
                </button>
            </form>

            {/* Progress bar */}
            {progress > 0 && (
                <div className="w-full mt-2">
                    <div className="flex justify-between text-sm text-gray-600 mb-1">
                        <span>{uploading ? "Uploading..." : "Completed"}</span>
                        <span>{progress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3">
                        <div
                            className={`h-3 rounded-full transition-all duration-300 ${progress < 100 ? "bg-blue-500" : "bg-green-500"
                                }`}
                            style={{ width: `${progress}%` }}
                        ></div>
                    </div>
                </div>
            )}

            {message && (
                <p
                    className={`text-sm font-medium mt-2 ${message.includes("❌") ? "text-red-600" : "text-green-600"
                        }`}
                >
                    {message}
                </p>
            )}


        </div>
    );
};

export default Home;
