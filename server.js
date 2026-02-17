
const express = require('express');
const mongoose = require('mongoose');
const cron = require('node-cron');
require('dotenv').config();

// --- Configuration ---
const app = express();
const PORT = process.env.PORT || 3000;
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
const RestaurantStatusSchema = new mongoose.Schema({
    restaurantId: { type: String, required: true, unique: true },
    isActive: { type: Boolean, default: false },
});
const RestaurantStatus = mongoose.model('RestaurantStatus', RestaurantStatusSchema);

const RegisterUserSchema = new mongoose.Schema({
    restId: { type: String, required: true },
    openTime: { type: String }, // Format: "HH:mm"
    closeTime: { type: String }, // Format: "HH:mm"
}, { strict: false });
const RegisterUser = mongoose.model('RestuarentUser', RegisterUserSchema, 'restuarentusers');


// --- Express Server (To keep Render happy) ---
app.get('/', (req, res) => {
    res.send('Restaurant Scheduler is Running! 🟢');
});

app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
});


// --- The Scheduler Logic ---
console.log('⏳ Restaurant Scheduler Started. Checking every minute...');

cron.schedule('* * * * *', async () => {
    const now = new Date();
    // Use IST automatically if deployed in non-IST timezone? 
    // Ideally, convert to IST. For now, assuming server runs in UTC and user inputs IST?
    // Let's stick with simple local time, but users should know server timezone matters.
    // To be safe: let's invoke a manual offset for IST (+5:30) if needed or rely on server time.

    // Simple Local Time check:
    const currentHours = String(now.getHours()).padStart(2, '0');
    const currentMinutes = String(now.getMinutes()).padStart(2, '0');
    const currentTime = `${currentHours}:${currentMinutes}`;

    console.log(`\n--- Checking Schedule at ${currentTime} ---`);

    try {
        const restaurants = await RegisterUser.find({
            openTime: { $exists: true, $ne: null },
            closeTime: { $exists: true, $ne: null }
        });

        console.log(`Found ${restaurants.length} restaurants with schedules.`);

        for (const restaurant of restaurants) {
            const { restId, openTime, closeTime } = restaurant;

            if (!restId) continue;

            if (currentTime === openTime) {
                console.log(`🟢 Opening Restaurant: ${restId} (Scheduled: ${openTime})`);
                await RestaurantStatus.findOneAndUpdate(
                    { restaurantId: restId },
                    { isActive: true },
                    { upsert: true }
                );
            }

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
