import { useContext, useState, useEffect } from "react";
import axios from "axios";
import NotesContext from "../context/NotesContext";

const TableData = () => {
    const { data, setData } = useContext(NotesContext);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totals, setTotals] = useState({});
    const [loading, setLoading] = useState(false);
    const itemsPerPage = 10;

    // Fetch data and totals from backend
    const fetchData = async (page = 1) => {
        try {
            setLoading(true);
            const res = await axios.get(
                `http://192.168.1.20:5000/api/upload/fileData?page=${page}&limit=${itemsPerPage}`
            );

            // Backend returns paginated data and totals
            const rows = res?.data?.data.map((item) => item.data);
            setData(rows);
            setCurrentPage(res?.data?.page);
            setTotalPages(res?.data?.totalPages);
            setTotals(res?.data?.totals); // { dueAmount, paidAmount, concession, scholarship, refund }
        } catch (err) {
            console.error("Failed to fetch data:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData(currentPage);
    }, [currentPage]);

    const nextPage = () => currentPage < totalPages && setCurrentPage((p) => p + 1);
    const prevPage = () => currentPage > 1 && setCurrentPage((p) => p - 1);

    // Generate page options in steps of 50
    const pageOptions = [];
    for (let i = 1; i <= totalPages; i += 50) pageOptions.push(i);

    return (
        <div className="sticky top-0">
            {loading && <p className="text-center my-4">Loading data...</p>}

            {/* Totals */}
            {totals && Object.keys(totals).length > 0 && (
                <div className="bg-gray-100 p-4 rounded-lg mb-4 text-gray-700 flex flex-col  gap-4">
                    <div className="flex justify-between font-semibold gap-4 flex-wrap">
                        <div className="flex items-center gap-2">  <span className="text-[17px] opacity-85">Count of records:</span>   <span className="text-[18px]">{totals?.count}</span> </div>
                        <div className="flex items-center gap-2">  <span className="text-[17px] opacity-85">Sum of Paid Amount:</span> <span className="text-[18px]">{"₹" + totals?.paidAmount}</span>  </div>
                        <div className="flex items-center gap-2">  <span className="text-[17px] opacity-85">Sum of Due Amount: </span> <span className="text-[18px]">{"₹" + totals?.dueAmount}</span></div>

                    </div>
                    <div className="flex justify-between font-semibold gap-4 flex-wrap">
                        <div className="flex items-center gap-2">  <span className="text-[17px] opacity-85">Sum of Concession:</span> <span className="text-[18px]">{"₹" + totals?.concession}</span>  </div>
                        <div className="flex items-center gap-2 ">  <span className="text-[17px] opacity-85">Sum of Scholarship:</span> <span className="text-[18px]">{"₹" + totals?.scholarship}</span>  </div>
                        <div className="flex items-center gap-2 "> <span className="text-[17px] opacity-85">Sum of Refund:</span> <span className="text-[18px]">{"₹" + totals?.refund}</span>  </div>

                    </div>
                </div>
            )}

            {/* Data Table */}
            {data?.length > 0 ? (
                <>
                    <div className="w-full overflow-x-auto max-h-[620px] ">
                        <table className="min-w-full text-sm border border-gray-200 rounded-lg">
                            <thead className="bg-gray-100 text-gray-700 sticky top-0 z-10">
                                <tr>
                                    {Object.keys(data[0]).map((key, i) => (
                                        <th
                                            key={i}
                                            className="py-2 px-3 text-left border-b min-w-[200px] sticky top-0 bg-gray-100 z-10"
                                        >
                                            {key}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {data.map((row, i) => (
                                    <tr key={i} className="hover:bg-blue-50 transition-colors border-b">
                                        {Object.values(row).map((value, j) => (
                                            <td key={j} className="py-2 px-3">
                                                {value}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {/* Pagination */}

                    </div>
                    <div className="flex  justify-between items-center my-4 px-6 flex-wrap">
                        <button
                            onClick={prevPage}
                            disabled={currentPage === 1}
                            className={`px-3 py-1 border rounded-lg ${currentPage === 1 ? "opacity-50 cursor-not-allowed" : "hover:bg-gray-100"
                                }`}
                        >
                            Prev
                        </button>

                        <span className="text-gray-600">
                            Page {currentPage} of {totalPages}
                        </span>

                        <select
                            value={currentPage}
                            onChange={(e) => setCurrentPage(Number(e.target.value))}
                            className="border-2 border-gray-500 px-2 py-1 rounded-lg"
                        >
                            {pageOptions.map((p) => (
                                <option key={p} value={p}>
                                    {p}
                                </option>
                            ))}
                        </select>

                        <button
                            onClick={nextPage}
                            disabled={currentPage === totalPages}
                            className={`px-3 py-1 border rounded-lg ${currentPage === totalPages ? "opacity-50 cursor-not-allowed" : "hover:bg-gray-100"
                                }`}
                        >
                            Next
                        </button>
                    </div>
                </>


            ) : (
                !loading && (
                    <div className="mt-6 w-full text-center border border-gray-200 rounded-lg p-6 bg-gray-50 text-gray-600">
                        No data found. Please upload a CSV or Excel file to view data.
                    </div>
                )
            )}
        </div>
    );
};

export default TableData;
