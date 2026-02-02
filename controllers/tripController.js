const { log } = require("handlebars");
const driverStatus = require("../constants/driverStatus");
const tripStatus = require("../constants/tripStatus");
const Booking = require("../models/bookingModel");
const Review = require("../models/reviewModel");
const Trip = require("../models/tripModel");
const User = require("../models/userModel");
const AppError = require("../utils/appError");
const mongoose = require("mongoose");
const { ObjectId } = mongoose.Types;
const catchAsync = require("../utils/catchAsync");
const { success, successWithoutData } = require("../utils/helperFunction");

exports.createTrip = catchAsync(async (req, res, next) => {
  const {
    from_address,
    from_location,
    whereTo_address,
    whereTo_location,
    totalSeats,
    pricePerPerson,
    luggageRestrictions,
    roundTrip,
    smokingPreference,
    languagePreference,
    note,
    departureDate,
  } = req.body;

  // Check if the user is an approved driver
  if (!req.user.isApprovedDriver === driverStatus.APPROVED) {
    return next(
      new AppError(
        "You are not approved as a driver. Contact the admin for approval."
      )
    );
  }

  // Create the trip
  const trip = await Trip.create({
    driver: req.user._id, // Assuming the driver ID is available in req.user
    from_address,
    from_location: {
      type: "Point",
      coordinates: from_location,
    },
    whereTo_address,
    whereTo_location: {
      type: "Point",
      coordinates: whereTo_location,
    },
    totalSeats,
    pricePerPerson,
    luggageRestrictions,
    roundTrip,
    smokingPreference,
    languagePreference,
    note,
    departureDate,
  });

  // Respond with success
  return res.status(201).json({
    success: true,
    message: "Trip created successfully",
    data: trip,
  });
});

exports.addToWishlist = catchAsync(async (req, res, next) => {
  // Get the tripId from the request parameters
  const { tripId } = req.params;

  // Find the logged-in user by their user ID
  const user = await User.findById(req.user._id);
  console.log(tripId);

  const trip = await Trip.findById(tripId);
  // Check if the trip is already in the user's wishlist
  const tripObjectId = new ObjectId(tripId);

  if (user?.wishlist?.includes(tripObjectId)) {
    user.wishlist = user?.wishlist?.filter((id) => !id.equals(tripObjectId));
    console.log(user, "user");
    trip.isAddedInWishList = false;
    await trip.save();
    await user.save();
    return next(new AppError("Trip removed from wishlist successfully"));
  }

  // Add the tripId to the user's wishlist array
  user.wishlist.push(tripId);
  trip.isAddedInWishList = true;
  await trip.save();
  await user.save();

  return successWithoutData(res, "Trip added to wishlist successfully");
});

exports.getTrips = catchAsync(async (req, res, next) => {
  if (
    req.user.driverMode &&
    req.user.isApprovedDriver === driverStatus.APPROVED
  ) {
    driverTrips(req, res, next);
  } else {
    allTrips(req, res, next);
  }
});

const allTrips = catchAsync(async (req, res, next) => {
  const { fromCoordinates, whereToCoordinates } = req.query;

  const query = {};

  if (fromCoordinates && fromCoordinates.length == 2) {
    query.from_location = {
      $geoWithin: {
        $centerSphere: [
          [parseFloat(fromCoordinates[0]), parseFloat(fromCoordinates[1])],
          15000 / 6371000,
        ], // Earth's radius in meters
      },
    };
  }
  if (whereToCoordinates && whereToCoordinates.length == 2) {
    query.whereTo_location = {
      $geoWithin: {
        $centerSphere: [
          [
            parseFloat(whereToCoordinates[0]),
            parseFloat(whereToCoordinates[1]),
          ],
          15000 / 6371000,
        ], // Earth's radius in meters
      },
    };
  }

  query.status = tripStatus.SCHEDULED;
  const trips = await Trip.find(query)
    .populate({ path: "driver", select: "name photo reviewsStats carDetails" })
    .populate({ path: "passengers", select: "photo" })
    .lean();

  return success(res, trips, "Trips fetched successfully");
});

const driverTrips = catchAsync(async (req, res, next) => {
  const { status } = req.query;
  const query = { driver: req.user.id };

  if (status) {
    query.status = status;
  }

  const trips = await Trip.find(query)
    .select(
      "from_address whereTo_address availableSeats pricePerPerson departureDate totalAmount"
    )
    .populate({ path: "passengers", select: "photo" })
    .lean();

  return success(res, trips, "Trips retrevied");
});

