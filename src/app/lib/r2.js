import { randomUUID } from "node:crypto"
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { v2 as cloudinary } from "cloudinary"
import {
  MAX_BULK_IMAGE_UPLOAD_BYTES,
  MAX_BULK_IMAGE_UPLOAD_LABEL,
} from "./upload-limits"

const IMAGE_EXTENSIONS = new Map([
  ["image/avif", "avif"],
  ["image/gif", "gif"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
])

let r2Client

export const VALID_MEDIA_SLOTS = new Set(["row", "column"])

export function getSafeOrderStart(value) {
  const parsedValue = Number(value || 1)

  return Number.isFinite(parsedValue) ? Math.max(1, Math.trunc(parsedValue)) : 1
}

function ensureR2Env() {
  const required = [
    "CLOUDFLARE_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET_NAME",
  ]
  const missing = required.filter((name) => !process.env[name])

  if (missing.length > 0) {
    throw new Error(`Missing R2 environment variables: ${missing.join(", ")}`)
  }
}

function getR2Client() {
  ensureR2Env()

  if (!r2Client) {
    r2Client = new S3Client({
      endpoint: `https://${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      region: "auto",
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      },
    })
  }

  return r2Client
}

export function getR2PublicUrl(key) {
  const baseUrl = process.env.R2_PUBLIC_BASE_URL

  if (!baseUrl) {
    throw new Error("Missing R2_PUBLIC_BASE_URL environment variable")
  }

  const parsedUrl = new URL(baseUrl)
  if (
    parsedUrl.protocol !== "https:" ||
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error("R2_PUBLIC_BASE_URL must be an HTTPS URL without a query or fragment")
  }

  const encodedKey = key.split("/").map(encodeURIComponent).join("/")
  return `${baseUrl.replace(/\/+$/, "")}/${encodedKey}`
}

export async function createR2Upload(folder, file) {
  const extension = IMAGE_EXTENSIONS.get(file?.type)
  if (!file || !extension || !Number.isInteger(file.size) || file.size < 1 || file.size > MAX_BULK_IMAGE_UPLOAD_BYTES) {
    throw new Error(`Only supported images up to ${MAX_BULK_IMAGE_UPLOAD_LABEL} can be uploaded`)
  }

  const key = `${folder}/${randomUUID()}.${extension}`
  const command = new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: key,
    ContentType: file.type,
  })

  return {
    uploadUrl: await getSignedUrl(getR2Client(), command, { expiresIn: 300 }),
    secure_url: getR2PublicUrl(key),
    public_id: key,
    contentType: file.type,
  }
}

export function getUploadedImages(formData, expectedFolder) {
  let uploadedImages

  try {
    uploadedImages = JSON.parse(String(formData.get("uploadedImages") || "[]"))
  } catch {
    throw new Error("Invalid uploaded image data")
  }

  if (
    !Array.isArray(uploadedImages) ||
    uploadedImages.length === 0 ||
    uploadedImages.some((image) => {
      const key = image?.public_id
      return (
        typeof key !== "string" ||
        !key.startsWith(`${expectedFolder}/`) ||
        !/^mimzinteriors\/(projects|apartments|accessories)\/[0-9a-f-]+\.(avif|gif|jpg|png|webp)$/i.test(key) ||
        image.secure_url !== getR2PublicUrl(key)
      )
    })
  ) {
    throw new Error("Upload at least one valid image")
  }

  return uploadedImages.map((image) => ({
    ...image,
    secure_url: getR2PublicUrl(image.public_id),
  }))
}

export async function destroyStoredImage(publicId, imageUrl, logLabel) {
  if (!publicId) {
    return
  }

  if (typeof imageUrl === "string" && imageUrl.includes("res.cloudinary.com/")) {
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      throw new Error(`Cloudinary credentials are required to delete the legacy ${logLabel}`)
    }

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    })
    const result = await cloudinary.uploader.destroy(publicId, { resource_type: "image" })

    if (result.result !== "ok" && result.result !== "not found") {
      throw new Error(`Failed to delete legacy ${logLabel} from Cloudinary`)
    }
    return
  }

  ensureR2Env()
  await getR2Client().send(
    new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: publicId,
    }),
  )
}

