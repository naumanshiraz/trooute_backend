const crypto = require("crypto");
const { promisify } = require("util");
const jwt = require("jsonwebtoken");
const handlebars = require("handlebars");
const fs = require("fs");
const path = require("path");
const User = require("./../models/userModel");
const catchAsync = require("./../utils/catchAsync");
const AppError = require("./../utils/appError");
const { sendMail } = require("../utils/sendMail");
const {
  successWithoutData,
  failure,
  successWithToken,
  success,
} = require("../utils/helperFunction");
const userStatus = require("../constants/userStatus");
const userRole = require("../constants/userRole");

const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
};

const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);

  // Remove password from output
  user.password = undefined;
  user.emailVerifyOTP = undefined;
  user.emailVerifyOTPExpire = undefined;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.wishlist = undefined;
  user.reviews = undefined;

  return successWithToken(res, token, "Logged in successfully", user);
};

exports.signup = catchAsync(async (req, res, next) => {
  let photo;
  if (req.file) {
    photo = req.file.filename;
  }

  const newUser = await User.create({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    phoneNumber: req.body.phoneNumber,
    gender: req.body.gender,
    photo,
  });

  // below three lines are for testing. please remove them in production
  // newUser.isEmailVerified = true;
  // await newUser.save();
  // return createSendToken(newUser, 200, res)

  return sendOTPForEmailVerification(newUser, res);
});

const sendOTPForEmailVerification = async ({ _id, email }, res) => {
  let user;
  try {
    user = await User.findOne({ email });
    if (!user) {
      return failure(res, "User not found");
    }
    const emailVerifyOTP = user.getEmailVerificationOTP();
    await user.save({ validateBeforeSave: false });
    const message = `your email verification OTP is :- \n\n${emailVerifyOTP}\n\nif you have not requested this email then please ignore it`;
    const htmlTemplate = fs.readFileSync(
      "./public/email-templates/01-email-verification.html",
      "utf8"
    );
    const compiledTemplate = handlebars.compile(htmlTemplate);
    const htmlModified = compiledTemplate({
      verificationCode: emailVerifyOTP,
    });

    sendMail({
      recipient: user.email,
      emailSubject: "Trooute- verification email",
      emailText: message,
      emailBody: htmlModified,
    });

    return successWithoutData(res, "Verification Email sent.");
  } catch (error) {
    user.emailverifyOTP = undefined;
    user.emailVerifyOTPExpire = undefined;
    await user.save({ validateBeforeSave: false });
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.verifyEmailVerificationOTP = catchAsync(async (req, res, next) => {
  if (!req.body.OTP) {
    return next(new AppError("Please enter email verification OTP", 400));
  }

  const emailverifyOTP = crypto
    .createHash("sha256")
    .update(req.body.OTP)
    .digest("hex");

  const isUser = await User.findOne({ emailverifyOTP });
  if (!isUser) {
    return next(new AppError("Your OTP was expired", 404));
  }
  if (isUser.isEmailVerified) {
    return next(new AppError("Your email is already verified", 400));
  }
  // const user = await User.findOne({ emailverifyOTP, emailVerifyOTPExpire: { $gt: Date.now() } });

  const user = await User.findOne({ emailverifyOTP });

  if (!user) {
    return next(new AppError("Your OTP was expired", 400));
  }
  user.isEmailVerified = true;
  user.emailverifyOTP = null;
  await user.save({ validateBeforeSave: false });
  res.status(200).json({ success: true, message: "Email verified" });
});

exports.login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  // 1) Check if email and password exist
  if (!email || !password) {
    return next(new AppError("Please provide email and password!", 400));
  }

  console.log(email, password, "user name password");
  // 2) Check if user exists && password is correct
  const user = await User.findOne({ email, status: userStatus.ACTIVE }).select(
    "+password"
  );

  console.log(user, "user");

  if (!user || !(await user.correctPassword(password, user.password))) {
    return next(new AppError("Incorrect email or password", 401));
  }

  if (!user.isEmailVerified) {
    return sendOTPForEmailVerification(user, res);
  }

  // 3) If everything ok, send token to client
  createSendToken(user, 200, res);
});

exports.logout = (req, res) => {
  res.cookie("jwt", "loggedout", {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
  });
  res.status(200).json({ status: "success" });
};

