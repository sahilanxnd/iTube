require("dotenv").config();

const createError = require("http-errors");
const express = require("express");
const favicon = require('serve-favicon');
const path = require("path");
const cookieParser = require("cookie-parser");
const logger = require("morgan");
const handlebars = require("express-handlebars");
const indexRouter = require("./routes/index");
const usersRouter = require("./routes/users");
const postRouter = require('./routes/posts');
const session = require('express-session');
const mysql = require('mysql2/promise');
const MySQLStore = require('express-mysql-session')(session);
const flash = require('express-flash');
const { getDbConfig } = require('./conf/db-config');

const app = express();

// Never ship a secret in source. Set SESSION_SECRET in .env and in Vercel.
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET) {
  throw new Error("SESSION_SECRET is not set. Add it to .env (and to the Vercel project's environment variables).");
}
const IS_PRODUCTION = process.env.NODE_ENV === "production";

app.set("trust proxy", 1);

app.engine(
  "hbs",
  handlebars({
    layoutsDir: path.join(__dirname, "views/layouts"), //where to look for layouts
    partialsDir: path.join(__dirname, "views/partials"), // where to look for partials
    extname: ".hbs", //expected file extension for handlebars files
    defaultLayout: "layout", //default layout for app, general template for all pages in app
    helpers: require('./conf/helpers'),
  })
);

// express-mysql-session strips `ssl` from options, so pass a pool with TLS already configured.
const sessionPool = mysql.createPool(getDbConfig());
const sessionStore = new MySQLStore({}, sessionPool);

// view engine setup
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "hbs");



app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser(SESSION_SECRET));
app.use(favicon(__dirname + '/public/favicon.ico'));
app.use("/public", express.static(path.join(__dirname, "public")));

app.use(session({
  key: 'csid',
  secret: SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: "lax"
  }
}));

app.use(flash());

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  /*
   * Rendered pages differ depending on who is signed in, so they must never
   * be cached. Without this the browser reuses the signed-out copy of a page
   * after you log in, and the nav still shows Login / Register until a hard
   * reload. Static files under /public are mounted above this and keep their
   * normal caching.
   */
  res.set("Cache-Control", "no-store");
  next();
});


app.use("/", indexRouter); 
app.use("/users", usersRouter); 
app.use('/posts', postRouter);



/**
 * Catch all route, if we get to here then the 
 * resource requested could not be found.
 */
app.use((req, res, next) => {
  next(createError(404, `The route ${req.method} : ${req.url} does not exist.`));
})


/**
 * Error Handler, used to render the error html file
 * with relevant error information.
 */
app.use(function (err, req, res, next) {
  const status = err.status || 500;

  // Log the full error server-side; never send the stack to the browser.
  if (status >= 500) {
    console.error(err);
  }

  res.status(status);
  res.render("error", {
    title: status === 404 ? "Page not found" : "Something went wrong",
    status,
    notFound: status === 404,
    // Only ever rendered when running locally.
    stack: IS_PRODUCTION ? null : err.stack,
  });
});

module.exports = app;
