const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  targetType: { type: String, enum: ["Driver", "User", "Car"], required: true },
  target: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  comment: { type: String },
  rating: { type: Number, required: true },
  trip: { type: mongoose.Schema.Types.ObjectId, ref: "Trip", required: true },
});

const Review = mongoose.model("Review", reviewSchema);

module.exports = Review;
