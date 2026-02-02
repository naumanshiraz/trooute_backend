const crypto = require("crypto");
const mongoose = require("mongoose");
const validator = require("validator");
const bcrypt = require("bcryptjs");
const driverStatus = require("../constants/driverStatus");
const userStatus = require("../constants/userStatus");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Please tell us your name!"],
    },
    email: {
      type: String,
      required: [true, "Please provide your email"],
      // unique: true,
      lowercase: true,
      validate: [validator.isEmail, "Please provide a valid email"],
    },
    role: {
      type: String,
      default: "user",
      enum: ["user", "admin"],
    },
    photo: {
      type: String,
      default: "default.jpg",
    },
    gender: {
      type: String,
      default: "male",
      enum: ["male", "female"],
    },
    driverMode: {
      type: Boolean,
      default: false,
    },
    isApprovedDriver: {
      type: String,
      default: "",
      enum: [
        "",
        driverStatus.APPROVED,
        driverStatus.REJECTED,
        driverStatus.PENDING,
      ],
    },
    stripeConnectedAccountId: {
      type: String,
    },
    stripeToken: {
      type: String,
    },
    carDetails: {
      make: { type: String },
      model: { type: String },
      registrationNumber: { type: String },
      photo: { type: String, default: "default-car.jpg" },
      year: { type: Number },
      color: { type: String },
      driverLicense: { type: String }, // Driver's license information
      reviews: [{ type: mongoose.Schema.Types.ObjectId, ref: "Review" }],
      reviewsStats: {},
    },
    reviews: [{ type: mongoose.Schema.Types.ObjectId, ref: "Review" }],
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: "Trip" }],
    reviewsStats: {},
    password: {
      type: String,
      required: [true, "Please provide a password"],
      minlength: 8,
      select: false,
    },
    phoneNumber: {
      type: String,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailverifyOTP: {
      type: String,
    },
    emailVerifyOTPExpire: {
      type: Date,
    },
    passwordChangedAt: Date,
    passwordResetToken: String,
    passwordResetExpires: Date,
    active: {
      type: Boolean,
      default: true,
      select: false,
    },
    status: {
      type: String,
      default: userStatus.ACTIVE,
    },
  },
  { timestamps: true }
);

userSchema.pre("save", async function (next) {
  // Only run this function if password was actually modified
  if (!this.isModified("password")) return next();

  // Hash the password with cost of 12
  this.password = await bcrypt.hash(this.password, 12);

  next();
});

userSchema.pre("save", function (next) {
  if (!this.isModified("password") || this.isNew) return next();

  this.passwordChangedAt = Date.now() - 1000;
  next();
});

// userSchema.pre(/^find/, function(next) {
//   // this points to the current query
//   this.find({ active: { $ne: false } });
//   next();
// });

userSchema.methods.correctPassword = async function (
  candidatePassword,
  userPassword
) {
  return await bcrypt.compare(candidatePassword, userPassword);
};

userSchema.methods.changedPasswordAfter = function (JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(
      this.passwordChangedAt.getTime() / 1000,
      10
    );

    return JWTTimestamp < changedTimestamp;
  }

  // False means NOT changed
  return false;
};

//get email verification otp
userSchema.methods.getEmailVerificationOTP = function () {
  const emailverifyOTP = `${Math.floor(1000 + Math.random() * 9000)}`; // Generate a 4-digit OTP
  this.emailverifyOTP = crypto
    .createHash("sha256")
    .update(emailverifyOTP)
    .digest("hex");
  // this.emailVerifyOTPExpire = new Date(Date.now() + 10 * 60 * 1000)
  return emailverifyOTP;
};

userSchema.methods.createPasswordResetToken = function () {
  const resetToken = crypto.randomBytes(32).toString("hex");

  this.passwordResetToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  this.passwordResetExpires = Date.now() + 10 * 60 * 1000;

  return resetToken;
};

const User = mongoose.model("User", userSchema);

module.exports = User;
