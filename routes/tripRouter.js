const express = require("express");
const authController = require("../controllers/authController");
const tripController = require("../controllers/tripController");

const router = express.Router();

router.use(authController.protect);
router.route("/").post(tripController.createTrip).get(tripController.getTrips);
router.get("/trips-history", tripController.getTripsHistory);
router.get("/:id", tripController.TripDetails);
// router.get('/driver-trip-detail/:id',tripController.driverTripDetails)
router.patch("/update-trip-status/:id", tripController.updateTripStatus);

router.route("/:tripId/add-to-wish-list").post(tripController.addToWishlist);

module.exports = router;
