const User = require('./../models/userModel');
const catchAsync = require('./../utils/catchAsync');
const AppError = require('./../utils/appError');
const { success, successWithoutData } = require('../utils/helperFunction');
const Trip = require('../models/tripModel');
const driverStatus = require('../constants/driverStatus');
const userStatus = require('../constants/userStatus');
const Review = require('../models/reviewModel');
const Booking = require('../models/bookingModel');






exports.getUsers = catchAsync(async(req,res,next)=>{
  const users = await User.find()

  if(!users){
    return next(new AppError("User not found"))
  }

  return success(res, users, 'User fetched')
})



exports.getDriversRequests = catchAsync(async (req, res, next) => {
  const driversInfo = await User.find({
    isApprovedDriver: driverStatus.PENDING
  }).select('name email phoneNumber carDetails driverMode isApprovedDriver'); // Select only necessary fields

  success(res, driversInfo, 'Driver requests fetched');
});


exports.getTrips = catchAsync(async(req,res,next)=>{

  const trips = await Trip.find().populate({path: 'driver', select:'name photo reviewsStats carDetails'}).populate({path: 'passengers', select: 'photo'}).lean();


  return success(res, trips, 'Trips fetched successfully')
})



exports.getTrip = catchAsync(async(req,res,next)=>{

  const trip = await Trip.findById(req.params.id).select('-passengers').populate({path:"driver", select: "name photo reviewsStats carDetails"});


  if (!trip) {
    return next(new AppError("Trip not found.", 404))
  }

  const bookings = await Booking.find({ trip: trip._id }).populate({path:"user"}).lean();

  const result = {
    trip: trip.toObject(),
    bookings
  };


  return success(res , result, 'Trip detail fetched successfully');
})


exports.updateUserStatus = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const {status} = req.query
  
  let updatedUser
  if(status==='activate'){
    updatedUser = await User.findByIdAndUpdate(
      id,
      { status: userStatus.ACTIVE },
      { new: true }
    );
  }else if(status==='block'){
    updatedUser = await User.findByIdAndUpdate(
      id,
      { status: userStatus.BLOCKED },
      { new: true }
    );
  }



  if (!updatedUser) {
    return next(new AppError('User not found', 404))
  }

  const message = status==='activate'?`User activated successfully`:`User blocked successfully`
  return successWithoutData(res, message)
});