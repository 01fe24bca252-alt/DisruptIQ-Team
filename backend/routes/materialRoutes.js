const express = require("express");
const router = express.Router();

const Material = require("../models/Material");

const { verifyToken, allowDepartment } =
    require("../middleware/authMiddleware");

// Protect all material routes
router.use(verifyToken);

// Add a material with stock information
router.post("/", allowDepartment("Inventory"), async (req, res) => {
    try {
        const {
            materialName,
            materialCode,
            category,
            criticality,
            supplier,
            warehouse,
            availableStock,
            averageDailyUsage,
            minimumStockLevel
        } = req.body;

        const material = new Material({
            materialName,
            materialCode,
            category,
            criticality,
            supplier,
            warehouse,
            availableStock,
            averageDailyUsage,
            minimumStockLevel,

            // Store the initial warehouse stock location
            stockLocations: [
                {
                    warehouse,
                    availableStock,
                    averageDailyUsage,
                    minimumStockLevel
                }
            ]
        });

        const savedMaterial = await material.save();

        const populatedMaterial = await Material.findById(savedMaterial._id)
            .populate("supplier");

        res.status(201).json({
            message: "Material added successfully",
            material: populatedMaterial
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// Get all materials
router.get("/", allowDepartment("Inventory", "Production"), async (req, res) => {
    try {
        const materials = await Material.find()
            .populate("supplier")
            .sort({ createdAt: -1 });

        res.status(200).json(materials);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// Get material by ID
router.get("/:id", allowDepartment("Inventory", "Production"), async (req, res) => {
    try {
        const material = await Material.findById(req.params.id)
            .populate("supplier");

        if (!material) {
            return res.status(404).json({
                message: "Material not found"
            });
        }

        res.status(200).json(material);

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

module.exports = router;