exports.protect = catchAsync(async (req, res, next) => {
  // 1) Getting token and check of it's there
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    return next(
      new AppError("You are not logged in! Please log in to get access.", 401)
    );
  }

  console.log("token", token);

  // 2) Verification token
  const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);

  // 3) Check if user still exists
  const currentUser = await User.findById(decoded.id);
  if (!currentUser) {
    return next(
      new AppError(
        "The user belonging to this token does no longer exist.",
        401
      )
    );
  }

  // 4) Check if user changed password after the token was issued
  if (currentUser.changedPasswordAfter(decoded.iat)) {
    return next(
      new AppError("User recently changed password! Please log in again.", 401)
    );
  }

  // GRANT ACCESS TO PROTECTED ROUTE
  console.log("current user", currentUser, "current user");
  req.user = currentUser;
  res.locals.user = currentUser;
  next();
});

// Only for rendered pages, no errors!
exports.isLoggedIn = async (req, res, next) => {
  if (req.cookies.jwt) {
    try {
      // 1) verify token
      const decoded = await promisify(jwt.verify)(
        req.cookies.jwt,
        process.env.JWT_SECRET
      );

      // 2) Check if user still exists
      const currentUser = await User.findById(decoded.id);
      if (!currentUser) {
        return next();
      }

      // 3) Check if user changed password after the token was issued
      if (currentUser.changedPasswordAfter(decoded.iat)) {
        return next();
      }

      // THERE IS A LOGGED IN USER
      res.locals.user = currentUser;
      return next();
    } catch (err) {
      return next();
    }
  }
  next();
};

exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    // roles ['admin', 'lead-guide']. role='user'
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError("You do not have permission to perform this action", 403)
      );
    }

    next();
  };
};

exports.setPassword = catchAsync(async (req, res, next) => {
  const { userId } = req.body;
  console.log(req.body);
  console.log(userId);

  const user = await User.findById(userId);

  if (!user) {
    return next(new AppError("User not found", 404));
  }

  user.password = req.body.password;

  await user.save({ validateBeforeSave: false });

  return res.json({
    redirectTo: `${process.env.APP_URL}/api/v1/users/${userId}/password-reset-success`,
  });
});

exports.passwordResetSuccess = catchAsync(async (req, res, next) => {
  return res.sendFile(
    path.join(__dirname, "../public/pages/reset-success.html")
  );
});

exports.resetPassword = catchAsync(async (req, res, next) => {
  const hashedToken = crypto
    .createHash("sha256")
    .update(req.params.token)
    .digest("hex");

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  });

  // 2) If token has not expired, and there is user, set the new password
  if (!user) {
    return res.sendFile(
      path.join(__dirname, "../public/pages/link-expired.html")
    );
  }

  return res.sendFile(
    path.join(__dirname, "../public/pages/reset-password.html")
  );
});

exports.forgotPassword = catchAsync(async (req, res, next) => {
  // 1) Get user based on POSTed email
  const user = await User.findOne({ email: req.body.email });
  if (!user) {
    return next(new AppError("There is no user with email address.", 404));
  }

  // 2) Generate the random reset token
  const resetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  // 3) Send it to user's email
  try {
    const resetURL = `${req.protocol}://${req.get("host")}/api/v1/users/${
      user._id
    }/resetPassword/${resetToken}`;
    const message = `
    Hello ${user.name},
    We received a request to reset your password. If you did not initiate this request, you can safely ignore this email.
    To reset your password, click on the following link:
    ${resetURL}
    
    This link will expire in 10 minutes.

    If you have any questions or need further assistance, please contact our support team at [Support Email Address].
    
    Best regards,
    Trooute
    `;
    sendMail({
      recipient: req.body.email,
      emailSubject: "Password forgot email",
      emailText: message,
    });

    res.status(200).json({
      status: "success",
      message: "Token sent to email!",
    });
  } catch (err) {
    console.log(err);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save({ validateBeforeSave: false });

    return next(
      new AppError("There was an error sending the email. Try again later!"),
      500
    );
  }
});

exports.updatePassword = catchAsync(async (req, res, next) => {
  // 1) Get user from collection
  const user = await User.findById(req.user.id).select("+password");

  // 2) Check if POSTed current password is correct
  if (!(await user.correctPassword(req.body.passwordCurrent, user.password))) {
    return next(new AppError("Your current password is wrong.", 401));
  }

  // 3) If so, update password
  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  await user.save();
  // User.findByIdAndUpdate will NOT work as intended!

  // 4) Log user in, send JWT
  createSendToken(user, 200, res);
});

exports.reSendOTPForEmailVerification = catchAsync(async (req, res, next) => {
  sendOTPForEmailVerification({ email: req.body.email }, res);
});
