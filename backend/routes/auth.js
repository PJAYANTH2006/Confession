const router = require('express').Router();
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

// Passport Config
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "http://localhost:5000/auth/google/callback", // Using absolute URL fixed many OAuth errors
    proxy: true
},
    function (accessToken, refreshToken, profile, done) {
        // Log profile for debugging (optional)
        console.log('Google Auth Success for:', profile.displayName);
        return done(null, profile);
    }
));

passport.serializeUser((user, done) => {
    done(null, user);
});

passport.deserializeUser((obj, done) => {
    done(null, obj);
});

// Routes
router.get('/google', passport.authenticate('google', { scope: ['profile'] }));

router.get('/google/callback', (req, res, next) => {
    passport.authenticate('google', (err, user, info) => {
        if (err) {
            console.error('--- OAUTH ERROR DETAILS ---');
            console.error('Error Object:', err);
            console.error('Info:', info);
            return res.status(500).send(`Auth Error: ${err.message || 'Unknown Error'}`);
        }
        if (!user) {
            return res.redirect('/');
        }
        req.logIn(user, (loginErr) => {
            if (loginErr) return next(loginErr);
            return res.redirect('/');
        });
    })(req, res, next);
});

router.get('/current-user', (req, res) => {
    res.json(req.user || null);
});

router.get('/logout', (req, res) => {
    req.logout((err) => {
        if (err) { return next(err); }
        res.redirect('/');
    });
});

module.exports = router;
