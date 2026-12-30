
const mongoose = require("mongoose");

const supplyRequestSchema = new mongoose.Schema(
    {
        requestNumber: {
            type: String,
            unique: true,
            required: true
        },

        supplier: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Supplier",
            required: true
        },

        material: {
    type: String,
    required: true,
    trim: true
},

        requestedQuantity: {
            type: Number,
            required: true,
            min: 1
        },

        requiredDeliveryDate: {
            type: Date,
            required: true
        },

        deliveryLocation: {
            type: String,
            required: true,
            trim: true
        },

        instructions: {
            type: String,
            trim: true,
            default: ""
        },

        status: {
            type: String,
            enum: [
                "Pending",
                "Accepted",
                "Rejected",
                "Processing",
                "Dispatched",
                "Delivered"
            ],
            default: "Pending"
        },

        supplierResponse: {
            type: String,
            default: ""
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model(
    "SupplyRequest",
    supplyRequestSchema
);
