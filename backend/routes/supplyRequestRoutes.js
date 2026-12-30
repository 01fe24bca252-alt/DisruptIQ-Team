
const express = require("express");
const router = express.Router();

const SupplyRequest = require("../models/SupplyRequest");
const Supplier = require("../models/Supplier");

const {
    verifyToken,
    adminOnly
} = require("../middleware/authMiddleware");

// All routes require login
router.use(verifyToken);

// =====================================
// ADMIN: CREATE SUPPLY REQUEST
// =====================================

router.post("/", adminOnly, async (req, res) => {
    try {
        const {
            supplier,
            material,
            requestedQuantity,
            requiredDeliveryDate,
            deliveryLocation,
            instructions
        } = req.body;

        if (
            !supplier ||
            !material ||
            !requestedQuantity ||
            !requiredDeliveryDate ||
            !deliveryLocation
        ) {
            return res.status(400).json({
                message: "Please provide all required supply request details"
            });
        }

        if (
            !Number.isInteger(Number(requestedQuantity)) ||
            Number(requestedQuantity) < 1
        ) {
            return res.status(400).json({
                message: "Requested quantity must be a positive whole number"
            });
        }

        const deliveryDate = new Date(requiredDeliveryDate);

        if (
            Number.isNaN(deliveryDate.getTime()) ||
            deliveryDate <= new Date()
        ) {
            return res.status(400).json({
                message: "Required delivery date must be in the future"
            });
        }

        const supplierRecord = await Supplier.findOne({
            _id: supplier,
            status: "Active"
        });

        if (!supplierRecord) {
            return res.status(404).json({
                message: "Active supplier not found"
            });
        }
        const requestNumber =
            "SR-" + Date.now();

        const supplyRequest = new SupplyRequest({
            requestNumber,
            supplier: supplierRecord._id,
            material: material.trim(),
            requestedQuantity: Number(requestedQuantity),
            requiredDeliveryDate: deliveryDate,
            deliveryLocation,
            instructions,
            createdBy: req.user._id
        });

        await supplyRequest.save();

        const result = await SupplyRequest.findById(
    supplyRequest._id
)
    .populate("supplier")
    .populate("createdBy", "name email");

        res.status(201).json({
            message: "Supply request sent successfully",
            supplyRequest: result
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// ADMIN / SUPPLIER: VIEW REQUESTS
router.get("/", async (req, res) => {
    try {
        const isAdmin = req.user.role === "Admin";

        const isSupplier =
            req.user.role === "Supplier" ||
            (
                req.user.role === "Department User" &&
                req.user.department === "Supplier"
            );

        if (!isAdmin && !isSupplier) {
            return res.status(403).json({
                message: "You are not authorized to view supply requests"
            });
        }

        const requests = await SupplyRequest.find({})
            .populate("supplier", "supplierName email")
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        res.json(requests);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});



// SUPPLIER: ACCEPT OR REJECT REQUEST

router.put("/:id/respond", async (req, res) => {
    try {
       if (
    req.user.role !== "Supplier" &&
    !(
        req.user.role === "Department User" &&
        req.user.department === "Supplier"
    )
)
        {
            return res.status(403).json({
                message: "Only Supplier users can respond"
            });
        }

        const { status, supplierResponse } = req.body;

        if (!["Accepted", "Rejected"].includes(status)) {
            return res.status(400).json({
                message: "Response must be Accepted or Rejected"
            });
        }

        const request = await SupplyRequest.findOne({
            _id: req.params.id,
            status: "Pending"
        });

        if (!request) {
            return res.status(404).json({
                message: "Pending supply request not found"
            });
        }

        request.status = status;
        request.supplierResponse = supplierResponse || "";

        await request.save();

        res.json({
            message: "Supply request response submitted successfully",
            supplyRequest: request
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// =====================================
// ADMIN: UPDATE REQUEST STATUS
// =====================================

router.put("/:id/status", async (req, res) => {
try {
           if (
    req.user.role !== "Admin" &&
    req.user.role !== "Supplier" &&
    !(
        req.user.role === "Department User" &&
        req.user.department === "Supplier"
    )
) {
            return res.status(403).json({
                message: "Only Admin and Supplier users can update supply request status"
            });
        }
        const allowedStatuses = [
            "Processing",
            "Dispatched",
            "Delivered"
        ];

        const { status } = req.body;

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid supply request status"
            });
        }

        const request = await SupplyRequest.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true, runValidators: true }
)
    .populate("supplier", "supplierName email");

        if (!request) {
            return res.status(404).json({
                message: "Supply request not found"
            });
        }

        res.json({
            message: "Supply request status updated successfully",
            supplyRequest: request
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
