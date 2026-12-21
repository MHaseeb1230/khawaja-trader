import fs from "fs";
import path from "path";
import { supabaseAdmin } from "@/lib/db";

export const PRODUCT_IMAGE_BUCKET = "product-images";
const MAX_BYTES = 4 * 1024 * 1024;
const localDir = path.join(process.cwd(), "data", "uploads");

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
};

export function sniffImageType(bytes: Uint8Array, fallback = "") {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (bytes.length >= 12) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (brand === "heic" || brand === "heif" || brand === "mif1" || brand === "msf1") return "image/heic";
  }
  return TYPES[fallback] ? fallback : "";
}

async function ensureBucket() {
  const client = supabaseAdmin();
  if (!client) return null;
  const { data } = await client.storage.getBucket(PRODUCT_IMAGE_BUCKET);
  if (data) return client;
  const { error } = await client.storage.createBucket(PRODUCT_IMAGE_BUCKET, {
    public: true,
    fileSizeLimit: MAX_BYTES,
    allowedMimeTypes: Object.keys(TYPES),
  });
  if (error && !/already exists/i.test(error.message)) throw new Error(error.message);
  return client;
}

export async function saveProductImage(file: File) {
  if (file.size <= 0) throw new Error("Choose a photo first");
  if (file.size > MAX_BYTES) throw new Error("Photo is too large. Choose a smaller picture.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const contentType = sniffImageType(bytes, file.type);
  const extension = TYPES[contentType];
  if (!extension) throw new Error("Please choose a photo from the gallery or camera");

  const filename = `${crypto.randomUUID()}.${extension}`;
  const client = await ensureBucket();
  if (client) {
    const { error } = await client.storage.from(PRODUCT_IMAGE_BUCKET).upload(filename, bytes, {
      contentType,
      upsert: false,
    });
    if (error) throw new Error(error.message);
    const { data } = client.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(filename);
    return data.publicUrl;
  }

  fs.mkdirSync(localDir, { recursive: true });
  fs.writeFileSync(path.join(localDir, filename), bytes);
  return `/api/uploads/${filename}`;
}

export function readLocalProductImage(name: string) {
  if (!/^[a-zA-Z0-9._-]+$/.test(name)) return null;
  const filePath = path.join(localDir, name);
  if (!filePath.startsWith(localDir) || !fs.existsSync(filePath)) return null;
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  const contentType =
    extension === "png"
      ? "image/png"
      : extension === "webp"
        ? "image/webp"
        : extension === "gif"
          ? "image/gif"
          : extension === "heic" || extension === "heif"
            ? "image/heic"
            : "image/jpeg";
  return { bytes: fs.readFileSync(filePath), contentType };
}
