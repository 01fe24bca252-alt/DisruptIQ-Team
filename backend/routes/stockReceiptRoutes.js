
const express = require("express");
const router = express.Router();

const StockReceipt = require("../models/StockReceipt");
const Material = require("../models/Material");

const {
    verifyToken,
    allowDepartment
} = require("../middleware/authMiddleware");

router.use(verifyToken);

// RECORD INCOMING STOCK
router.post(
    "/",
    allowDepartment("Inventory"),
    async (req, res) => {
        let receipt = null;

        try {
            const {
                material,
                stockLocation,
                receivedQuantity,
                defectiveQuantity,
                deliveryReference,
                remarks
            } = req.body;

            if (
                !material ||
                !stockLocation ||
                !receivedQuantity ||
                !deliveryReference
            ) {
                return res.status(400).json({
                    message: "Please enter all required details"
                });
            }

            const received = Number(receivedQuantity);
            const defective = Number(defectiveQuantity || 0);

            if (
                !Number.isFinite(received) ||
                !Number.isFinite(defective) ||
                received <= 0 ||
                defective < 0 ||
                defective > received
            ) {
                return res.status(400).json({
                    message: "Enter valid quantities. Defective quantity cannot exceed received quantity."
                });
            }

            const usable = received - defective;

            const materialRecord = await Material.findById(material);

            if (!materialRecord) {
                return res.status(404).json({
                    message: "Material not found"
                });
            }

            const location = materialRecord.stockLocations.id(stockLocation);

            if (!location) {
                return res.status(404).json({
                    message: "Warehouse stock location not found"
                });
            }

            // Save receipt history first
            receipt = await StockReceipt.create({
                material,
                stockLocation,
                warehouse: location.warehouse,
                supplier: materialRecord.supplier,
                deliveryReference: deliveryReference.trim(),
                receivedQuantity: received,
                defectiveQuantity: defective,
                usableQuantity: usable,
                remarks: remarks || "",
                recordedBy: req.user._id
            });

            // Add only usable quantity to warehouse stock
            const updatedMaterial = await Material.findOneAndUpdate(
                {
                    _id: material,
                    stockLocations: {
                        $elemMatch: {
                            _id: stockLocation,
                            warehouse: location.warehouse
                        }
                    }
                },
                {
                    $inc: {
                        "stockLocations.$.availableStock": usable
                    }
                },
                { new: true }
            );

            if (!updatedMaterial) {
                await StockReceipt.findByIdAndDelete(receipt._id);

                return res.status(400).json({
                    message: "Unable to update warehouse stock"
                });
            }

            const savedReceipt = await StockReceipt.findById(receipt._id)
                .populate("material", "materialName materialCode")
                .populate("supplier", "supplierName")
                .populate("recordedBy", "name");

            res.status(201).json({
                message: "Stock receipt recorded successfully",
                receipt: savedReceipt,
                usableQuantity: usable,
                updatedStock: updatedMaterial.stockLocations.id(stockLocation).availableStock
            });

        } catch (error) {
            if (receipt) {
                await StockReceipt.findByIdAndDelete(receipt._id);
            }

            res.status(500).json({
                message: error.message
            });
        }
    }
);

// VIEW STOCK RECEIPT HISTORY
router.get(
    "/",
    allowDepartment("Inventory"),
    async (req, res) => {
        try {
            const receipts = await StockReceipt.find()
                .populate("material", "materialName materialCode")
                .populate("supplier", "supplierName")
                .populate("recordedBy", "name")
                .sort({ createdAt: -1 });

            res.status(200).json(receipts);

        } catch (error) {
            res.status(500).json({
                message: error.message
            });
        }
    }
);

module.exports = router;
