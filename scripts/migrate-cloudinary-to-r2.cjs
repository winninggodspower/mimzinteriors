const mongoose = require("mongoose")
const { PutObjectCommand, S3Client } = require("@aws-sdk/client-s3")
const { extname } = require("node:path")

const requiredVariables = [
  "MONGODB_URI",
  "CLOUDFLARE_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_NAME",
  "R2_PUBLIC_BASE_URL",
]

const mimeExtensions = new Map([
  ["image/avif", "avif"],
  ["image/bmp", "bmp"],
  ["image/gif", "gif"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/tiff", "tiff"],
  ["image/webp", "webp"],
])

const records = [
  { model: "Project", urlField: "profileImage", keyField: "imagePublicId" },
  { model: "Apartment", urlField: "profileImage", keyField: "imagePublicId" },
  { model: "ProjectMedia", urlField: "imageUrl", keyField: "imagePublicId" },
  { model: "ApartmentMedia", urlField: "imageUrl", keyField: "imagePublicId" },
  { model: "AccessoryMedia", urlField: "imageUrl", keyField: "imagePublicId" },
]

function assertEnvironment() {
  const missing = requiredVariables.filter((name) => !process.env[name])
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`)
  }

  const publicUrl = new URL(process.env.R2_PUBLIC_BASE_URL)
  if (publicUrl.protocol !== "https:" || publicUrl.search || publicUrl.hash) {
    throw new Error("R2_PUBLIC_BASE_URL must be an HTTPS URL without a query or fragment")
  }
}

function publicUrlFor(key) {
  const baseUrl = process.env.R2_PUBLIC_BASE_URL.replace(/\/+$/, "")
  return `${baseUrl}/${key.split("/").map(encodeURIComponent).join("/")}`
}

function getObjectKey(publicId, imageUrl, contentType) {
  if (
    typeof publicId !== "string" ||
    !/^[A-Za-z0-9._/-]+$/.test(publicId) ||
    publicId.split("/").some((part) => !part || part === "." || part === "..")
  ) {
    throw new Error(`Unsupported Cloudinary public ID: ${publicId}`)
  }

  const urlExtension = extname(new URL(imageUrl).pathname).slice(1).toLowerCase()
  const extension = mimeExtensions.get(contentType) || urlExtension
  if (!/^(avif|bmp|gif|jpe?g|png|tiff?|webp)$/.test(extension)) {
    throw new Error(`Cannot determine a supported image format for ${publicId}`)
  }

  return publicId.toLowerCase().endsWith(`.${extension}`) ? publicId : `${publicId}.${extension}`
}

async function main() {
  assertEnvironment()
  const dryRun = process.argv.includes("--dry-run")
  const client = new S3Client({
    endpoint: `https://${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    region: "auto",
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    },
  })

  await mongoose.connect(process.env.MONGODB_URI)
  let migrated = 0

  try {
    for (const record of records) {
      const schema = new mongoose.Schema({}, { strict: false })
      const model = mongoose.models[record.model] || mongoose.model(record.model, schema)
      const collection = mongoose.connection.collection(model.collection.name)
      const cursor = collection.find({
        [record.urlField]: { $regex: "res\\.cloudinary\\.com/" },
      })

      for await (const document of cursor) {
        const imageUrl = document[record.urlField]
        const publicId = document[record.keyField]
        const parsedImageUrl = new URL(imageUrl)
        if (parsedImageUrl.protocol !== "https:" || parsedImageUrl.hostname !== "res.cloudinary.com") {
          throw new Error(`Refusing unexpected image host in ${record.model} ${document._id}`)
        }

        if (dryRun) {
          console.log(`Would migrate ${record.model} ${document._id}`)
          migrated += 1
          continue
        }

        const response = await fetch(imageUrl, { signal: AbortSignal.timeout(60000) })
        if (!response.ok) {
          throw new Error(`Could not download ${record.model} ${document._id}: HTTP ${response.status}`)
        }

        const contentType = (response.headers.get("content-type") || "").split(";")[0].toLowerCase()
        if (!contentType.startsWith("image/") || contentType === "image/svg+xml") {
          throw new Error(`Unsupported content type for ${record.model} ${document._id}: ${contentType}`)
        }

        const key = getObjectKey(publicId, imageUrl, contentType)
        const body = Buffer.from(await response.arrayBuffer())
        await client.send(
          new PutObjectCommand({
            Bucket: process.env.R2_BUCKET_NAME,
            Key: key,
            Body: body,
            ContentType: contentType,
          }),
        )

        const result = await collection.updateOne(
          { _id: document._id, [record.urlField]: imageUrl },
          {
            $set: {
              [record.keyField]: key,
              [record.urlField]: publicUrlFor(key),
            },
          },
        )

        if (result.modifiedCount !== 1) {
          throw new Error(`R2 copy uploaded, but MongoDB record changed during migration: ${record.model} ${document._id}`)
        }

        console.log(`Migrated ${record.model} ${document._id}`)
        migrated += 1
      }
    }

    console.log(`${dryRun ? "Would migrate" : "Migrated"} ${migrated} Cloudinary image records.`)
  } finally {
    await client.destroy()
    await mongoose.disconnect()
  }
}

main().catch((error) => {
  console.error("Cloudinary to R2 migration failed:", error)
  process.exitCode = 1
})
