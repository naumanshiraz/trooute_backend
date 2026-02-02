const multer = require('multer');
const path = require('path')

// Define storage configuration for Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Specify the directory where you want to store uploaded files
    cb(null, path.join(__dirname, "../public/uploads"));
  },
  filename: (req, file, cb) => {
    // Get the field name from the request
    const fieldName = file.fieldname.toLowerCase();
    
    // Generate a unique filename using the field name as a prefix
    const timestamp = Date.now();
    const originalName = file.originalname.toLowerCase().split(' ').join('-');
    const uniquePrefix = timestamp + '-' + Math.round(Math.random() * 1E5);
    const filename = `${fieldName}-${uniquePrefix}-${originalName}`;
    
    cb(null, filename);
  },
});



// Create a Multer instance with the specified configuration
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 1024 * 1024 * 5, // Limit file size to 5MB
  },
});

module.exports = upload;
