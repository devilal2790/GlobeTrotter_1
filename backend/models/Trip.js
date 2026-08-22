const mongoose = require('mongoose');

const tripSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A trip must belong to a user']
    },
    userName: {
      type: String,
      required: [true, 'User name is required for reference'],
      trim: true
    },
    tripName: {
      type: String,
      required: [true, 'Trip name is required'],
      trim: true
    },
    destination: {
      type: String,
      required: [true, 'Destination is required'],
      trim: true
    },
    members: {
      type: Number,
      required: [true, 'Number of members is required'],
      min: [1, 'Must have at least 1 member'],
      default: 1
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required']
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required']
    },
    cost: {
      type: Number,
      required: [true, 'Overall cost is required'],
      min: [0, 'Cost cannot be negative']
    }
  },
  {
    timestamps: true,
    collection: 'trip_details'
  }
);

module.exports = mongoose.model('Trip', tripSchema);
