const { default: mongoose } = require("mongoose");
const Review = require("../models/reviewModel");
const User = require("../models/userModel");

exports.calculateReviewsAndRating = async (targetId, targetType) => {
  try {
    const reviews = await Review.find({ targetType, target: targetId })
      .populate({
        path: "user",
        select: "name photo",
      })
      .lean();

    const stats = {
      totalReviews: 0,
      avgRating: 0,
      ratings: {},
    };

    if (reviews.length === 0) {
      return { stats, reviews };
    }

    const pipeline = [
      {
        $match: { target: new mongoose.Types.ObjectId(targetId), targetType },
      },
      {
        $group: {
          _id: "$rating",
          count: { $sum: 1 },
        },
      },
      {
        $group: {
          _id: null,
          avgRating: { $avg: "$_id" },
          totalReviews: { $sum: "$count" },
          ratings: {
            $push: {
              k: { $toString: "$_id" },
              v: "$count",
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          avgRating: 1,
          totalReviews: 1,
          ratings: { $arrayToObject: "$ratings" },
        },
      },
    ];

    const result = await Review.aggregate(pipeline);

    if (result.length > 0) {
      stats.totalReviews = result[0].totalReviews;
      stats.avgRating = result[0].avgRating;
      stats.ratings = result[0].ratings;
    }

    return { stats, reviews };
  } catch (error) {
    // Handle error here
    console.log(error);
  }
};

exports.calculateCardRating = async (targetId, targetType) => {
  try {
    const stats = {
      totalReviews: 0,
      avgRating: 0,
      ratings: {},
    };
    const user = await User.findOne({ _id: targetId });
    var carDetails = user.carDetails;
    if (carDetails) {
      const pipeline = [
        {
          $match: { target: new mongoose.Types.ObjectId(targetId), targetType },
        },
        {
          $group: {
            _id: "$rating",
            count: { $sum: 1 },
          },
        },
        {
          $group: {
            _id: null,
            avgRating: { $avg: "$_id" },
            totalReviews: { $sum: "$count" },
            ratings: {
              $push: {
                k: { $toString: "$_id" },
                v: "$count",
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            avgRating: 1,
            totalReviews: 1,
            ratings: { $arrayToObject: "$ratings" },
          },
        },
      ];

      const result = await Review.aggregate(pipeline);

      if (result.length > 0) {
        stats.totalReviews = result[0].totalReviews;
        stats.avgRating = result[0].avgRating;
        stats.ratings = result[0].ratings;
      }

      return { stats, reviews };
    } else {
      return { stats, targetId };
    }
  } catch (error) {
    // Handle error here
    console.log(error);
  }
};
