const driverStatus = require("../constants/driverStatus");
const User = require("../models/userModel");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const { success, successWithoutData } = require("../utils/helperFunction");
const { sendMail } = require("../utils/sendMail");
const { userWelcomeEmailTemplate } = require("../utils/template");
const sendEmailToUser = require("../utils/sendMailWithTemp");
const handlebars = require("handlebars");
const fs = require("fs");
const path = require("path");

exports.switchDriverMode = catchAsync(async (req, res, next) => {
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $set: { driverMode: !req.user.driverMode } }, // Toggle the driverMode
    { new: true }
  );

  if (!user) {
    return next(new AppError("User not found"));
  }

  return successWithoutData(res, "Switched driver mode");
});

exports.createDriverDetails = catchAsync(async (req, res, next) => {
  const { make, model, registrationNumber, year, color } = req.body;
  let photo, driverLicense;

  if (!make) {
    return next(new AppError("Please provide Car's make"));
  }
  if (!model) {
    return next(new AppError("Please Provide car Model"));
  }
  if (!registrationNumber) {
    return next(new AppError("Please Provide Registration Number "));
  }
  if (!year) {
    return next(new AppError("Please Provide Year of Manufacture "));
  }
  if (!color) {
    return next(new AppError(" Please Provide Color "));
  }

  if (req.files && req.files.carPhoto && req.files.carPhoto.length) {
    photo = req.files.carPhoto[0].filename;
  }
  if (req.files && req.files.driverLicense && req.files.driverLicense.length) {
    driverLicense = req.files.driverLicense[0].filename;
  }

  if (!driverLicense) {
    return next(new AppError(" Please Provide Driver License "));
  }

  // Assuming the logged-in user is the driver
  const userId = req.user.id;

  // Update the user's details with car information
  const updatedUser = await User.findByIdAndUpdate(
    userId,
    {
      driverMode: false,
      isApprovedDriver: driverStatus.PENDING,
      carDetails: {
        make,
        model,
        registrationNumber,
        photo,
        year,
        color,
        driverLicense,
      },
    },
    { new: true }
  );
  if (!updatedUser) {
    return next(new AppError("User not found", 404));
  }

  return successWithoutData(res, "Driver detail submited");
});

exports.getDriversRequests = catchAsync(async (req, res, next) => {
  const driversInfo = await User.find({
    isApprovedDriver: { $in: [driverStatus.PENDING, driverStatus.REJECTED] },
  });

  success(res, driversInfo, "Driver requests fetched");
});

exports.updateDriverStatus = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const { status } = req.query;

  let updatedDriver;
  if (status === "approve") {
    updatedDriver = await User.findByIdAndUpdate(
      id,
      { isApprovedDriver: driverStatus.APPROVED },
      { new: true }
    );
  } else if (status === "reject") {
    updatedDriver = await User.findByIdAndUpdate(
      id,
      { isApprovedDriver: driverStatus.REJECTED },
      { new: true }
    );
  }

  const message =
    status === "approve"
      ? `Driver approved successfully`
      : `Driver rejected successfully`;
  if (!updatedDriver) {
    return next(new AppError("Driver not found", 404));
  } else {
    const url = `https://backend.trooute.com/api/v1/users/payment/connect-stripe-account/${updatedDriver._id}`;

    const message2 = `You have one last step left! Please click on the link to connect your stripe account ${url}`;
    // const htmlTemplate = fs.readFileSync('./public/email-templates/01-email-verification.html', 'utf8');
    // const compiledTemplate = handlebars.compile(htmlTemplate);
    // const htmlModified = compiledTemplate({
    //     verificationCode: 1234,
    // });

    // sendMail({
    //   recipient: updatedDriver.email,
    //   emailSubject: "Trooute- verification email",
    //   emailText: message2,
    //   emailBody: htmlModified
    // })

    sendMail({
      recipient: updatedDriver.email,
      emailSubject: "Trooute- verification email",
      emailText: message2,
      emailBody: userWelcomeEmailTemplate({ url }),
    });
    res.status(200).json({
      success: true,
      message,
    });
  }

  //   else{
  // const url = `http://localhost:4000/api/v1/users/payment/connect-stripe-account/${updatedDriver._id}`

  // const message2 = `You have one last step left! Please click on the link to connect your stripe account ${url}`
  // console.log(updatedDriver?.email);
  //     await sendEmailToUser({
  //         email: updatedDriver.email,
  //         subject: "Trooute",
  //         message2,
  //         html: userWelcomeEmailTemplate({ url })
  //      } )

  //  res.status(status).json({
  //   success: true,
  //   message,
  // });

  //     }

  // }
  // const message = status==='approve'?`Driver approved successfully`:`Driver rejected successfully`
  // console.log(status,message,"staus");
  // return successWithoutData(res, message)
});
