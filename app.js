const path = require('path');
const express = require('express');
const morgan = require('morgan')
const cors = require('cors')

const AppError = require('./utils/appError');
const globalErrorHandler = require('./controllers/errorController');
const userRouter = require('./routes/userRoutes');
const tripRouter = require('./routes/tripRouter')
const bookingRouter = require('./routes/bookingRouter');
const reviewRouter = require('./routes/reviewRouter')
const catchAsync = require('./utils/catchAsync');
const adminRouter = require('./routes/adminRouter')
const payment = require('./routes/paymentRoutes')
const { default: mongoose } = require('mongoose');


const app = express();




// 1) GLOBAL MIDDLEWARES
app.use(cors())

app.use(morgan('dev'));

// Serving static files
app.use('/files', express.static(path.join(__dirname, 'public/uploads')));




// Body parser, reading data from body into req.body
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));




// 3) ROUTES
app.get('/', (req, res)=>{
  res.json({message: "App is running"})
})

app.use('/api/v1/users', userRouter);
app.use('/api/v1/trips', tripRouter);
app.use('/api/v1/review', reviewRouter);
app.use('/api/v1/reviews', reviewRouter);
app.use('/api/v1/bookings', bookingRouter);
app.use('/api/v1/admin', adminRouter)
// app.use('/api/v1/payment', payment)
app.use('/api/v1/delete-all-data', catchAsync(async(req, res, next)=>{


    // Get the list of all collections in the database
    const collections = await mongoose.connection.db.collections();
    
    
    // Iterate over each collection and delete all documents
    Promise.all(collections.map(collection => collection.deleteMany({})))
      .then(() => {
        console.log('Database is now empty.');
      })
      .catch(error => {
        console.error('Error deleting documents:', error);
        mongoose.connection.close();
      });
    
        res.json({
            messeage: "Deleted all data successfully"
        })
    })
);


app.all('*', (req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

app.use(globalErrorHandler);

module.exports = app;
