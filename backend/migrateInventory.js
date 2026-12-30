
const mongoose = require("mongoose");

const connectDB = require("./config/db");
const Material = require("./models/Material");
const Inventory = require("./models/Inventory");

const migrateInventory = async () => {
    try {
        await connectDB();

        const inventoryRecords = await Inventory.find().lean();

        let migratedCount = 0;
        let skippedCount = 0;

        for (const record of inventoryRecords) {
            const material = await Material.findById(record.material);

            if (!material) {
                console.log(
                    "Material not found for inventory:",
                    record._id.toString()
                );
                skippedCount++;
                continue;
            }

            // Prevent duplicate migration if the script is run again
            const alreadyExists = material.stockLocations.some(
                location =>
                    location.warehouse === record.warehouse &&
                    location.availableStock === record.availableStock &&
                    location.averageDailyUsage === record.averageDailyUsage &&
                    location.minimumStockLevel === record.minimumStockLevel
            );

            if (alreadyExists) {
                skippedCount++;
                continue;
            }

            material.stockLocations.push({
                warehouse: record.warehouse,
                availableStock: record.availableStock,
                averageDailyUsage: record.averageDailyUsage,
                minimumStockLevel: record.minimumStockLevel
            });

            await material.save();
            migratedCount++;
        }

        console.log("Inventory migration completed.");
        console.log("Old inventory records:", inventoryRecords.length);
        console.log("Records migrated:", migratedCount);
        console.log("Records skipped:", skippedCount);

    } catch (error) {
        console.error("Inventory migration failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.connection.close();
    }
};

migrateInventory();
