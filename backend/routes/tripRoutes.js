const express = require('express');
const router = express.Router();
const Trip = require('../models/Trip');
const mongoose = require('mongoose');

// ==========================================
// CREATE A NEW TRIP
// ==========================================
router.post('/', async (req, res) => {
  try {
    const { userId, userName, tripName, destination, members, startDate, endDate, cost } = req.body;

    // Validate inputs
    if (!userId || !userName || !tripName || !destination || !members || !startDate || !endDate || cost === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required trip fields.'
      });
    }

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const newTrip = new Trip({
      userId,
      userName,
      tripName,
      destination,
      members,
      startDate,
      endDate,
      cost
    });

    const savedTrip = await newTrip.save();

    return res.status(201).json({
      success: true,
      message: 'Trip created successfully!',
      trip: savedTrip
    });
  } catch (error) {
    console.error('Error creating trip:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while creating the trip.',
      error: error.message
    });
  }
});

// ==========================================
// GET ALL TRIPS FOR A SPECIFIC USER
// ==========================================
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    // Find trips and sort by start date ascending
    const trips = await Trip.find({ userId }).sort({ startDate: 1 });

    return res.status(200).json({
      success: true,
      count: trips.length,
      trips
    });
  } catch (error) {
    console.error('Error fetching trips:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching trips.',
      error: error.message
    });
  }
});

module.exports = router;
