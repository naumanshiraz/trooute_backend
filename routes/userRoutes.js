const express = require('express');
const driverRouter = require('./driverRoutes')
const paymentRouter = require('./paymentRoutes')
const userController = require('./../controllers/userController');
const authController = require('./../controllers/authController');
const {verifyEmailVerificationOTP} = require('../controllers/authController');
const upload = require('../utils/uploadFile');

const router = express.Router();

router.post('/signup',upload.single('photo'), authController.signup);
router.post('/verify/email', verifyEmailVerificationOTP); 
// router.post('/resend/email/token', sendOTPForEmailVerificationAgain)
router.post('/login', authController.login);
router.get('/logout', authController.logout);

router.post('/forgotPassword', authController.forgotPassword);
router.post('/resend-token', authController.reSendOTPForEmailVerification);
router.get('/:userId/resetPassword/:token', authController.resetPassword);
router.post('/:userId/set-password', authController.setPassword)
router.get('/:userId/password-reset-success', authController.passwordResetSuccess)

router.use('/payment', paymentRouter)

// Protect all routes after this middleware
router.use(authController.protect);
router.patch('/updateMyPassword', authController.updatePassword);
router.get('/me', userController.getMe);
router.patch(
  '/updateMe',
  userController.uploadUserPhoto,
  userController.updateMe
);
router.delete('/deleteMe', userController.deleteMe);

router.get('/get-my-wishlist', userController.getMyWishlist)

router.use('/driver', driverRouter)

// router.use(authController.restrictTo('admin'));

// router
//   .route('/')
//   .get(userController.getAllUsers)
//   .post(userController.createUser);

// router
//   .route('/:id')
//   .get(userController.getUser)
//   .patch(userController.updateUser)
//   .delete(userController.deleteUser);

module.exports = router;
