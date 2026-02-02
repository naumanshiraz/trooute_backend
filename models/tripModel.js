const mongoose = require("mongoose");

const tripSchema = new mongoose.Schema({
  driver: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  from_address: { type: String, required: true },
  from_location: {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: [Number], // [longitude, latitude]
  },
  whereTo_address: { type: String, required: true },
  whereTo_location: {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: [Number], // [longitude, latitude]
  },
  totalSeats: { type: Number, required: true },
  availableSeats: {
    type: Number,
    default: function () {
      return this.totalSeats;
    },
  },
  pricePerPerson: { type: Number, required: true },
  luggageRestrictions: {
    text: { type: String },
    weight: { type: Number },
  },
  roundTrip: { type: Boolean, default: false },
  smokingPreference: { type: Boolean, default: false },
  petPreference: { type: Boolean, default: false },
  isAddedInWishList: { type: Boolean, default: false },
  languagePreference: { type: String },
  note: { type: String },
  status: {
    type: String,
    enum: ["Scheduled", "In Progress", "Completed", "Canceled"],
    default: "Scheduled",
  },
  passengers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  departureDate: { type: Date, required: true },
  totalAmount: { type: Number, default: 0 },
});

// Index for 'from_location'
tripSchema.index({ from_location: "2dsphere" });
tripSchema.index({ whereTo_location: "2dsphere" });

const Trip = mongoose.model("Trip", tripSchema);

module.exports = Trip;
