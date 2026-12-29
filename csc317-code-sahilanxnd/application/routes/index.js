var express = require('express');
var router = express.Router();
const db = require('../conf/database');

// Homepage
router.get('/', async function (req, res, next) {
  try {
    /*
     * A correlated subquery rather than GROUP BY, so this does not depend on
     * the server's ONLY_FULL_GROUP_BY setting.
     *
     * The `featured` column is optional: if the ALTER TABLE has not been run
     * yet the first query fails and we fall back to ordering by likes, so the
     * home page keeps working either way.
     */
    const baseSelect = `
      SELECT p.post_id, p.title, p.description, p.thumbnail, p.created_at, u.username,
             (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.post_id) AS like_count`;

    let posts;
    let hasFeaturedColumn = true;
    try {
      [posts] = await db.query(`
        ${baseSelect}, p.featured
        FROM post p
        JOIN user u ON u.user_id = p.user_id
        ORDER BY p.featured DESC, like_count DESC, p.created_at DESC
      `);
    } catch (err) {
      hasFeaturedColumn = false;
      [posts] = await db.query(`
        ${baseSelect}
        FROM post p
        JOIN user u ON u.user_id = p.user_id
        ORDER BY like_count DESC, p.created_at DESC
      `);
    }

    /*
     * Whatever sits first leads the page. The badge has to describe the real
     * reason it is there: a post you picked, the one with the most likes, or
     * simply the newest.
     */
    const featured = posts.length ? posts[0] : null;
    const rest = posts.slice(1);
    let featuredLabel = 'Latest upload';
    if (featured) {
      if (hasFeaturedColumn && Number(featured.featured) === 1) featuredLabel = 'Featured';
      else if (Number(featured.like_count) > 0) featuredLabel = 'Most liked';
    }

    res.render('index', {
      title: 'iTube',
      featured,
      featuredLabel,
      posts: rest,
      hasPosts: posts.length > 0,
      navHome: true,
      messages: req.flash()
    });
  } catch (err) {
    console.error('Homepage query failed:', err.message);
    res.render('index', {
      title: 'iTube',
      featured: null,
      posts: [],
      hasPosts: false,
      navHome: true,
      messages: req.flash(),
      error: 'Failed to load posts'
    });
  }
});

// How the project is built
router.get('/about', function (req, res) {
  res.render('about', { title: 'How iTube is built', navAbout: true });
});

/*
 * /viewpost used to render a page whose only content was "no post selected".
 * A post is always reached as /posts/:id, so send people somewhere useful.
 */
router.get('/viewpost', function (req, res) {
  res.redirect('/');
});

/*
 * /login, /registration and /postvideo used to be duplicated here as well as
 * in routes/users.js and routes/posts.js. The copies here did not pass flash
 * messages to the view, so a failed login silently re-rendered an empty form.
 * They now redirect to the real routes.
 */
router.get('/login', (req, res) => res.redirect('/users/login'));
router.get('/registration', (req, res) => res.redirect('/users/registration'));
router.get('/postvideo', (req, res) => res.redirect('/posts/postvideo'));

module.exports = router;
