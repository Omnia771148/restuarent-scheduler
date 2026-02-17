
const mongoose = require('mongoose');
const cron = require('node-cron');
require('dotenv').config();

// --- Configuration ---
// Replace with your actual MongoDB connection string
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
    console.error("❌ Error: MONGODB_URI is not defined in .env file");
    process.exit(1);
}

// --- Database Connection ---
mongoose.connect(MONGODB_URI)
    .then(() => console.log('✅ Connected to MongoDB'))
    .catch(err => console.error('❌ MongoDB connection error:', err));

// --- Schema Definitions ---
// 1. Restaurant Status Schema (For isActive flag)
const RestaurantStatusSchema = new mongoose.Schema({
    restaurantId: { type: String, required: true, unique: true },
    isActive: { type: Boolean, default: false },
});
const RestaurantStatus = mongoose.model('RestaurantStatus', RestaurantStatusSchema);

// 2. Register User Schema (For opening/closing times)
const RegisterUserSchema = new mongoose.Schema({
    restId: { type: String, required: true },
    openTime: { type: String }, // Format: "HH:mm" (e.g., "10:00")
    closeTime: { type: String }, // Format: "HH:mm" (e.g., "22:00")
}, { strict: false }); // strict: false allows us to read fields even if schema is incomplete
const RegisterUser = mongoose.model('RestuarentUser', RegisterUserSchema, 'restuarentusers');


// --- The Scheduler Logic ---
console.log('⏳ Restaurant Scheduler Started. Checking every minute...');

// Run every minute
cron.schedule('* * * * *', async () => {
    const now = new Date();
    // Get current time in HH:mm format (e.g., "14:05")
    const currentHours = String(now.getHours()).padStart(2, '0');
    const currentMinutes = String(now.getMinutes()).padStart(2, '0');
    const currentTime = `${currentHours}:${currentMinutes}`;

    console.log(`\n--- Checking Schedule at ${currentTime} ---`);

    try {
        // 1. Get all restaurants with schedule info
        const restaurants = await RegisterUser.find({
            openTime: { $exists: true, $ne: null },
            closeTime: { $exists: true, $ne: null }
        });

        console.log(`Found ${restaurants.length} restaurants with schedules.`);

        for (const restaurant of restaurants) {
            const { restId, openTime, closeTime } = restaurant;

            if (!restId) continue;

            // Check if it's time to OPEN
            if (currentTime === openTime) {
                console.log(`🟢 Opening Restaurant: ${restId} (Scheduled: ${openTime})`);
                await RestaurantStatus.findOneAndUpdate(
                    { restaurantId: restId },
                    { isActive: true },
                    { upsert: true }
                );
            }

            // Check if it's time to CLOSE
            if (currentTime === closeTime) {
                console.log(`🔴 Closing Restaurant: ${restId} (Scheduled: ${closeTime})`);
                await RestaurantStatus.findOneAndUpdate(
                    { restaurantId: restId },
                    { isActive: false },
                    { upsert: true }
                );
            }
        }

    } catch (error) {
        console.error('❌ Error in scheduler:', error);
    }
});

// Keep process alive
process.stdin.resume();
