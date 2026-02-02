const express=require('express');
const paymentController= require('../controllers/paymentController');
const router=express.Router();


// User Routes
router.post('/create-checkout',paymentController.createCheckoutSession)
router.get('/payment-success',paymentController.paymentSuccess)
router.get('/payment-success',paymentController.paymentFailed)
router.get('/connect-stripe-account/:id', paymentController.connectStripeAccount)
router.get('/connect/callback', paymentController.handleStripeCallback)

module.exports=router; 