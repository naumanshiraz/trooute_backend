const express = require('express')
const authController = require('../controllers/authController')
const tripsController = require('../controllers/tripController')
const adminController = require('../controllers/adminController');
const userController = require('../controllers/userController')
const driverController = require('../controllers/driverController')
const userRole  = require('../constants/userRole');

const router = express.Router();

router.use(authController.protect)
// router.use(authController.restrictTo(userRole.ADMIN))

router.get('/users', adminController.getUsers)
router.get('/driver-requests', driverController.getDriversRequests)

router.get('/users/:id', userController.getUser)
router.get('/user-trips/:userId', tripsController.getUserTrips)
router.get('/get-drivers-requests', adminController.getDriversRequests)
router.patch('/:id/update-driver-status', driverController.updateDriverStatus);
router.patch('/:id/update-user-status', adminController.updateUserStatus);
router.get('/trips', adminController.getTrips);
router.get('/trips/:id', adminController.getTrip);
router.get('/me', userController.getMe);

module.exports = router