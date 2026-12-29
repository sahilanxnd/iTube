var express = require('express');
var router = express.Router();
const { doesUsernameExist, doesEmailExist, validatePassword, validateUsername, validateEmail } = require('../middleware/validate');
const db = require('../conf/database');
const bcrypt = require('bcryptjs');

// 3 was far too low to be meaningful; 12 is the current sensible default.
const BCRYPT_ROUNDS = 12;

router.get('/registration', function (req, res, next) {
  res.render('registration', {
    title: 'Register',
    navRegister: true,
    messages: req.flash(),
    js: ['registration.js']
  });
});

router.post('/registration',
  validateUsername,
  validatePassword,
  validateEmail,
  doesUsernameExist,
  doesEmailExist,
  async function (req, res, next) {
    var { username, email, password } = req.body;
    try {
      const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
      var [resultObject, _] = await db.query(`INSERT INTO user(username, email, password_hash) VALUES(?,?,?);`, [username, email, hashedPassword]);
      if (resultObject && resultObject.affectedRows) {
        req.flash('success', 'Account created. You can sign in now.');
        return req.session.save(() => res.redirect('/users/login'));
      } else {
        return req.session.save(() => {
          req.flash("error", "Account creation failed.");
          return res.redirect('/users/registration');
        });
      }
    } catch (err) { next(err); }
  });

router.post('/login', async (req, res, next) => {
  const { username, password } = req.body;
  try {
    const [rows, _] = await db.query('SELECT * FROM user WHERE username = ?', [username]);
    if (rows.length === 1) {
      const user = rows[0];
      const match = await bcrypt.compare(password, user.password_hash);
      if (match) {
        req.session.user = { id: user.user_id, username: user.username, email: user.email };
        return res.redirect('/');
      }
    }
    req.flash('error', 'Invalid username or password.');
    req.session.save(() => res.redirect('/users/login'));
  } catch (err) { next(err); }
});

router.get('/login', (req, res) => {
  res.render('login', { title: 'Login', navLogin: true, messages: req.flash() });
});

/*
 * POST, not GET: a GET logout can be triggered by any other site simply by
 * embedding <img src=".../users/logout">.
 */
router.post('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) { console.error(err); }
    res.redirect('/');
  });
});

router.get('/profile', async (req, res) => {
  if (!req.session.user) {
    req.flash("error", "You must be logged in to view your profile.");
    return res.redirect('/users/login');
  }
  try {
    let posts;
    try {
      [posts] = await db.query(
        `SELECT post_id, title, featured FROM post WHERE user_id = ? ORDER BY created_at DESC`,
        [req.session.user.id]
      );
    } catch (err) {
      // featured column not added yet
      [posts] = await db.query(
        `SELECT post_id, title FROM post WHERE user_id = ? ORDER BY created_at DESC`,
        [req.session.user.id]
      );
    }
    res.render('profile', {
      title: 'My Profile',
      navProfile: true,
      user: req.session.user,
      posts,
      messages: req.flash()
    });
  } catch (err) {
    console.error("Profile fetch error:", err.message);
    req.flash("error", "Failed to load profile data.");
    res.redirect('/');
  }
});

module.exports = router;