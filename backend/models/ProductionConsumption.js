
const mongoose = require("mongoose");

const productionConsumptionSchema = new mongoose.Schema(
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

        quantity: {
    type: Number,
    required: true,
    min: 0.01
},

stockBeforeConsumption: {
    type: Number,
    required: true,
    min: 0
},

stockAfterConsumption: {
    type: Number,
    required: true,
    min: 0
},

        productionBatch: {
            type: String,
            required: true,
            trim: true
        },

        purpose: {
            type: String,
            trim: true,
            default: ""
        },

        usageDate: {
            type: Date,
            default: Date.now
        },

        status: {
            type: String,
            enum: ["Recorded", "Reviewed", "Pending", "Processing", "Approved", "Rejected"],
            default: "Recorded"
        },

        reportedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        reviewedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model(
    "ProductionConsumption",
    productionConsumptionSchema
);
