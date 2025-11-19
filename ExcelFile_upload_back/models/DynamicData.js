const mongoose = require("mongoose");

const dynamicSchema = new mongoose.Schema(
  {
    data: { type: Object, required: true }, // store each row as an object
  },
  { timestamps: true }
);

 module.exports = mongoose.model("DynamicData", dynamicSchema);
