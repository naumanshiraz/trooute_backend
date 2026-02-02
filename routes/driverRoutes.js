const express = require('express')
const driverController = require('../controllers/driverController')
const authController = require('../controllers/authController');
const upload = require('../utils/uploadFile');

const router = express.Router();

router.use(authController.protect)
router.post('/upload-driver-details', upload.fields([{ name: 'driverLicense' }, { name: 'carPhoto' }]),driverController.createDriverDetails)
router.patch('/switch-to-driver-mode', driverController.switchDriverMode)
router.get('/get-drivers-requests', driverController.getDriversRequests)
router.patch('/:id/approve-driver', driverController.updateDriverStatus);

module.exports = router