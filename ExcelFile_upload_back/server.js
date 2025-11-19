const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const uploadRoute = require("./routes/uploadRoute.js");

const app = express();
app.use(
  cors({
    origin: ["http://localhost:3000", "http://192.168.1.20:3000"],
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
  })
);
app.use(express.json());

// MongoDB connection
mongoose
  .connect("mongodb://localhost:27017/uploadDB")
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error(err));

// Routes
app.use("/api/upload", uploadRoute);

const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
