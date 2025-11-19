const express = require("express");
// const multer = require("multer");
// const csv = require("csv-parser");
// const fs = require("fs");
// const ExcelJS = require("exceljs");
const DynamicData = require("../models/DynamicData.js");
// const BATCH_SIZE = 10000;
const router = express.Router();

// // Multer setup
// const storage = multer.diskStorage({
//   destination: function (req, file, cb) {
//     cb(null, "uploads/");
//   },
//   filename: function (req, file, cb) {
//     cb(null, Date.now() + "-" + file.originalname);
//   },
// });

// const upload = multer({ storage });

// // Optimized route for large files
// router.post("/", upload.single("file"), async (req, res) => {
//   try {
//     const file = req.file;
//     if (!file) return res.status(400).json({ message: "No file uploaded" });

//     const filePath = file.path;
//     let totalCount = 0;

//     //  Handle CSV Files with Stream (FASTEST)
//     if (file.mimetype === "text/csv") {
//       let batch = [];

//       const stream = fs.createReadStream(filePath).pipe(csv());

//       stream.on("data", async (row) => {
//         batch.push({ data: row });

//         if (batch.length >= BATCH_SIZE) {
//           stream.pause(); // avoid overload
//           await DynamicData.insertMany(batch, { ordered: false });
//           totalCount += batch.length;
//           batch = [];
//           stream.resume();
//         }
//       });

//       stream.on("end", async () => {
//         if (batch.length > 0) {
//           await DynamicData.insertMany(batch, { ordered: false });
//           totalCount += batch.length;
//         }
//         // fs.unlinkSync(filePath);
//         res.json({
//           message: "CSV data uploaded successfully (streamed)",
//           count: totalCount,
//         });
//       });

//       stream.on("error", (err) => {
//         console.error("Stream error:", err);
//         fs.unlinkSync(filePath);
//         res.status(500).json({ message: "Error reading CSV file" });
//       });
//     }

//     // Handle Excel Files (Convert to CSV + Stream)
//     else if (
//       file.mimetype ===
//         "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
//       file.mimetype === "application/vnd.ms-excel"
//     ) {
//       const workbook = new ExcelJS.Workbook();
//       await workbook.xlsx.readFile(filePath);
//       const worksheet = workbook.worksheets[0];

//       const tempCsvPath = filePath.replace(/\.(xlsx|xls)$/, ".csv");
//       await workbook.csv.writeFile(tempCsvPath);

//       // Remove original Excel file (save disk space)
//       fs.unlinkSync(filePath);

//       // Now stream the converted CSV

//       let batch = [];

//       const stream = fs.createReadStream(tempCsvPath).pipe(csv());

//       stream.on("data", async (row) => {
//         batch.push({ data: row });

//         if (batch.length >= BATCH_SIZE) {
//           stream.pause();
//           await DynamicData.insertMany(batch, { ordered: false });
//           totalCount += batch.length;
//           batch = [];
//           stream.resume();
//         }
//       });

//       stream.on("end", async () => {
//         if (batch.length > 0) {
//           await DynamicData.insertMany(batch, { ordered: false });
//           totalCount += batch.length;
//         }
//         // fs.unlinkSync(tempCsvPath);
//         res.json({
//           message: "Excel data uploaded successfully (streamed)",
//           count: totalCount,
//         });
//       });

//       stream.on("error", (err) => {
//         console.error("Stream error:", err);
//         fs.unlinkSync(tempCsvPath);
//         res.status(500).json({ message: "Error reading Excel file" });
//       });
//     } else {
//       fs.unlinkSync(filePath);
//       res.status(400).json({ message: "Invalid file type" });
//     }
//   } catch (error) {
//     console.error("Upload error:", error);
//     fs.unlinkSync(filePath);
//     res.status(500).json({ message: "Server error", error: error.message });
//   }
// });
// above code taking 4:30 mins

const multer = require("multer");
const csv = require("csv-parser");
const fs = require("fs");
const ExcelJS = require("exceljs");

const BATCH_SIZE = 10000;
const MAX_PARALLEL_INSERTS = 5; // how many inserts can run at once

// Multer setup
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

