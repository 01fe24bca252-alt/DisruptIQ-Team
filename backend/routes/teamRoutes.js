
const express = require("express");
const router = express.Router();

const { verifyToken, adminOnly } =
    require("../middleware/authMiddleware");

const User = require("../models/User");

// All team management routes are Admin-only
router.use(verifyToken, adminOnly);

// Add a team to the logged-in Admin
router.post("/", async (req, res) => {
    try {
        const { teamName, department } = req.body;

        if (!teamName || !department) {
            return res.status(400).json({
                message: "Team name and department are required."
            });
        }

        const allowedDepartments = [
            "Supplier",
            "Material",
            "Disruption"
        ];

        if (!allowedDepartments.includes(department)) {
            return res.status(400).json({
                message: "Invalid team department."
            });
        }

        req.user.teams.push({
            teamName: teamName.trim(),
            department
        });

        await req.user.save();

        const newTeam = req.user.teams[req.user.teams.length - 1];

        res.status(201).json({
            message: "Team added successfully.",
            team: newTeam
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// Get teams belonging to the logged-in Admin
router.get("/", async (req, res) => {
    try {
        res.status(200).json(req.user.teams);
    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// Get one team belonging to the logged-in Admin
router.get("/:id", async (req, res) => {
    try {
        const team = req.user.teams.id(req.params.id);

        if (!team) {
            return res.status(404).json({
                message: "Team not found."
            });
        }

        res.status(200).json(team);

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// Update a team
router.put("/:id", async (req, res) => {
    try {
        const team = req.user.teams.id(req.params.id);

        if (!team) {
            return res.status(404).json({
                message: "Team not found."
            });
        }

        const { teamName, department } = req.body;

        if (teamName !== undefined) {
            team.teamName = teamName.trim();
        }

        if (department !== undefined) {
            const allowedDepartments = [
                "Supplier",
                "Material",
                "Disruption"
            ];

            if (!allowedDepartments.includes(department)) {
                return res.status(400).json({
                    message: "Invalid team department."
                });
            }

            team.department = department;
        }

        await req.user.save();

        res.status(200).json({
            message: "Team updated successfully.",
            team
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// Delete a team
router.delete("/:id", async (req, res) => {
    try {
        const team = req.user.teams.id(req.params.id);

        if (!team) {
            return res.status(404).json({
                message: "Team not found."
            });
        }

        team.deleteOne();

        await req.user.save();

        res.status(200).json({
            message: "Team deleted successfully."
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

module.exports = router;
