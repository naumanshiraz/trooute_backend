const multer = require("multer");
const User = require("./../models/userModel");
const catchAsync = require("./../utils/catchAsync");
const AppError = require("./../utils/appError");
const path = require("path");
const { success } = require("../utils/helperFunction");

const fileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "../public/uploads"));
  },
  filename: (req, file, cb) => {
    let ext = path.extname(file.originalname);
    req.body.photo = `cover-image-${Date.now()}${ext}`;
    cb(null, req.body.photo);
  },
});

const upload = multer({
  storage: fileStorage,
  limits: {
    fileSize: "2mb",
  },
});
exports.uploadUserPhoto = upload.single("photo");

const filterObj = (obj, ...allowedFields) => {
  const newObj = {};
  Object.keys(obj).forEach((el) => {
    if (allowedFields.includes(el)) newObj[el] = obj[el];
  });
  return newObj;
};

exports.getMe = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    return next(new AppError("User not found", 404));
  }

  user.password = undefined;
  user.emailVerifyOTP = undefined;
  user.emailVerifyOTPExpire = undefined;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.carDetails = user.carDetails;
  user.wishlist = user.wishlist;
  user.reviews = user.reviews;

  return success(res, user, "User profile reterived");
});

exports.updateMe = catchAsync(async (req, res, next) => {
  // 1) Create error if user POSTs password data
  if (req.body.password) {
    return next(
      new AppError(
        "This route is not for password updates. Please use /updateMyPassword.",
        400
      )
    );
  }

  // 2) Filtered out unwanted fields names that are not allowed to be updated
  const filteredBody = filterObj(req.body, "name", "phoneNumber");
  if (req.file) filteredBody.photo = req.file.filename;

  // 3) Update user document
  const updatedUser = await User.findByIdAndUpdate(req.user.id, filteredBody, {
    new: true,
    runValidators: true,
  });

  return success(res, updatedUser, "Profile updated successfully");
});

exports.deleteMe = catchAsync(async (req, res, next) => {
  await User.findByIdAndUpdate(req.user.id, { active: false });

  res.status(204).json({
    status: "success",
    data: null,
  });
});

exports.getMyWishlist = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id).populate("wishlist");
  const wishlist = user?.wishlist?.filter((obj) => obj.status === "Scheduled");

  return success(res, "User wishlist fetched Successfully", wishlist);
});

exports.getUser = catchAsync(async (req, res, next) => {
  console.log(req.params.id);
  const user = await User.findById(req.params.id);

  if (!user) {
    return next(new AppError("User not found"));
  }

  return success(res, user, "User fetched");
});
