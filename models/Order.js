const mongoose = require("mongoose");
const { nanoid } = require("nanoid");
const orderSchema = new mongoose.Schema({
    publicID: {
        type: String,
        default: () => nanoid(4),
        unique: true
    },
    items: [
    {
      name: String,
      price: Number,
      quantity: Number
    }
  ],
  totalAmount: Number,
  status: {
    type: String,
    default: "Pending"
  }
}, { timestamps: true });

module.exports = mongoose.model("Order", orderSchema);
