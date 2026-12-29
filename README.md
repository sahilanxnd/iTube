# iTube

A video sharing site — make an account, upload a clip, and watch, like and comment on what other people have posted. Built with Node, Express and Handlebars, deployed on Vercel.

**Live:** https://computer-science-projects-two.vercel.app

![The iTube home page](docs/home.png)

## What it does

- Accounts with registration, login and sessions
- A profile page listing your own uploads, with delete
- Video upload, stored off the server so files survive a redeploy
- Thumbnails generated automatically from one second into each video
- A feed with a featured video you choose, and search over titles and descriptions
- Likes and comments

![Watching a video](docs/watch.png)

## How it fits together

```
browser  →  express app  →  TiDB Cloud     accounts, posts, comments, likes, sessions
            routes,      →  Vercel Blob    video files and thumbnails
            templates
```

Pages are rendered on the server and sent as plain HTML — no React. The whole site is a list of videos, a player and a comment thread, so a frontend framework would have been more to build and more to maintain than it was worth. It also means the pages still work with JavaScript off.

## Stack

| | |
|---|---|
| Server | Node, Express |
| Views | Handlebars |
| Database | TiDB Cloud — MySQL-compatible, via `mysql2` over TLS |
| Sessions | `express-mysql-session`, stored in the database |
| File storage | Vercel Blob |
| Thumbnails | `ffmpeg-static` |
| Passwords | bcrypt |
| Hosting | Vercel, deployed from `main` |
