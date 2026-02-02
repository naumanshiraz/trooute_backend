const driverStatus = require("../constants/driverStatus");
const Booking = require("../models/bookingModel");
const Review = require("../models/reviewModel");
const Trip = require("../models/tripModel");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync"); // Assuming you have a catchAsync utility function
const { success, successWithoutData } = require("../utils/helperFunction");
const { createCheckoutSession } = require("./paymentController");

exports.createBooking = catchAsync(async (req, res, next) => {
  // const {tripId} = req.params
  const { trip, numberOfSeats, pickupLocation, note, amount, plateFormFee } =
    req.body;

  const booking = await Booking.create({
    user: req.user._id,
    trip,
    numberOfSeats,
    pickupLocation: {
      address: pickupLocation.address,
      location: { coordinates: pickupLocation.location },
    },
    note,
    amount,
    plateFormFee,
  });

  return successWithoutData(res, "Booking created");
});

exports.approveBooking = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const booking = await Booking.findById(id).populate("trip");

  if (!booking) {
    return next(new AppError("booking not found", 404));
  }
  if (req.user.id !== booking.trip.driver.toString()) {
    return next(
      new AppError("You are not authorized to accept this request!", 403)
    );
  }

  booking.status = "Approved";
  await booking.save();

  await Trip.findByIdAndUpdate(
    booking.trip._id,
    {
      $inc: { availableSeats: -booking.numberOfSeats },
      $push: { passengers: booking.user },
    },
    { new: true } // This option returns the updated document
  );

  return successWithoutData(res, "Booking approved");
});

exports.confirmBooking = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  console.log(id, "id", "req", req.user.id);
  const booking = await Booking.findOne({
    _id: id,
    user: req.user.id,
  }).populate({
    path: "trip",
    select: "driver pricePerPerson",
    populate: {
      path: "driver",
      select: "stripeConnectedAccountId",
    },
  });

  console.log("booking", booking, "booking");

  if (!booking) {
    return next(new AppError("You are not allowed to perform this action."));
  }

  // if(booking.status!=='Approved'){
  //   return next (new AppError ('This booking is not yet approved!', 501));
  // }

  createCheckoutSession(booking, res);

  // booking.status='Confirmed'
  // await booking.save();

  // await Trip.findByIdAndUpdate(
  //   booking.trip,
  //   {
  //     $inc: { totalAmount: booking.amount },
  //   },
  //   { new: true } // This option returns the updated document
  // );

  // return successWithoutData(res,'Booking Confirmed');
});

exports.cancelBooking = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const booking = await Booking.findById(id).populate("trip");

  if (!booking) {
    return next(new AppError("booking not found", 404));
  }

  if (booking.status == "Canceled") {
    return next(new AppError("The booking is already canceled", 500));
  }

  if (
    req.user.id !== booking.trip.driver.toString() &&
    req.user.id !== booking.user.toString()
  ) {
    return next(
      new AppError("You are not authorized to cancel this request!", 403)
    );
  }

  if (booking.status === "Confirmed") {
    await Trip.findByIdAndUpdate(
      booking.trip._id,
      {
        $inc: {
          availableSeats: booking.numberOfSeats,
          totalAmount: -booking.amount,
        },
        $pull: { passengers: booking.user },
      },
      { new: true } // This option returns the updated document
    );
  } else if (booking.status === "Approved") {
    await Trip.findByIdAndUpdate(
      booking.trip._id,
      {
        $inc: {
          availableSeats: booking.numberOfSeats,
        },
        $pull: { passengers: booking.user },
      },
      { new: true } // This option returns the updated document
    );
  }

  booking.status = "Canceled";
  await booking.save();

  return successWithoutData(res, "Booking canceled");
});

exports.completeBooking = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const booking = await Booking.findById(id).populate("trip");

  if (!booking) {
    return next(new AppError("Booking not found"));
  }

  if (booking.status !== "Confirmed" && booking.status !== "Completed") {
    return next(new AppError("Booking is not confirmed yet", 501));
  }

  if (req.user.id !== booking.trip.driver.toString()) {
    return next(
      new AppError("You are not authorized to complete this booking!", 403)
    );
  }

  booking.status = "Completed";
  await booking.save();

  await Trip.findByIdAndUpdate(
    booking.trip._id,
    {
      status: "Completed",
    },
    { new: true } // This option returns the updated document
  );

  return successWithoutData(res, "Booking Completed");
});

exports.getBookings = catchAsync(async (req, res, next) => {
  console.log(req.user, "user");
  if (
    req.user.isApprovedDriver === driverStatus.APPROVED &&
    req.user.driverMode
  ) {
    //Driver bookings are fetched for trips whose status is not completed
    driverBookings(req, res, next);
  } else {
    userBookings(req, res, next);
  }
});

