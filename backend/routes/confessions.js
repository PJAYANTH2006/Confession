const router = require('express').Router();
const Confession = require('../models/Confession');

// Middleware to check if authenticated
const ensureAuth = (req, res, next) => {
    if (req.isAuthenticated()) {
        return next();
    }
    res.status(401).json({ error: 'Not authorized' });
};

// GET all confessions
router.get('/', async (req, res) => {
    try {
        const confessions = await Confession.find().sort({ createdAt: -1 });
        res.json(confessions);
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

// POST a confession
router.post('/', ensureAuth, async (req, res) => {
    const { text, secretCode, category } = req.body;
    if (!text || !secretCode || secretCode.length < 4) {
        return res.status(400).json({ error: 'Invalid input. Code must be 4+ chars.' });
    }

    try {
        console.log('User posting:', req.user);
        const newConfession = new Confession({
            text,
            secretCode,
            category: category || 'General',
            userId: req.user ? req.user.id : undefined
        });
        await newConfession.save();
        res.json(newConfession);
    } catch (err) {
        console.error('Error in POST /confessions:', err);
        res.status(500).json({ error: 'Server error: ' + err.message });
    }
});

// PUT (Edit) confession
router.put('/:id', ensureAuth, async (req, res) => {
    const { secretCode, text } = req.body;
    try {
        const confession = await Confession.findById(req.params.id);
        if (!confession) return res.status(404).json({ error: 'Confession not found' });

        // Verify secret code
        if (confession.secretCode !== secretCode) {
            return res.status(403).json({ error: 'Invalid secret code' });
        }

        confession.text = text;
        await confession.save();
        res.json(confession);
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

// DELETE confession
router.delete('/:id', ensureAuth, async (req, res) => {
    // Note: Delete often sends data in query or body. Let's assume body for safety check.
    // Standard DELETE doesn't always support body in all clients, but axios/fetch does.
    // Alternatively, we could use a header or separate endpoint, but body is fine for now.
    const { secretCode } = req.body;

    try {
        const confession = await Confession.findById(req.params.id);
        if (!confession) return res.status(404).json({ error: 'Confession not found' });

        if (confession.secretCode !== secretCode) {
            return res.status(403).json({ error: 'Invalid secret code' });
        }

        await confession.deleteOne();
        res.json({ message: 'Confession deleted' });
    } catch (err) {
        res.status(500).json({ error: 'Server error' });
    }
});

// POST reaction
router.post('/:id/react', ensureAuth, async (req, res) => {
    const { type } = req.body; // 'like', 'love', 'laugh'
    const userId = req.user.id; // User ID from session

    if (!['like', 'love', 'laugh'].includes(type)) {
        return res.status(400).json({ error: 'Invalid reaction type' });
    }

    try {
        const confession = await Confession.findById(req.params.id);
        if (!confession) return res.status(404).json({ error: 'Confession not found' });

        // Initialize arrays if they don't exist (migrations for old documents)
        if (!Array.isArray(confession.reactions.like)) confession.reactions.like = [];
        if (!Array.isArray(confession.reactions.love)) confession.reactions.love = [];
        if (!Array.isArray(confession.reactions.laugh)) confession.reactions.laugh = [];

        // Check if user has already reacted with THIS type
        const hasReactedType = confession.reactions[type].includes(userId);

        // Remove user from ALL reaction arrays first (to ensure single reaction)
        confession.reactions.like = confession.reactions.like.filter(id => id !== userId);
        confession.reactions.love = confession.reactions.love.filter(id => id !== userId);
        confession.reactions.laugh = confession.reactions.laugh.filter(id => id !== userId);

        // If they hadn't reacted with this type before, add them back (toggle ON)
        // If they HAD reacted, we just removed it above (toggle OFF)
        if (!hasReactedType) {
            confession.reactions[type].push(userId);
        }

        confession.markModified('reactions');
        await confession.save();
        res.json(confession);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
