const Review = require("../models/reviewModel");
const Trip = require("../models/tripModel"); // Import the Trip model
const catchAsync = require("../utils/catchAsync");
const { success } = require("../utils/helperFunction");
const AppError = require("../utils/appError");
const User = require("../models/userModel");
const {
  calculateReviewsAndRating,
  calculateCardRating,
} = require("../utils/calculateReviewsAndAverageRating");
const { use } = require("../app");

// Create a review for a specific target type (Driver, User, or Car)
exports.createReview = catchAsync(async (req, res, next) => {
  const { targetType, targetId, comment, rating } = req.body;
  const userId = req.user.id;

  // Check if the user has already given a review for the target within this trip
  let hasReview = false;

  let trip;
  if (targetType === "Driver" || targetType == "Car") {
    trip = await Trip.findOne({
      driver: targetId,
      passengers: userId,
      status: "Completed",
    });
  } else if (targetType == "User") {
    // driver to user
    trip = await Trip.findOne({
      driver: userId,
      passengers: targetId,
      status: "Completed",
    });

    // User to user
    if (trip == null) {
      trip = await Trip.findOne({
        passengers: targetId,
        status: "Completed",
      });
    }
  }

  if (trip) {
    hasReview = await Review.exists({
      user: userId,
      targetType,
      trip: trip._id,
    });
  } else {
    return next(
      new AppError(
        `You are not eligible to review this ${targetType}. There is no trip.`,
        403
      )
    );
  }

  if (hasReview && (targetType == "Driver" || targetType == "User")) {
    return next(
      new AppError(
        `You have already given a review for this ${targetType} in this trip`,
        403
      )
    );
  }

  // create review for car
  if (targetType === "Car") {
    const { stats } = await calculateCardRating(targetId, "Car");
    await User.findByIdAndUpdate(targetId, {
      $push: { "carDetails.reviews": review._id },
      "carDetails.reviewsStats": stats,
    });
    return success(res, null, "Review created successfully");
  }
  // Create the review
  const review = await Review.create({
    user: userId,
    targetType,
    target: targetId,
    comment,
    rating,
    trip: trip._id, // Assuming you have the trip ID available
  });

  if (!review) {
    return next(new AppError("Error while creating review"));
  }

  if (targetType == "Driver" || targetType == "User") {
    const { stats } = await calculateReviewsAndRating(targetId, targetType);
    await User.findByIdAndUpdate(targetId, {
      reviewsStats: stats,
      $push: { reviews: review._id },
    });
  }

  return success(res, review, "Review created successfully");
});

exports.getUserReviews = catchAsync(async (req, res, next) => {
  const query = { target: req.params.id };

  const reviews = await Review.find(query)
    .populate({ path: "user", select: "name photo gender reviewsStats" })
    .populate({
      path: "target",
      select: "name photo gender reviewsStats",
    })
    .lean();
  if (reviews.length == 0) {
    const user = await User.findOne({ _id: req.params.id }).select(
      "name photo gender reviewsStats"
    );
    var reviewObject = {
      user: user,
      targetType: "User",
      comment: null,
      rating: null,
    };

    return success(res, reviewObject, "No review found but we have user info");
  }

  return success(res, reviews, "Reviews retrieved successfully");
});
