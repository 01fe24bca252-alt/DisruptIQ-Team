const mongoose = require("mongoose");

// Warehouse-wise stock details
const stockLocationSchema = new mongoose.Schema(
    {
        warehouse: {
            type: String,
            required: true,
            trim: true
        },

        availableStock: {
            type: Number,
            default: 0,
            min: 0
        },

        averageDailyUsage: {
            type: Number,
            default: 0,
            min: 0
        },

        minimumStockLevel: {
            type: Number,
            default: 0,
            min: 0
        }
    },
    { _id: true }
);

const materialSchema = new mongoose.Schema(
    {
        // Material Information
        materialName: {
            type: String,
            required: true,
            trim: true
        },

        materialCode: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        category: {
            type: String,
            required: true
        },

        criticality: {
            type: String,
            enum: ["Critical", "High", "Medium", "Low"],
            required: true
        },

        supplier: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Supplier",
            required: true
        },

        // Main stock information
        warehouse: {
            type: String,
            default: "Main Warehouse",
            trim: true
        },

        availableStock: {
            type: Number,
            default: 0,
            min: 0
        },

        averageDailyUsage: {
            type: Number,
            default: 0,
            min: 0
        },

        minimumStockLevel: {
            type: Number,
            default: 0,
            min: 0
        },

        // Supports multiple warehouses for the same material
        stockLocations: {
            type: [stockLocationSchema],
            default: []
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Material", materialSchema);