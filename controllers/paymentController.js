const stripe = require("stripe")(process.env.STRIPE_SECRETE_KEY);
const stripeClient = require("stripe")(process.env.STRIPE_CLIENT_ID);
const path = require("path");
const User = require("../models/userModel");
const Booking = require("../models/bookingModel");
const Trip = require("../models/tripModel");
const {
  success,
  failure,
  successWithoutData,
} = require("../utils/helperFunction");
const catchAsync = require("../utils/catchAsync");

// exports.createCheckoutSession = catchAsync(async(booking, res, next) => {
//      console.log("booking detail",booking?.trip?.driver?.stripeConnectedAccountId)
//   const plateFormFee=booking.plateFormFee || 20;
//   line_items = []

//   line_items.push({price_data:{currency:'usd', product_data:{name: booking._id.toString()}, unit_amount: booking.trip.pricePerPerson*100}, quantity: booking.numberOfSeats})

//   line_items.push({
//     price_data: {
//       currency: 'usd',
//       product_data: {
//         name: 'Plateform Fee',
//       },
//       unit_amount: plateFormFee*100,
//     },
//     quantity:1
//   },)

//   const session = await stripe.checkout.sessions.create({
//     payment_method_types: ['card'],
//     line_items,
//     payment_intent_data: {
//       application_fee_amount: plateFormFee*100,
//       transfer_data: {
//         destination: booking.trip.driver.stripeConnectedAccountId,
//       },
//     },
//     mode: 'payment',
//     success_url: `${process.env.APP_URL}/api/v1/users/payment/payment-success?bookingId=${booking._id}&transactionId={CHECKOUT_SESSION_ID}`,
//     cancel_url: `${process.env.APP_URL}/api/v1/users/payment/payment-failed?bookingId=${booking._id}`,
//   });

//   return res.status(200).json({
//     success: true,
//     message: "Payment Session created.",
//     url: session.url,
//   });

// })

exports.createCheckoutSession = catchAsync(async (booking, res, next) => {
  console.log("createCheckoutSession booking detail = ", booking);
  const plateFormFee = booking.plateFormFee || 1;
  line_items = [];

  line_items.push({
    price_data: {
      currency: "eur",
      product_data: {
        name: booking._id.toString(),
      },
      unit_amount: booking.trip.pricePerPerson * 100,
    },
    quantity: booking.numberOfSeats,
  });

  line_items.push({
    price_data: {
      currency: "eur",
      product_data: {
        name: "Plateform Fee",
      },
      unit_amount: plateFormFee * 100,
    },
    quantity: 1,
  });

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    line_items,
    payment_intent_data: {
      application_fee_amount: plateFormFee * 100,
      transfer_data: {
        destination: booking.trip.driver.stripeConnectedAccountId,
      },
      on_behalf_of: booking.trip.driver.stripeConnectedAccountId, // Add this line to set the connected account
    },
    mode: "payment",
    success_url: `${process.env.APP_URL}/api/v1/users/payment/payment-success?bookingId=${booking._id}&transactionId={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.APP_URL}/api/v1/users/payment/payment-failed?bookingId=${booking._id}`,
  });

  return res.status(200).json({
    success: true,
    message: "Payment Session created.",
    url: session.url,
  });
});

exports.connectStripeAccount = catchAsync(async (req, res) => {
  const state = req.params.id;
  //   const stripeToken = req.query.stripe_token

  const user = await User.findOne({ _id: state });
  console.log("connectStripeAccount", user, state);
  if (!user) {
    return res.json({
      status: "failed",
      message: "Token is invalid or expired",
    });
  }

  const redirect_uri = `${process.env.APP_URL}/api/v1/users/payment/connect/callback`;

  // Generate the OAuth link URL
  const authorizeUrl = stripe.oauth.authorizeUrl({
    client_id: process.env.STRIPE_CLIENT_ID,
    scope: "read_write",
    state,
    redirect_uri,
  });

  res.redirect(authorizeUrl);
});

exports.handleStripeCallback = async (req, res, next) => {
  const { code, state } = req.query;
  try {
    // Exchange the authorization code for an access token
    const response = await stripe.oauth.token({
      grant_type: "authorization_code",
      code: code,
    });
    // Extract the connected account ID from the response
    const connectedAccountId = response.stripe_user_id;
    await User.findByIdAndUpdate(state, {
      stripeConnectedAccountId: connectedAccountId,
      stripeToken: "",
    });

    const filePath = path.join(
      __dirname,
      "../utils/html/accountconnectionsuccessfull.html"
    );
    res.sendFile(filePath);
  } catch (error) {
    console.error("handleStripeCallback error", error);
    res.status(500).json({ error: "Failed to connect Stripe account" });
  }
};

exports.paymentSuccess = catchAsync(async (req, res, next) => {
  const { bookingId, transactionId } = req.query;
  const booking = await Booking.findByIdAndUpdate(
    bookingId,
    {
      status: "Confirmed",
      transactionId: transactionId,
    },
    { new: true }
  );

  await Trip.findByIdAndUpdate(
    booking.trip._id,
    {
      $inc: { totalAmount: booking.amount },
    },
    { new: true }
  );

  return successWithoutData(res, "Booking Confirmed");

  const filePath = path.join(__dirname, "../utils/html/paymentsuccess.html");
  res.sendFile(filePath);
});

exports.paymentFailed = async (req, res, next) => {
  return failure(res, "Book confirmation failed.");
  const filePath = path.join(__dirname, "../utils/html/paymentfailed.html");
  res.sendFile(filePath);
};
