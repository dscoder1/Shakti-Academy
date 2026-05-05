require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');

const app = express();
const PORT = process.env.PORT || 5000;

// Security middleware
app.use(helmet());
app.use(morgan('combined'));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: { success: false, message: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  methods: ['GET', 'POST'],
  credentials: true
}));

app.use(express.json({ limit: '10kb' }));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/shakti-academy')
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.error('❌ MongoDB Error:', err));

// Contact Schema
const contactSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true },
  phone: { type: String, required: true, trim: true },
  course: { type: String, required: true },
  city: { type: String, required: true, trim: true },
  qualification: { type: String, required: true },
  queryType: { type: String, required: true, enum: ['admission', 'course-info', 'fees', 'scholarship', 'other'] },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now },
  ip: { type: String }
});

const Contact = mongoose.model('ContactCoaching', contactSchema);

// Validation rules
const contactValidation = [
  body('fullName').trim().notEmpty().withMessage('Full name is required').isLength({ max: 100 }),
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('phone').matches(/^[6-9]\d{9}$/).withMessage('Valid 10-digit Indian phone number required'),
  body('course').notEmpty().withMessage('Course selection is required'),
  body('city').trim().notEmpty().withMessage('City is required'),
  body('qualification').notEmpty().withMessage('Qualification is required'),
  body('queryType').isIn(['admission', 'course-info', 'fees', 'scholarship', 'other']).withMessage('Valid query type required'),
  body('message').trim().notEmpty().withMessage('Message is required').isLength({ max: 1000 })
];

// Routes
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Shakti Academy API is running', timestamp: new Date() });
});

app.post('/api/contact', contactValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { fullName, email, phone, course, city, qualification, queryType, message } = req.body;

    const contact = new Contact({
      fullName, email, phone, course, city, qualification, queryType, message,
      ip: req.ip
    });

    await contact.save();

    res.status(201).json({
      success: true,
      message: 'Your enquiry has been submitted successfully! We will contact you soon.'
    });
  } catch (error) {
    console.error('Contact form error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
  }
});

app.get('/api/contacts', async (req, res) => {
  try {
    const contacts = await Contact.find().sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, count: contacts.length, data: contacts });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// 404
app.use('*', (req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

app.listen(PORT, () => {
  console.log(`🚀 Shakti Academy Server running on port ${PORT}`);
});
