
const express = require("express");
const router = express.Router();

const ProductionConsumption = require("../models/ProductionConsumption");
const Material = require("../models/Material");

const {
    verifyToken,
    allowDepartment
} = require("../middleware/authMiddleware");

router.use(verifyToken);

// PRODUCTION: RECORD ACTUAL MATERIAL USAGE
router.post(
    "/consumption",
    allowDepartment("Production"),
    async (req, res) => {
        let stockDeducted = false;
        let materialId;
        let stockLocationId;
        let quantity;

        try {
            const {
                material,
                stockLocation,
                quantity: enteredQuantity,
                productionBatch,
                purpose
            } = req.body;

            if (!material || !stockLocation || !enteredQuantity || !productionBatch) {
                return res.status(400).json({
                    message: "Please enter all required details"
                });
            }

            quantity = Number(enteredQuantity);
            materialId = material;
            stockLocationId = stockLocation;

            if (!Number.isFinite(quantity) || quantity <= 0) {
                return res.status(400).json({
                    message: "Quantity must be greater than zero"
                });
            }

            const materialRecord = await Material.findById(materialId);

            if (!materialRecord) {
                return res.status(404).json({
                    message: "Material not found"
                });
            }

            const location = materialRecord.stockLocations.id(stockLocationId);

            if (!location) {
                return res.status(404).json({
                    message: "Warehouse stock location not found"
                });
            }

            // Deduct only if sufficient stock is available.
            const updatedMaterial = await Material.findOneAndUpdate(
                {
                    _id: materialId,
                    stockLocations: {
                        $elemMatch: {
                            _id: stockLocationId,
                            availableStock: { $gte: quantity }
                        }
                    }
                },
                {
                    $inc: {
                        "stockLocations.$.availableStock": -quantity
                    }
                },
                { new: true }
            );

            if (!updatedMaterial) {
                return res.status(400).json({
                    message: "Insufficient usable stock in the selected warehouse"
                });
            }

            stockDeducted = true;
            const updatedLocation = updatedMaterial.stockLocations.id(stockLocationId);

const stockBeforeConsumption = updatedLocation.availableStock + quantity;
const stockAfterConsumption = updatedLocation.availableStock;

            const consumption = await ProductionConsumption.create({
                material: materialId,
                stockLocation: stockLocationId,
                warehouse: location.warehouse,
                quantity,
                stockBeforeConsumption,
stockAfterConsumption,
                productionBatch: productionBatch.trim(),
                purpose: purpose || "",
                usageDate: new Date(),
                status: "Recorded",
                reportedBy: req.user._id
            });

            const savedReport = await ProductionConsumption.findById(
                consumption._id
            )
                .populate("material", "materialName materialCode")
                .populate("reportedBy", "name email");

            return res.status(201).json({
                message: "Actual material usage recorded and stock updated successfully",
                consumption: savedReport
            });

        } catch (error) {
            // Restore stock if saving the report failed.
            if (stockDeducted) {
                await Material.updateOne(
                    {
                        _id: materialId,
                        "stockLocations._id": stockLocationId
                    },
                    {
                        $inc: {
                            "stockLocations.$.availableStock": quantity
                        }
                    }
                );
            }

            console.error("Production usage report error:", error);

            return res.status(500).json({
                message: error.message
            });
        }
    }
);

// VIEW MATERIAL USAGE REPORTS
router.get("/consumption", async (req, res) => {
    try {
        let filter = {};

        if (
            req.user.role === "Department User" &&
            req.user.department === "Production"
        ) {
            filter.reportedBy = req.user._id;
        } else if (
            req.user.role === "Department User" &&
            req.user.department !== "Inventory"
        ) {
            return res.status(403).json({
                message: "You are not authorized to view these reports"
            });
        }

        const reports = await ProductionConsumption.find(filter)
            .populate("material", "materialName materialCode")
            .populate("reportedBy", "name email")
            .populate("reviewedBy", "name")
            .sort({ usageDate: -1 });

        return res.status(200).json(reports);

    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
});

// INVENTORY / ADMIN: REVIEW A USAGE REPORT
router.put(
    "/consumption/:id/review",
    allowDepartment("Inventory"),
    async (req, res) => {
        try {
            const report = await ProductionConsumption.findOneAndUpdate(
                {
                    _id: req.params.id,
                    status: "Recorded"
                },
                {
                    $set: {
                        status: "Reviewed",
                        reviewedBy: req.user._id,
                        reviewedAt: new Date()
                    }
                },
                { new: true }
            )
                .populate("material", "materialName materialCode")
                .populate("reportedBy", "name email")
                .populate("reviewedBy", "name");

            if (!report) {
                return res.status(400).json({
                    message: "Report not found or already reviewed"
                });
            }

            return res.status(200).json({
                message: "Material usage report reviewed successfully",
                consumption: report
            });

        } catch (error) {
            return res.status(500).json({
                message: error.message
            });
        }
    }
);

module.exports = router;