const driverBookings = catchAsync(async (req, res, next) => {
  const { status, tripId } = req.query;

  // Step 1: Find the trips where the user is the driver
  const trips = await Trip.find({
    driver: req.user._id,
    status: { $ne: "Completed" },
  });

  // Step 2: Find the bookings for these trips
  const tripIds = trips.map((trip) => trip._id);

  let query = { trip: { $in: tripIds } };

  if (status) {
    query.status = status;
  }
  if (tripId) {
    query.trip = tripId;
  }

  const bookings = await Booking.find(query)
    .populate({
      path: "trip",
      select:
        "from_address whereTo_address availableSeats departureDate driver pricePerPerson",
      populate: {
        path: "driver",
        select: "name image carDetails",
      },
    })
    .populate({ path: "user", select: "name photo reviewsStats phoneNumber" });

  return success(res, bookings, "Bookings retrieved successfully");
});

const userBookings = catchAsync(async (req, res, next) => {
  const bookings = await Booking.find({ user: req.user.id })
    .populate({
      path: "trip",
      select: "from_address whereTo_address departureDate driver",
      populate: {
        path: "driver",
        select: "name photo reviewsStats carDetails",
      },
    })
    .populate({ path: "user", select: "name photo reviewStats phoneNumber" })
    .lean();

  return success(res, bookings, "Bookings fetched");
});

exports.getBookingDetails = catchAsync(async (req, res, next) => {
  req.user.driverMode && req.user.isApprovedDriver === driverStatus.APPROVED
    ? driverBookingDetails(req, res, next)
    : userBookingDetails(req, res, next);
});

const driverBookingDetails = catchAsync(async (req, res, next) => {
  const bookingId = req.params.id;

  const booking = await Booking.findById(bookingId)
    .populate({
      path: "trip",
      select:
        "from_address whereTo_address departureDate pricePerPerson availableSeats driver",
      populate: [
        {
          path: "driver",
          select:
            "name photo isApprovedDriver stripeConnectedAccountId reviewsStats carDetails",
        },
      ],
    })
    .populate({
      path: "user",
      select: "name photo reviewsStats phoneNumber",
    })
    .lean()
    .exec();

  if (!booking) {
    return next(new AppError("Booking not found", 404));
  }
  const isTripDriver = booking.trip.driver._id.equals(req.user.id);

  if (!isTripDriver) {
    return next(new AppError("You are not allowed to access this booking"));
  }

  const user = booking.user;

  const reviews = await Review.find({
    $and: [
      {
        $or: [
          { user: user, target: booking.trip.driver },
          { user: booking.trip.driver, target: user },
        ],
      },
      { trip: booking.trip._id },
    ],
  });

  booking.driverToUserReview = null;
  booking.userToDriverReview = null;
  booking.userToCarReview = null;
  for (const review of reviews) {
    if (review.targetType == "Driver") {
      booking.userToDriverReview = review;
    } else if (review.targetType == "Car") {
      booking.userToCarReview = review;
    } else if (review.targetType == "User") {
      booking.driverToUserReview = review;
    }
  }

  return success(res, booking, "Booking details fetched");
});

const userBookingDetails = catchAsync(async (req, res, next) => {
  const bookingId = req.params.id;

  const booking = await Booking.findById(bookingId)
    .populate({
      path: "trip",
      select:
        "from_address whereTo_address departureDate pricePerPerson driver passengers luggageRestrictions roundTrip smokingPreference languagePreference note",
      populate: [
        {
          path: "driver",
          select: "name photo reviewsStats carDetails",
        },
        {
          path: "passengers",
          select: "photo",
        },
      ],
    })
    .populate({
      path: "user",
      select: "name photo reviewsStats phoneNumber",
    })
    .lean()
    .exec();

  if (!booking) {
    return next(new AppError("Booking not found", 404));
  }

  const isBookingUser = booking.user._id.equals(req.user._id);

  if (!isBookingUser) {
    return next(new AppError("You are not allowed to access this booking"));
  }

  const driver = booking.trip.driver;

  const reviews = await Review.find({
    $and: [
      {
        $or: [
          { user: driver, target: req.user.id },
          { user: req.user.id, target: driver },
        ],
      },
      { trip: booking.trip._id },
    ],
  });

  booking.driverToUserReview = null;
  booking.userToDriverReview = null;
  booking.userToCarReview = null;
  for (const review of reviews) {
    if (review.targetType == "Driver") {
      booking.userToDriverReview = review;
    } else if (review.targetType == "Car") {
      booking.userToCarReview = review;
    } else if (review.targetType == "User") {
      booking.driverToUserReview = review;
    }
  }

  return success(res, booking, "Booking details fetched");
});
