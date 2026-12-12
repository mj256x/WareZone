const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true }, // scrypt hash ("salt:hash") for users created through /users
  name: { type: String, default: 'User' },     // legacy
  fullName: { type: String },
  fullNameAlt: { type: String, default: '' }, // same name in the other language (Arabic/English)
  role: { type: String, default: 'OPERATOR' },
  isActive: { type: Boolean, default: true },
  lastLoginAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
