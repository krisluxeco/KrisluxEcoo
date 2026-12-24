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

/** Removes private files. A storage failure is logged and never blocks the caller. */
export const removePrivateFiles = (files) =>
  Promise.all(
    files.filter((f) => f?.publicId).map((f) =>
      cloudinary.uploader
        .destroy(f.publicId, { resource_type: f.resourceType || "image", type: "authenticated", invalidate: true })
        .catch((err) => console.error("Private file could not be removed:", err?.message || err))
    )
  );

/** A link to a private file that stops working after a few minutes. */
export const temporaryUrl = ({ publicId, resourceType, format }) =>
  cloudinary.utils.private_download_url(publicId, resourceType === "raw" ? "" : format, {
    resource_type: resourceType,
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 300,
  });

const CATALOGUE_ID_RE = /^krisluxeco\/catalogues\/[0-9a-f-]{36}\.(pdf|pptx|zip)$/;

/**
 * Permission for the browser to send one private file straight to storage.
 * Catalogues can be 25 MB, which is more than the hosting accepts in a request to our own API.
 */
export const signCatalogueUpload = (ext) => {
  const params = {
    public_id: `krisluxeco/catalogues/${crypto.randomUUID()}.${ext}`,
    type: "authenticated",
    overwrite: "false",
    timestamp: Math.floor(Date.now() / 1000),
  };
  const { cloud_name, api_key, api_secret } = cloudinary.config();
  return {
    url: `https://api.cloudinary.com/v1_1/${cloud_name}/raw/upload`,
    fields: { ...params, api_key, signature: cloudinary.utils.api_sign_request(params, api_secret) },
  };
};

/** Looks up a finished catalogue upload. Returns null if it is not there, so the browser's claim is never trusted. */
export const findCatalogue = async (publicId) => {
  if (!CATALOGUE_ID_RE.test(String(publicId || ""))) return null;
  try {
    const r = await cloudinary.api.resource(publicId, { resource_type: "raw", type: "authenticated" });
    return { publicId, resourceType: "raw", format: publicId.split(".").pop(), size: r.bytes };
  } catch (err) {
    if ((err?.error?.http_code || err?.http_code) === 404) return null;
    throw err;
  }
};
