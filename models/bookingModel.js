const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', required: true },
  numberOfSeats: { type: Number, required: true },
  pickupLocation: {
    address: { type: String, required: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: [Number], // [longitude, latitude]
    },
  },
  note: { type: String },
  amount: { type: Number, required: true },
  transactionId:{type: String},
  plateFormFee:Number,
  status: {
    type: String,
    enum: ['Waiting', 'Approved', 'Confirmed', 'Canceled', 'Completed'],
    default: 'Waiting',
  },
}, { timestamps: true }); // <-- Add this option for timestamps

const Booking = mongoose.model('Booking', bookingSchema);

module.exports = Booking;
