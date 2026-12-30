
const mongoose = require("mongoose");

const stockReceiptSchema = new mongoose.Schema(
    {
        material: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Material",
            required: true
        },

        stockLocation: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        warehouse: {
            type: String,
            required: true,
            trim: true
        },

        supplier: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Supplier",
            required: true
        },

        deliveryReference: {
            type: String,
            required: true,
            trim: true
        },

        receivedQuantity: {
            type: Number,
            required: true,
            min: 0.01
        },

        defectiveQuantity: {
            type: Number,
            default: 0,
            min: 0
        },

        usableQuantity: {
            type: Number,
            required: true,
            min: 0
        },

        remarks: {
            type: String,
            trim: true,
            default: ""
        },

        recordedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("StockReceipt", stockReceiptSchema);
