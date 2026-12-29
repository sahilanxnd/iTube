'use strict';

/**
 * Handlebars view helpers. Kept out of app.js so they can be rendered and
 * checked on their own.
 */
module.exports = {

  // "3 days ago" instead of a raw Date#toString
  timeAgo: function (value) {
    if (!value) return "";
    const then = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(then.getTime())) return "";
    const secs = Math.max(0, Math.floor((Date.now() - then.getTime()) / 1000));
    const mins = Math.floor(secs / 60), hours = Math.floor(mins / 60), days = Math.floor(hours / 24);
    if (secs < 45) return "just now";
    if (mins < 60) return mins === 1 ? "a minute ago" : mins + " minutes ago";
    if (hours < 24) return hours === 1 ? "an hour ago" : hours + " hours ago";
    if (days === 1) return "yesterday";
    if (days < 7) return days + " days ago";
    if (days < 14) return "a week ago";
    if (days < 31) return Math.floor(days / 7) + " weeks ago";
    if (days < 365) { const m = Math.floor(days / 30); return m === 1 ? "a month ago" : m + " months ago"; }
    const y = Math.floor(days / 365);
    return y === 1 ? "a year ago" : y + " years ago";
  },
  // full date for the title attribute / <time datetime>
  isoDate: function (value) {
    if (!value) return "";
    const d = value instanceof Date ? value : new Date(value);
    return Number.isNaN(d.getTime()) ? "" : d.toISOString();
  },
  longDate: function (value) {
    if (!value) return "";
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  },
  plural: function (n, one, many) {
    return Number(n) === 1 ? one : many;
  },
  mediaSrc: function (value) {
    if (!value) return "";
    if (String(value).startsWith("http://") || String(value).startsWith("https://")) {
      return value;
    }
    let cleaned = String(value).replace(/^\/?public\//, "");
    /*
     * Older rows stored just the filename for a video, with no folder, so
     * this produced /public/<name> and 404d. Anything without a slash is
     * one of those and lives in public/videos.
     */
    if (!cleaned.includes("/")) {
      cleaned = `videos/${cleaned}`;
    }
    return `/public/${cleaned}`;
  },
};
