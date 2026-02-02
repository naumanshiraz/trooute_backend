const express = require('express')
const authController = require('../controllers/authController')
const bookingController = require('../controllers/bookingController')

const router = express.Router();

router.use(authController.protect)
router.route('/').get(bookingController.getBookings).post(bookingController.createBooking)
router.route('/:id').get(bookingController.getBookingDetails)
// router.route('/my-bookings').get(bookingController.getMybookings)
// router.get('/my-bookings/:id',bookingController.userBookingDetail)
// router.get('/driver-booking-detail/:id',bookingController.driverBookingDetail)
router.post('/:id/approve', bookingController.approveBooking)
router.post('/:id/confirm', bookingController.confirmBooking)
router.post('/:id/complete', bookingController.completeBooking)
router.post('/:id/cancel', bookingController.cancelBooking)

module.exports = router