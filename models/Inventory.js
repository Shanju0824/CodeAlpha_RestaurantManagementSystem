const mongoose = require("mongoose");

const inventorySchema = new mongoose.Schema({
  itemName: {
    type: String,
    unique: true,
    required: true
  },
  quantity: {
    type: Number,
    required: true
  },
  unit: {
    type: String,
    required: true
  },
  minStock: {
    type: Number,
    default: 20
  }
});

module.exports = mongoose.model("Inventory", inventorySchema);
