
const mongoose = require("mongoose");

const connectDB = require("./config/db");
const User = require("./models/User");
const Team = require("./models/Team");

const ADMIN_ID = "6b01d353af062f895560272b";

const migrateTeams = async () => {
    try {
        await connectDB();

        const admin = await User.findById(ADMIN_ID);

        if (!admin || admin.role !== "Admin") {
            throw new Error("Admin account not found.");
        }

        // Read all existing teams from the old collection
        const oldTeams = await Team.find().lean();

        // Ensure the Admin has a teams array
        if (!admin.teams) {
            admin.teams = [];
        }

        let migratedCount = 0;

        for (const oldTeam of oldTeams) {
            const alreadyExists = admin.teams.some(
                team => team._id.toString() === oldTeam._id.toString()
            );

            if (!alreadyExists) {
                admin.teams.push({
                    _id: oldTeam._id,
                    teamName: oldTeam.teamName,
                    department: oldTeam.department
                });

                migratedCount++;
            }
        }

        await admin.save();

        console.log("Team migration completed successfully.");
        console.log("Teams found in old collection:", oldTeams.length);
        console.log("New teams migrated:", migratedCount);
        console.log("Teams now in Admin account:", admin.teams.length);

    } catch (error) {
        console.error("Team migration failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.connection.close();
    }
};

migrateTeams();
