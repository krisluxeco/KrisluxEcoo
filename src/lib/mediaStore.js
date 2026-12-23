import crypto from "crypto";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_SECRET,
});

// Hosting platforms such as Vercel reject request bodies above 4.5 MB.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Detects the real type from the file's first bytes; the browser's claim is not trusted. */
export const sniffType = (b) => {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  if (b.readUInt32BE(0) === 0x1a45dfa3) return { mime: "video/webm", ext: "webm" };
  if (b.subarray(4, 8).toString("latin1") === "ftyp") return { mime: "video/mp4", ext: "mp4" };
  return null;
};

/** Stores a file under an unguessable name and never overwrites. Throws on failure. */
export const storeFile = (buffer, { folder, ext, isPrivate = false }) => {
  const resourceType = ext === "pdf" ? "raw" : ["webm", "mp4"].includes(ext) ? "video" : "image";
  const name = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `krisluxeco/${folder}`,
        public_id: resourceType === "raw" ? `${name}.${ext}` : name,
        resource_type: resourceType,
        type: isPrivate ? "authenticated" : "upload",
        overwrite: false,
        timeout: 60000,
      },
      (err, res) =>
        err || !res?.secure_url
          ? reject(new Error(err?.message || "Storage did not return a file"))
          : resolve({ url: res.secure_url, publicId: res.public_id, resourceType, format: ext })
    );
    stream.end(buffer);
  });
};

/** A link to a private file that stops working after a few minutes. */
export const temporaryUrl = ({ publicId, resourceType, format }) =>
  cloudinary.utils.private_download_url(publicId, resourceType === "raw" ? "" : format, {
    resource_type: resourceType,
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 300,
  });
