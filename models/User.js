const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const avatarEmojis = ['🎅', '🧑‍🎄', '🤶', '🎄', '🦌', '⛄', '🎁', '✨'];
const avatarGraphemeSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const emojiPattern = /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u;
const keycapPattern = /^[#*0-9]\uFE0F?\u20E3$/u;

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 30
  },
  password: {
    type: String,
    required: true
  },
  userId: {
    type: String,
    unique: true,
    required: true
  },
  isAdmin: {
    type: Boolean,
    default: false
  },
  avatar: {
    type: String,
    trim: true,
    maxlength: 32,
    default: avatarEmojis[0]
  },
  wish: {
    type: String,
    default: ''
  },
  wishes: {
    type: [{
      type: String,
      trim: true,
      maxlength: 500
    }],
    default: []
  },
  dontGift: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  },
  excludedUsers: [{
    type: String,
    ref: 'User'
  }],
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  assignedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

userSchema.virtual('wishlistItems').get(function() {
  if (this.wishes && this.wishes.length > 0) {
    return this.wishes;
  }

  const legacyWish = typeof this.wish === 'string' ? this.wish.trim() : '';
  return legacyWish ? [legacyWish] : [];
});

userSchema.statics.isValidAvatar = function(avatar) {
  if (typeof avatar !== 'string') return false;

  const trimmedAvatar = avatar.trim();
  if (!trimmedAvatar || trimmedAvatar.length > 32) return false;

  const graphemes = Array.from(avatarGraphemeSegmenter.segment(trimmedAvatar));
  return graphemes.length === 1 && (emojiPattern.test(trimmedAvatar) || keycapPattern.test(trimmedAvatar));
};

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Generate unique user ID
userSchema.statics.generateUserId = async function() {
  let userId;
  let exists = true;
  while (exists) {
    userId = Math.random().toString(36).substring(2, 10).toUpperCase();
    exists = await this.findOne({ userId });
  }
  return userId;
};

const User = mongoose.model('User', userSchema);
User.AVATARS = avatarEmojis;

module.exports = User;