exports.TripDetails = catchAsync(async (req, res, next) => {
  if (
    req.user.driverMode &&
    req.user.isApprovedDriver === driverStatus.APPROVED
  ) {
    driverTripDetails(req, res, next);
  } else {
    userTripDetails(req, res, next);
  }
});

const userTripDetails = catchAsync(async (req, res, next) => {
  const trip = await Trip.findById(req.params.id)
    .populate({ path: "driver", select: "name photo reviewsStats carDetails" })
    .populate({ path: "passengers", select: "name photo reviewsStats" })
    .lean();

  if (!trip) {
    return next(new AppError("trip not found", 404));
  }

  if (trip.status === "Completed") {
    // this mean we are fetchig history of user trips
    const bookings = await Booking.find({ trip: trip._id })
      .populate({ path: "user", select: "name photo reviewsStats" })
      .lean();

    trip.bookings = bookings;
  }
  return success(res, trip, "Trip details fetched successfully");
});

const driverTripDetails = catchAsync(async (req, res, next) => {
  const trip = await Trip.findById(req.params.id)
    .select("-passengers")
    .populate({ path: "driver", select: "name photo reviewsStats carDetails" });

  const isTripDriver = trip.driver._id.equals(req.user.id);

  if (!isTripDriver) {
    return next(new AppError("Only Driver can see this details"));
  }

  if (!trip) {
    return next(new AppError("Trip not found.", 404));
  }

  // Step 2: Query bookings for the trip
  const bookings = await Booking.find({ trip: trip._id })
    .populate({ path: "user", select: "name photo reviewsStats" })
    .lean();

  // Create a result object
  const result = {
    trip: trip.toObject(),
    bookings: [],
  };

  // Step 3: Iterate through bookings
  for (const booking of bookings) {
    const user = booking.user;

    // Query reviews given by the user to the driver
    const userToDriverReview = await Review.findOne({
      user: user._id,
      targetType: "Driver",
      target: trip.driver._id,
      trip: trip._id,
    });

    // Query reviews given by the user to the driver
    const userToCarReview = await Review.findOne({
      user: user._id,
      targetType: "Car",
      target: trip.driver._id,
      trip: trip._id,
    });

    // Query reviews given by the driver to the user
    const driverToUserReview = await Review.findOne({
      user: trip.driver._id,
      targetType: "User",
      target: user._id,
      trip: trip._id,
    });

    // Add reviews to the user object
    booking.reviewsGivenToDriver = userToDriverReview;
    booking.reviewsGivenToCar = userToCarReview;
    booking.reviewsGivenToUser = driverToUserReview;

    // Add the user object to the booking
    const bookingWithUserAndReviews = {
      ...booking,
      user,
    };

    // Add the booking to the result
    result.bookings.push(bookingWithUserAndReviews);
  }

  return success(res, result, "Trip detail fetched successfully");
});

exports.getTripsHistory = catchAsync(async (req, res, next) => {
  var query = {};
  if (req.user.driverMode == true) {
    query = { driver: req.user.id, status: "Completed" };
  } else {
    query = { passengers: req.user.id, status: "Completed" };
  }
  console.log("query", query);
  const trips = await Trip.find(query)
    .select(
      "from_address whereTo_address availableSeats pricePerPerson departureDate totalAmount"
    )
    .populate({ path: "passengers", select: "photo" })
    .lean();

  return success(res, trips, "Trips history retrevied");
});

exports.updateTripStatus = catchAsync(async (req, res, next) => {
  const { status } = req.query;
  const updatedTrip = await Trip.findOneAndUpdate(
    { _id: req.params.id, driver: req.user.id },
    { status },
    { new: true }
  );

  if (!updatedTrip) {
    return next(
      new AppError("You are not allowed to mark this trip completed")
    );
  }

  return successWithoutData(res, `Update trip status to ${status}`);
});

//This function is soley made to retrive user trips in the admin for a specific user
exports.getUserTrips = catchAsync(async (req, res, next) => {
  const userId = req.params.userId;
  let trips;
  if (req.query && req.query.type === "driver") {
    trips = await Trip.find({ driver: userId })
      .populate({
        path: "driver",
        select: "name photo reviewsStats carDetails",
      })
      .populate({ path: "passengers", select: "photo" })
      .lean();
  } else {
    trips = await Trip.find({ passengers: userId })
      .populate({
        path: "driver",
        select: "name photo reviewsStats carDetails",
      })
      .populate({ path: "passengers", select: "photo" })
      .lean();
  }

  return success(res, trips, "Trips fetched successfully");
});
