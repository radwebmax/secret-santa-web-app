const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Selection = require('../models/Selection');

// Middleware to check if user is logged in
const requireAuth = (req, res, next) => {
  console.log('🔐 Auth check - Session data:', {
    userId: req.session.userId,
    username: req.session.username,
    isAdmin: req.session.isAdmin,
    sessionId: req.sessionID
  });
  if (!req.session.userId) {
    console.log('❌ Auth failed: No userId in session, redirecting to login');
    return res.redirect('/login');
  }
  console.log('✅ Auth passed');
  next();
};

// Dashboard page
router.get('/', requireAuth, async (req, res) => {
  try {
    console.log('📊 Loading dashboard for user:', req.session.userId);
    const user = await User.findById(req.session.userId);
    if (!user) {
      console.log('❌ User not found in database:', req.session.userId);
      req.session.destroy();
      return res.redirect('/login');
    }
    console.log('✅ User found:', user.username);

    if (user.wishes.length === 0 && user.wishlistItems.length > 0) {
      user.wishes = user.wishlistItems;
      await user.save();
    }
    
    const selection = await Selection.findOne();
    const isSelectionActive = Boolean(selection && selection.isActive);
    
    let assignedUser = null;
    if (isSelectionActive && user.assignedTo) {
      assignedUser = await User.findById(user.assignedTo).select('username wishes wish avatar dontGift');
    }
    
    res.render('dashboard', {
      user,
      avatarEmojis: User.AVATARS,
      isSelectionActive,
      assignedUser,
      error: null,
      success: null
    });
  } catch (error) {
    console.error('❌ Dashboard error:', error);
    res.render('dashboard', {
      user: null,
      avatarEmojis: User.AVATARS,
      isSelectionActive: false,
      assignedUser: null,
      error: 'Сталася помилка',
      success: null
    });
  }
});

// Update wish
router.post('/wish', requireAuth, async (req, res) => {
  try {
    const submittedWishes = req.body.wishes !== undefined
      ? req.body.wishes
      : [req.body.wish || ''];
    if (!Array.isArray(submittedWishes) || submittedWishes.some(wish => typeof wish !== 'string')) {
      return res.status(400).json({ success: false, message: 'Надішліть список побажань у правильному форматі.' });
    }

    const wishes = submittedWishes.map(wish => wish.trim()).filter(Boolean);
    if (wishes.length > 5) {
      return res.status(400).json({ success: false, message: 'Можна додати не більше ніж 5 побажань.' });
    }
    if (wishes.some(wish => wish.length > 500)) {
      return res.status(400).json({ success: false, message: 'Кожне побажання має містити не більше ніж 500 символів.' });
    }

    const user = await User.findById(req.session.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Учасника не знайдено.' });
    }
    
    const selection = await Selection.findOne();
    // Allow wish updates if selection is not active, OR if user doesn't have an assignment yet
    if (selection && selection.isActive && user.assignedTo) {
      return res.json({ success: false, message: 'Жеребкування вже розпочалося. Змінити побажання неможливо.' });
    }
    
    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      { $set: { wishes, wish: wishes.join('\n') } },
      { new: true, runValidators: true }
    );
    if (!updatedUser) {
      return res.status(404).json({ success: false, message: 'Учасника не знайдено.' });
    }
    
    res.json({ success: true, message: 'Побажання успішно збережено', wishes: updatedUser.wishlistItems });
  } catch (error) {
    console.error('Wishlist update error:', error);
    res.status(500).json({ success: false, message: 'Не вдалося зберегти вішліст. Спробуй ще раз.' });
  }
});

// Update gift restrictions
router.post('/dont-gift', requireAuth, async (req, res) => {
  try {
    if (!req.body || typeof req.body.dontGift !== 'string') {
      return res.status(400).json({ success: false, message: 'Введи обмеження у правильному форматі.' });
    }

    const dontGift = req.body.dontGift.trim();
    if (dontGift.length > 500) {
      return res.status(400).json({ success: false, message: 'Нотатка має містити не більше ніж 500 символів.' });
    }

    const user = await User.findById(req.session.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Учасника не знайдено.' });
    }

    const selection = await Selection.findOne();
    if (selection && selection.isActive && user.assignedTo) {
      return res.json({ success: false, message: 'Жеребкування вже розпочалося. Змінити нотатку неможливо.' });
    }

    user.dontGift = dontGift;
    await user.save();

    res.json({ success: true, message: 'Обмеження щодо подарунків збережено.' });
  } catch (error) {
    console.error('Gift restriction update error:', error);
    res.status(500).json({ success: false, message: 'Не вдалося зберегти обмеження. Спробуй ще раз.' });
  }
});

