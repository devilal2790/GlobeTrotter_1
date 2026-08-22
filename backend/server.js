//localhost:27017

const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const User = require('./schema');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/User_details';

function publicUser(user) {
  return {
    id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    city: user.city,
    country: user.country,
    additionalInfo: user.additionalInfo
  };
}

// ==========================================
// 1. MIDDLEWARE
// ==========================================
app.use(cors());
app.use(express.json()); // Parses application/json body

const path = require('path');
app.use(express.static(path.join(__dirname, '../frontend')));

// ==========================================
// 2. DATABASE CONNECTION
// ==========================================
mongoose.connect(MONGO_URI)
  .then(() => console.log('Successfully connected to MongoDB (User_details)'))
  .catch((err) => console.error('MongoDB connection error:', err));


const tripRoutes = require('./routes/tripRoutes');

// ==========================================
// 4. API ROUTES
// ==========================================

// Mount Trip Routes
app.use('/api/trips', tripRoutes);

// Route: Sign-Up (Create Account)
app.post('/api/signup', async (req, res) => {
  try {
    const { 
      firstName, 
      lastName, 
      email, 
      password, 
      phone, 
      city, 
      country, 
      additionalInfo 
    } = req.body;

    // Validate mandatory fields
    if (!firstName || !lastName || !email || !password || !phone || !city || !country) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide all required fields (firstName, lastName, email, password, phone, city, country).' 
      });
    }

    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
    }

    // Check if user already exists by email or phone
    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { phone }]
    });
    if (existingUser) {
      const isEmail = existingUser.email === email.toLowerCase();
      return res.status(400).json({ 
        success: false, 
        message: isEmail 
          ? 'A user with this email address already exists.' 
          : 'A user with this phone number already exists.' 
      });
    }

    // Hash password with salt
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create and save document in MongoDB
    const newUser = new User({
      firstName,
      lastName,
      email: email.toLowerCase(),
      password: hashedPassword,
      phone,
      city,
      country,
      additionalInfo
    });

    const savedUser = await newUser.save();

    return res.status(201).json({
      success: true,
      message: 'Account created successfully!',
      userId: savedUser._id
    });
  } catch (error) {
    console.error('Signup error:', error);

    // Handle Mongo unique index constraint violations (code 11000)
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern || {})[0] || 'email/phone';
      return res.status(400).json({
        success: false,
        message: `A user with this ${duplicateField} already exists.`
      });
    }

    return res.status(500).json({ 
      success: false, 
      message: 'Server error during sign up.', 
      error: error.message 
    });
  }
});

// Route: Login (Authenticate User)
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate login inputs
    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide both email and password.' 
      });
    }

    // Fetch user from MongoDB
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password.' 
      });
    }

    // Compare plain-text password with hashed password in database
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid email or password.' 
      });
    }

    // Return profile data (excluding password)
    return res.status(200).json({
      success: true,
      message: 'Login successful!',
      user: publicUser(user)
    });
  } catch (error) {
    return res.status(500).json({ 
      success: false, 
      message: 'Server error during login.', 
      error: error.message 
    });
  }
});

// ==========================================
// 5. START SERVER
// ==========================================
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});

// Route: Fetch a user's profile for the dashboard
app.get('/api/users/:userId', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const user = await User.findById(req.params.userId).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({ success: true, user: publicUser(user) });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching the user profile.',
      error: error.message
    });
  }
});