const path = require("path");
const fs = require("fs");
const pathToFFMPEG = require("ffmpeg-static");
const { promisify } = require("util");
const exec = promisify(require("child_process").exec);
const {
  isProductionServerless,
  thumbnailDir,
  thumbnailPublicPrefix,
  videoDir,
} = require("../conf/paths");
const { PLACEHOLDER_THUMB } = require("../conf/storage");

/*
 * ffmpeg-static ships a binary inside node_modules. On a serverless deploy the
 * executable bit does not always survive being unpacked, so set it once at
 * startup rather than failing on the first upload.
 */
let ffmpegReady = false;
function prepareFfmpeg() {
  if (ffmpegReady || !pathToFFMPEG) return;
  try {
    fs.chmodSync(pathToFFMPEG, 0o755);
  } catch (err) {
    // Already executable, or a read-only filesystem. Let the exec call decide.
  }
  ffmpegReady = true;
}

/*
 * When running serverless, multer keeps the upload in memory, so there is no
 * file on disk for ffmpeg to read. Write the buffer to /tmp first — the only
 * writable place in that environment — and clean it up afterwards.
 */
async function materialiseSource(file) {
  if (file.path) {
    return { sourcePath: file.path, isTemporary: false };
  }
  if (!file.buffer) {
    throw new Error("Upload has neither a path nor a buffer.");
  }
  const ext = path.extname(file.originalname) || ".mp4";
  const sourcePath = path.join(videoDir, `src-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  await fs.promises.writeFile(sourcePath, file.buffer);
  return { sourcePath, isTemporary: true };
}

module.exports = {
  makeThumbnail: async function (req, res, next) {
    if (!req.file) {
      req.flash("error", "File upload failed.");
      return res.redirect("/posts/postvideo");
    }

    let temporarySource = null;

    try {
      if (!pathToFFMPEG) {
        throw new Error("ffmpeg-static did not provide a binary path.");
      }
      prepareFfmpeg();

      const { sourcePath, isTemporary } = await materialiseSource(req.file);
      if (isTemporary) temporarySource = sourcePath;

      const baseName = (req.file.filename || path.basename(sourcePath)).split(".")[0];
      const outputPath = path.join(thumbnailDir, `thumbnail-${baseName}.jpg`);

      /*
       * -ss before -i seeks without decoding everything up to that point.
       * scale=640:-2 keeps the video's aspect ratio; the previous 200x200
       * squashed every widescreen frame into a square.
       * JPEG rather than PNG: the same frame is ~27 KB instead of ~254 KB,
       * which matters when the home page shows a grid of them.
       */
      await exec(
        `"${pathToFFMPEG}" -ss 00:00:01 -i "${sourcePath}" -frames:v 1 -vf "scale=640:-2" -q:v 4 -y "${outputPath}"`,
        { timeout: 20000 }
      );

      if (!fs.existsSync(outputPath)) {
        throw new Error("ffmpeg reported success but wrote no file.");
      }

      req.file.thumbnail = `${thumbnailPublicPrefix}/thumbnail-${baseName}.jpg`;
    } catch (error) {
      // A missing thumbnail must never block the upload itself.
      console.error("Thumbnail generation failed:", error.message);
      req.file.thumbnail = PLACEHOLDER_THUMB;
    } finally {
      if (temporarySource) {
        fs.promises.unlink(temporarySource).catch(() => {});
      }
    }

    return next();
  },
};