// Update avatar
router.post('/avatar', requireAuth, async (req, res) => {
  try {
    const avatar = req.body && req.body.avatar;
    if (!User.isValidAvatar(avatar)) {
      return res.status(400).json({ success: false, message: 'Введи один коректний емодзі.' });
    }

    const user = await User.findById(req.session.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Учасника не знайдено.' });
    }

    user.avatar = avatar.trim();
    await user.save();

    res.json({ success: true, message: 'Аватар збережено.', avatar: user.avatar });
  } catch (error) {
    console.error('Avatar update error:', error);
    res.status(500).json({ success: false, message: 'Не вдалося зберегти аватар. Спробуй ще раз.' });
  }
});

// Add exclusion
router.post('/exclude', requireAuth, async (req, res) => {
  try {
    const { userId } = req.body;
    const user = await User.findById(req.session.userId);
    
    const selection = await Selection.findOne();
    // Allow exclusion updates if selection is not active, OR if user doesn't have an assignment yet
    if (selection && selection.isActive && user.assignedTo) {
      return res.json({ success: false, message: 'Жеребкування вже розпочалося. Змінити виключення неможливо.' });
    }
    
    // Find user by userId
    const excludedUser = await User.findOne({ userId });
    if (!excludedUser) {
      return res.json({ success: false, message: 'Учасника з таким ID не знайдено' });
    }
    
    if (excludedUser._id.toString() === user._id.toString()) {
      return res.json({ success: false, message: 'Не можна виключити себе' });
    }
    
    // Check if already excluded
    if (user.excludedUsers.includes(excludedUser.userId)) {
      return res.json({ success: false, message: 'Цього учасника вже виключено' });
    }
    
    user.excludedUsers.push(excludedUser.userId);
    await user.save();
    
    res.json({ success: true, message: 'Учасника успішно виключено' });
  } catch (error) {
    res.json({ success: false, message: 'Сталася помилка' });
  }
});

// Remove exclusion
router.post('/remove-exclusion', requireAuth, async (req, res) => {
  try {
    const { userId } = req.body;
    const user = await User.findById(req.session.userId);
    
    const selection = await Selection.findOne();
    // Allow exclusion removal if selection is not active, OR if user doesn't have an assignment yet
    if (selection && selection.isActive && user.assignedTo) {
      return res.json({ success: false, message: 'Жеребкування вже розпочалося. Змінити виключення неможливо.' });
    }
    
    user.excludedUsers = user.excludedUsers.filter(id => id !== userId);
    await user.save();
    
    res.json({ success: true, message: 'Виключення успішно скасовано' });
  } catch (error) {
    res.json({ success: false, message: 'Сталася помилка' });
  }
});

// Test route to verify router is working
router.get('/test-route', (req, res) => {
  res.json({ success: true, message: 'Маршрут панелі учасника працює!' });
});

// Update username
router.post('/username', (req, res, next) => {
  console.log('📝 Username route middleware hit!');
  console.log('Request method:', req.method);
  console.log('Request path:', req.path);
  console.log('Request url:', req.url);
  next();
}, requireAuth, async (req, res) => {
  console.log('📝 Username route handler hit!');
  try {
    console.log('📝 Username update request received');
    const { username } = req.body;
    
    if (!username) {
      return res.json({ success: false, message: 'Вкажіть ім’я користувача' });
    }
    
    const user = await User.findById(req.session.userId);
    if (!user) {
      return res.json({ success: false, message: 'Учасника не знайдено' });
    }
    
    // Validate username
    const trimmedUsername = username.trim();
    if (trimmedUsername.length < 3) {
      return res.json({ success: false, message: 'Ім’я користувача має містити щонайменше 3 символи' });
    }
    
    if (trimmedUsername.length > 30) {
      return res.json({ success: false, message: 'Ім’я користувача має містити не більше ніж 30 символів' });
    }
    
    const selection = await Selection.findOne();
    // Only allow username change if selection is not active, OR if user doesn't have an assignment yet
    if (selection && selection.isActive && user.assignedTo) {
      return res.json({ success: false, message: 'Жеребкування вже розпочалося. Змінити ім’я користувача неможливо.' });
    }
    
    // Check if username already exists
    const existingUser = await User.findOne({ username: trimmedUsername });
    if (existingUser && existingUser._id.toString() !== user._id.toString()) {
      return res.json({ success: false, message: 'Це ім’я користувача вже зайняте' });
    }
    
    // Update username
    user.username = trimmedUsername;
    await user.save();
    console.log('✅ Username updated:', trimmedUsername);
    
    // Update session
    req.session.username = user.username;
    req.session.save((err) => {
      if (err) {
        console.error('Session save error:', err);
      }
    });
    
    res.json({ success: true, message: 'Ім’я користувача успішно змінено' });
  } catch (error) {
    console.error('❌ Update username error:', error);
    res.json({ success: false, message: 'Не вдалося змінити ім’я користувача через помилку. Спробуйте ще раз.' });
  }
});

// Log that username route is registered
console.log('✅ Dashboard routes loaded, including /username route');

module.exports = router;

