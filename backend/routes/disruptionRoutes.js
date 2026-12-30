
const express = require("express");
const router = express.Router();

const Disruption = require("../models/Disruption");
const Material = require("../models/Material");
const User = require("../models/User");

const evaluateDisruption = require("../services/intelligenceEngine");

const { verifyToken, allowDepartment, adminOnly } =
    require("../middleware/authMiddleware");

// Protect all disruption routes
router.use(verifyToken, allowDepartment("Disruption"));

// Helper: attach team details from the Admin document
const getDisruptionWithDetails = async (disruption) => {
    const result = await Disruption.findById(disruption._id)
        .populate({
            path: "material",
            populate: {
                path: "supplier"
            }
        });

    if (!result) return null;

    const data = result.toObject();

    if (data.assignedTeam) {
        const admin = await User.findOne({
            role: "Admin",
            "teams._id": data.assignedTeam
        }).select("teams");

        data.assignedTeam = admin
            ? admin.teams.id(data.assignedTeam)
            : null;
    }

    return data;
};

// Report a new disruption
router.post("/", async (req, res) => {
    try {
        const {
            disruptionType,
            description,
            material,
            expectedDelayDays,
            reportedBy
        } = req.body;

        if (
            !disruptionType ||
            !description ||
            !material ||
            expectedDelayDays === undefined ||
            expectedDelayDays === null ||
            !reportedBy
        ) {
            return res.status(400).json({
                message: "Please provide all required disruption details."
            });
        }

        const delayDays = Number(expectedDelayDays);

        if (!Number.isFinite(delayDays) || delayDays < 0) {
            return res.status(400).json({
                message: "Expected delay must be a valid non-negative number."
            });
        }

        const selectedMaterial = await Material.findById(material);

        if (!selectedMaterial) {
            return res.status(404).json({
                message: "Material not found."
            });
        }

        // Only Admin can assign a team during reporting
        let assignedTeam = null;

        if (req.user.role === "Admin" && req.body.assignedTeam) {
            assignedTeam = req.user.teams.id(req.body.assignedTeam);

            if (!assignedTeam) {
                return res.status(404).json({
                    message: "Team not found in Admin account."
                });
            }
        }

        const analysis = evaluateDisruption(
            selectedMaterial,
            delayDays
        );

        const disruption = new Disruption({
            disruptionType,
            description,
            material: selectedMaterial._id,
            expectedDelayDays: delayDays,
            reportedBy,
            assignedTeam: assignedTeam ? assignedTeam._id : null,
            priority: analysis.priority,
            explanation: analysis.explanation,
            recommendedAction: analysis.recommendedAction
        });

        const savedDisruption = await disruption.save();

        const result = await getDisruptionWithDetails(savedDisruption);

        res.status(201).json({
            message: "Disruption reported successfully",
            analysis,
            disruption: result
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// Admin assigns or changes a team
router.put("/:id/assign-team", adminOnly, async (req, res) => {
    try {
        const { assignedTeam } = req.body;

        if (!assignedTeam) {
            return res.status(400).json({
                message: "Please select a team."
            });
        }

        const team = req.user.teams.id(assignedTeam);

        if (!team) {
            return res.status(404).json({
                message: "Team not found in Admin account."
            });
        }

        const disruption = await Disruption.findById(req.params.id);

        if (!disruption) {
            return res.status(404).json({
                message: "Disruption not found."
            });
        }

        // Update only assignment fields without validating unrelated fields
        const updatedDisruption = await Disruption.findByIdAndUpdate(
            req.params.id,
            {
                $set: {
                    assignedTeam: team._id,
                    status: "Action Assigned"
                }
            },
            {
                new: true,
                runValidators: false
            }
        );

        const result = await getDisruptionWithDetails(updatedDisruption);

        res.status(200).json({
            message: "Team assigned successfully.",
            disruption: result
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});
// Get all disruptions
router.get("/", async (req, res) => {
    try {
        const disruptions = await Disruption.find()
            .populate({
                path: "material",
                populate: {
                    path: "supplier"
                }
            })
            .sort({ createdAt: -1 });

        const results = await Promise.all(
            disruptions.map(async (disruption) => {
                const data = disruption.toObject();

                if (data.assignedTeam) {
                    const admin = await User.findOne({
                        role: "Admin",
                        "teams._id": data.assignedTeam
                    }).select("teams");

                    data.assignedTeam = admin
                        ? admin.teams.id(data.assignedTeam)
                        : null;
                }

                return data;
            })
        );

        res.status(200).json(results);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// Get disruption by ID
router.get("/:id", async (req, res) => {
    try {
        const disruption = await Disruption.findById(req.params.id)
            .populate({
                path: "material",
                populate: {
                    path: "supplier"
                }
            });

        if (!disruption) {
            return res.status(404).json({
                message: "Disruption not found."
            });
        }

        const result = await getDisruptionWithDetails(disruption);

        res.status(200).json(result);

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

module.exports = router;