// Optimized route for large files
router.post("/", upload.single("file"), async (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ message: "No file uploaded" });

  const filePath = file.path;
  let totalCount = 0;

  try {
    const processCSVStream = async (stream) => {
      let batch = [];
      let activeInserts = [];

      stream.on("data", (row) => {
        batch.push({ data: row });

        if (batch.length >= BATCH_SIZE) {
          const currentBatch = batch;
          batch = [];

          // Insert in parallel
          const insertPromise = DynamicData.collection
            .insertMany(currentBatch, { ordered: false })
            .then(() => (totalCount += currentBatch.length))
            .catch((err) => console.error("Insert error:", err.message));

          activeInserts.push(insertPromise);

          // Control parallelism
          if (activeInserts.length >= MAX_PARALLEL_INSERTS) {
            stream.pause();
            Promise.allSettled(activeInserts).then(() => {
              activeInserts = [];
              stream.resume();
            });
          }
        }
      });

      stream.on("end", async () => {
        if (batch.length > 0) {
          await DynamicData.collection.insertMany(batch, { ordered: false });
          totalCount += batch.length;
        }
        await Promise.allSettled(activeInserts);
        res.json({
          message: "Data uploaded successfully (optimized streaming)",
          count: totalCount,
        });
      });

      stream.on("error", (err) => {
        console.error("Stream error:", err);
        res.status(500).json({ message: "Error reading file" });
      });
    };

    // CSV file
    if (file.mimetype === "text/csv") {
      const stream = fs.createReadStream(filePath).pipe(csv());
      await processCSVStream(stream);
    }

    // Excel file (.xlsx or .xls)
    else if (
      file.mimetype ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
      file.mimetype === "application/vnd.ms-excel"
    ) {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(filePath);
      const worksheet = workbook.worksheets[0];

      // Convert Excel rows directly to a temp CSV file (faster than in-memory)
      const tempCsvPath = filePath.replace(/\.(xlsx|xls)$/, ".csv");
      await workbook.csv.writeFile(tempCsvPath);
      fs.unlinkSync(filePath); // remove Excel to save space

      const stream = fs.createReadStream(tempCsvPath).pipe(csv());
      await processCSVStream(stream);
    }

    // Invalid file
    else {
      fs.unlinkSync(filePath);
      res.status(400).json({ message: "Invalid file type" });
    }
  } catch (error) {
    console.error("Upload error:", error);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

// 2nd above code taking 1:55 mins

// const express = require("express");
// const multer = require("multer");
// const fs = require("fs/promises"); // use promises
// const path = require("path");
// const { exec } = require("child_process");
// const router = express.Router();

// const UPLOAD_DIR = "uploads/";
// const DB_NAME = "uploadDB";
// const COLLECTION_NAME = "dynamicdatas";
// const MONGO_URI = "mongodb://127.0.0.1:27017";

// const storage = multer.diskStorage({
//   destination: (req, file, cb) => cb(null, UPLOAD_DIR),
//   filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
// });
// const upload = multer({ storage });

// // Async sanitize CSV headers
// async function sanitizeCsvHeaders(filePath) {
//   const tempFilePath = filePath.replace(/(\.csv)$/i, "-clean.csv");
//   const data = await fs.readFile(filePath, "utf8");
//   const lines = data.split("\n");
//   if (lines.length > 0) {
//     const headers = lines[0].split(",").map((h) => h.replace(/[.$]/g, "_"));
//     lines[0] = headers.join(",");
//   }
//   await fs.writeFile(tempFilePath, lines.join("\n"));
//   return tempFilePath;
// }

// // Run mongoimport using exec
// function importToMongo(csvPath) {
//   return new Promise((resolve, reject) => {
//     const absPath = path.resolve(csvPath);
//     const command = `mongoimport --uri="${MONGO_URI}/${DB_NAME}" --collection="${COLLECTION_NAME}" --type=csv --headerline --ignoreBlanks --file="${absPath}"`;
//     console.log("Running:", command);
//     const start = Date.now();

//     exec(command, async (error, stdout, stderr) => {
//       const duration = ((Date.now() - start) / 1000).toFixed(2);
//       try {
//         await fs.unlink(csvPath);
//       } catch {}
//       if (error) return reject(stderr || error.message);
//       resolve({ stdout: stdout || stderr, duration });
//     });
//   });
// }

// above code taken 02:45 min

// just below code taken 1:50 min
// const express = require("express");
// const multer = require("multer");
// const fs = require("fs");
// const fsp = require("fs/promises");
// const path = require("path");
// const readline = require("readline");
// const { MongoClient } = require("mongodb");
// const router = express.Router();

// const UPLOAD_DIR = "uploads/";
// const DB_NAME = "uploadDB";
// const COLLECTION_NAME = "dynamicdatas";
// const MONGO_URI = "mongodb://127.0.0.1:27017";

// const storage = multer.diskStorage({
//   destination: (req, file, cb) => cb(null, UPLOAD_DIR),
//   filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
// });
// const upload = multer({ storage });

// // Stream-based CSV header sanitizer
// async function sanitizeCsvHeadersStream(filePath) {
//   const tempFilePath = filePath.replace(/(\.csv)$/i, "-clean.csv");
//   const readStream = fs.createReadStream(filePath);
//   const writeStream = fs.createWriteStream(tempFilePath);
//   const rl = readline.createInterface({ input: readStream });

//   let firstLine = true;
//   for await (const line of rl) {
//     if (firstLine) {
//       const headers = line.split(",").map((h) => h.replace(/[.$]/g, "_"));
//       writeStream.write(headers.join(",") + "\n");
//       firstLine = false;
//     } else {
//       writeStream.write(line + "\n");
//     }
//   }

//   writeStream.close();
//   return tempFilePath;
// }

// // MongoDB import using bulkWrite
// async function importCsvToMongo(csvPath) {
//   const client = new MongoClient(MONGO_URI);
//   await client.connect();
//   const db = client.db(DB_NAME);
//   const collection = db.collection(COLLECTION_NAME);

//   const stream = fs.createReadStream(csvPath);
//   const rl = readline.createInterface({ input: stream });

//   let headers = [];
//   const bulkOps = [];

//   for await (const line of rl) {
//     const values = line.split(",");
//     if (!headers.length) {
//       headers = values.map((h) => h.replace(/[.$]/g, "_"));
//     } else {
//       const doc = {};
//       values.forEach((v, i) => (doc[headers[i]] = v));
//       bulkOps.push({ insertOne: { document: doc } });
//     }

//     if (bulkOps.length >= 1000) {
//       await collection.bulkWrite(bulkOps);
//       bulkOps.length = 0;
//     }
//   }

//   if (bulkOps.length) await collection.bulkWrite(bulkOps);
//   await client.close();
// }

// Upload route
// router.post("/", upload.single("file"), async (req, res) => {
//   if (!req.file) return res.status(400).json({ message: "No file uploaded" });
//   const file = req.file;

//   try {
//     let csvPath = file.path;

//     // Excel to CSV conversion
//     if (
//       file.mimetype ===
//         "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
//       file.mimetype === "application/vnd.ms-excel"
//     ) {
//       const XLSX = require("xlsx");
//       const workbook = XLSX.readFile(file.path);
//       const sheetName = workbook.SheetNames[0];
//       const csvData = XLSX.utils.sheet_to_csv(workbook.Sheets[sheetName]);
//       csvPath = file.path.replace(/\.(xlsx|xls)$/i, ".csv");
//       await fsp.writeFile(csvPath, csvData);
//       await fsp.unlink(file.path);
//     } else if (file.mimetype !== "text/csv") {
//       await fsp.unlink(file.path);
//       return res.status(400).json({ message: "Invalid file type" });
//     }

//     // Sanitize headers and import
//     const cleanCsvPath = await sanitizeCsvHeadersStream(csvPath);
//     if (csvPath !== cleanCsvPath) await fsp.unlink(csvPath);

//     const start = Date.now();
//     await importCsvToMongo(cleanCsvPath);
//     const duration = ((Date.now() - start) / 1000).toFixed(2);
//     // await fsp.unlink(cleanCsvPath);

//     res.json({
//       message: "✅ File imported successfully using MongoDB native driver",
//       timeTaken: `${duration} sec`,
//     });
//   } catch (error) {
//     console.error(error);
//     try {
//       if (file.path) await fsp.unlink(file.path);
//     } catch {}
//     res.status(500).json({ message: "Server error", error: error.message });
//   }
// });

// Upload route
// router.post("/", upload.single("file"), async (req, res) => {
//   if (!req.file) return res.status(400).json({ message: "No file uploaded" });
//   const file = req.file;

//   try {
//     let csvPath = file.path;

//     // Excel to CSV conversion
//     if (
//       file.mimetype ===
//         "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
//       file.mimetype === "application/vnd.ms-excel"
//     ) {
//       const XLSX = require("xlsx");
//       const workbook = XLSX.readFile(file.path);
//       const sheetName = workbook.SheetNames[0];
//       const csvData = XLSX.utils.sheet_to_csv(workbook.Sheets[sheetName]);
//       csvPath = file.path.replace(/\.(xlsx|xls)$/i, ".csv");
//       await fsp.writeFile(csvPath, csvData);
//       await fsp.unlink(file.path);
//     } else if (file.mimetype !== "text/csv") {
//       await fsp.unlink(file.path);
//       return res.status(400).json({ message: "Invalid file type" });
//     }

//     // Sanitize headers and import
//     const cleanCsvPath = await sanitizeCsvHeadersStream(csvPath);
//     if (csvPath !== cleanCsvPath) await fsp.unlink(csvPath);

//     const start = Date.now();
//     await importCsvToMongo(cleanCsvPath);
//     const duration = ((Date.now() - start) / 1000).toFixed(2);
//     await fsp.unlink(cleanCsvPath);

//     res.json({
//       message: "✅ File imported successfully using MongoDB native driver",
//       timeTaken: `${duration} sec`,
//     });
//   } catch (error) {
//     console.error(error);
//     try {
//       if (file.path) await fsp.unlink(file.path);
//     } catch {}
//     res.status(500).json({ message: "Server error", error: error.message });
//   }
// });

// // Upload route
// router.post("/", upload.single("file"), async (req, res) => {
//   if (!req.file) return res.status(400).json({ message: "No file uploaded" });
//   const file = req.file;

//   try {
//     let csvPath = file.path;

//     // If Excel, convert to CSV first
//     if (
//       file.mimetype ===
//         "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
//       file.mimetype === "application/vnd.ms-excel"
//     ) {
//       const XLSX = require("xlsx");
//       const workbook = XLSX.readFile(file.path);
//       const sheetName = workbook.SheetNames[0];
//       csvPath = file.path.replace(/\.(xlsx|xls)$/i, ".csv");
//       XLSX.writeFile(workbook, csvPath, { bookType: "csv" });
//       await fs.unlink(file.path);
//     } else if (file.mimetype !== "text/csv") {
//       await fs.unlink(file.path);
//       return res.status(400).json({ message: "Invalid file type" });
//     }

//     // Sanitize headers and import
//     const cleanCsvPath = await sanitizeCsvHeaders(csvPath);
//     if (csvPath !== cleanCsvPath) await fs.unlink(csvPath);

//     const result = await importToMongo(cleanCsvPath);
//     res.json({
//       message: "✅ File imported successfully using mongoimport",
//       timeTaken: `${result.duration} sec`,
//       output: result.stdout,
//     });
//   } catch (error) {
//     console.error(error);
//     try {
//       if (file.path) await fs.unlink(file.path);
//     } catch {}
//     res.status(500).json({ message: "Server error", error: error.message });
//   }
// });

// above old code

// GET all data
router.get("/fileData", async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const lim = parseInt(limit);

    const totalsAgg = await DynamicData.aggregate([
      {
        $project: {
          // Convert all fields to numbers safely
          dueAmount: {
            $toDouble: {
              $replaceAll: {
                input: {
                  $ifNull: [
                    { $getField: { field: "Due Amount", input: "$data" } },
                    "0",
                  ],
                },
                find: ",",
                replacement: "",
              },
            },
          },
          paidAmount: {
            $toDouble: {
              $replaceAll: {
                input: {
                  $ifNull: [
                    { $getField: { field: "Paid Amount", input: "$data" } },
                    "0",
                  ],
                },
                find: ",",
                replacement: "",
              },
            },
          },
          concession: {
            $toDouble: {
              $replaceAll: {
                input: {
                  $ifNull: [
                    {
                      $getField: { field: "Concession Amount", input: "$data" },
                    },
                    "0",
                  ],
                },
                find: ",",
                replacement: "",
              },
            },
          },
          scholarship: {
            $toDouble: {
              $replaceAll: {
                input: {
                  $ifNull: [
                    {
                      $getField: {
                        field: "Scholarship Amount",
                        input: "$data",
                      },
                    },
                    "0",
                  ],
                },
                find: ",",
                replacement: "",
              },
            },
          },
          refund: {
            $toDouble: {
              $replaceAll: {
                input: {
                  $ifNull: [
                    { $getField: { field: "Refund Amount", input: "$data" } },
                    "0",
                  ],
                },
                find: ",",
                replacement: "",
              },
            },
          },
        },
      },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          dueAmount: { $sum: "$dueAmount" },
          paidAmount: { $sum: "$paidAmount" },
          concession: { $sum: "$concession" },
          scholarship: { $sum: "$scholarship" },
          refund: { $sum: "$refund" },
        },
      },
    ]);

    const totals = totalsAgg[0] || {
      count: 0,
      dueAmount: 0,
      paidAmount: 0,
      concession: 0,
      scholarship: 0,
      refund: 0,
    };

    // Paginated data
    const data = await DynamicData.find().skip(skip).limit(lim);

    res.json({
      total: totals.count,
      totals,
      page: parseInt(page),
      totalPages: Math.ceil(totals.count / lim),
      data,
    });
  } catch (error) {
    console.error("Get data error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

module.exports = router;
