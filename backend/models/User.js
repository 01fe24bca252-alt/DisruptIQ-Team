
const mongoose = require("mongoose");

// Teams embedded inside the Admin user document

const teamSchema = new mongoose.Schema(
    {
        teamName: {
            type: String,
            required: true,
            trim: true
        },

        department: {
            type: String,
            required: true,
            trim: true
        }
    },
    { _id: true }
);
const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: true
        },

        role: {
            type: String,
            enum: ["Admin", "Department User"],
            required: true
        },

        department: {
            type: String,
           enum: ["Supplier", "Inventory", "Production", null],
            default: null
        },

        // Only Admin users will store teams here
        teams: {
            type: [teamSchema],
            default: [],
            validate: {
                validator: function () {
                    return this.role === "Admin" || this.teams.length === 0;
                },
                message: "Only Admin users can have teams."
            }
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);
