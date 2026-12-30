const mongoose = require("mongoose");

const disruptionSchema = new mongoose.Schema(
    {
        disruptionType: {
            type: String,
            enum: [
                "Delivery Delay",
                "Supplier Issue",
                "Transportation Issue",
                "Material Shortage",
                "Other"
            ],
            required: true
        },

        description: {
            type: String,
            required: true,
            trim: true
        },

        // Link disruption directly to Material
        material: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Material",
            required: true
        },

        expectedDelayDays: {
            type: Number,
            required: true,
            min: 0
        },

        reportedBy: {
            type: String,
            required: true
        },

        priority: {
            type: String,
            enum: [
                "Critical",
                "High",
                "Medium",
                "Low",
                "Needs Data Review"
            ],
            default: "Low"
        },

        explanation: {
            type: String,
            default: ""
        },

        recommendedAction: {
            type: String,
            default: ""
        },

        // Admin assigns an existing team
        assignedTeam: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
},

        status: {
            type: String,
            enum: [
                "Reported",
                "Under Review",
                "Action Assigned",
                "In Progress",
                "Resolved"
            ],
            default: "Reported"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Disruption", disruptionSchema);