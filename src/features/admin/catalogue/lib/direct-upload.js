import { getImageUploadError } from "@/lib/upload-limits"

export async function uploadImagesDirectly(files, folder, limits) {
  const errorMessage = getImageUploadError(files, limits)

  if (errorMessage) {
    throw new Error(errorMessage)
  }

  const signatureResponse = await fetch("/api/admin/r2-upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      folder,
      files: files.map((file) => ({ type: file.type, size: file.size })),
    }),
  })

  const signatureData = await signatureResponse.json()

  if (!signatureResponse.ok) {
    throw new Error(signatureData.message || "Could not prepare image upload.")
  }

  return Promise.all(
    signatureData.uploads.map(async (upload, index) => {
      const file = files[index]
      const uploadResponse = await fetch(upload.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": upload.contentType },
        body: file,
      })

      if (!uploadResponse.ok) {
        throw new Error(`Failed to upload "${file.name}".`)
      }

      return {
        secure_url: upload.secure_url,
        public_id: upload.public_id,
      }
    }),
  )
}
