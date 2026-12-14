export const MAX_IMAGE_UPLOAD_BYTES = 20 * 1024 * 1024
export const MAX_IMAGE_UPLOAD_LABEL = "20 MB"
export const MAX_BULK_IMAGE_UPLOAD_BYTES = MAX_IMAGE_UPLOAD_BYTES * 3
export const MAX_BULK_IMAGE_UPLOAD_LABEL = "60 MB"

export function getImageUploadError(
  files,
  { maxBytes = MAX_IMAGE_UPLOAD_BYTES, maxLabel = MAX_IMAGE_UPLOAD_LABEL } = {},
) {
  const oversizedFile = files.find((file) => file.size > maxBytes)

  if (oversizedFile) {
    return `"${oversizedFile.name}" is too large. Each image must be ${maxLabel} or smaller.`
  }

  return null
}
