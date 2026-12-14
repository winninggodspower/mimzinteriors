"use client"

import { useActionState, useEffect, useMemo, useRef, useState } from "react"
import { useFormStatus } from "react-dom"
import { ImagePlus, Loader2 } from "lucide-react"
import {
  getImageUploadError,
  MAX_BULK_IMAGE_UPLOAD_BYTES,
  MAX_BULK_IMAGE_UPLOAD_LABEL,
} from "@/lib/upload-limits"
import { uploadImagesDirectly } from "../lib/direct-upload"

const bulkUploadLimits = {
  maxBytes: MAX_BULK_IMAGE_UPLOAD_BYTES,
  maxLabel: MAX_BULK_IMAGE_UPLOAD_LABEL,
}

const initialState = {
  status: "idle",
  message: "",
  resetToken: 0,
}

function getImageLayout(file) {
  return new Promise((resolve, reject) => {
    const image = document.createElement("img")
    const url = URL.createObjectURL(file)

    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image.naturalWidth >= image.naturalHeight ? "row" : "column")
    }

    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(`Unable to read ${file.name}`))
    }

    image.src = url
  })
}

function SubmitButton({ idleLabel, pendingLabel, disabled = false }) {
  const { pending } = useFormStatus()
  const isDisabled = pending || disabled

  return (
    <button
      type="submit"
      disabled={isDisabled}
      className="inline-flex items-center gap-2 rounded-lg bg-[#1A1205] px-4 py-2 text-sm font-medium text-[#F4D891] transition hover:bg-[#2A1B08] disabled:cursor-not-allowed disabled:opacity-70"
    >
      {isDisabled ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {isDisabled ? pendingLabel : idleLabel}
    </button>
  )
}

export default function CatalogMediaUploadForm({
  action,
  entityId,
  entityIdField = "projectId",
  entityLabel = "Project",
  showLayoutFields = true,
  allowedSlots = ["row", "column"],
  cloudinaryFolder,
}) {
  const [state, formAction] = useActionState(action, initialState)
  const [selectedFiles, setSelectedFiles] = useState([])
  const [previewUrls, setPreviewUrls] = useState([])
  const [fileError, setFileError] = useState("")
  const [aspectRatioError, setAspectRatioError] = useState("")
  const [selectedSlot, setSelectedSlot] = useState(allowedSlots.includes("column") ? "column" : allowedSlots[0])
  const [detectedSlot, setDetectedSlot] = useState(null)
  const [isUploading, setIsUploading] = useState(false)
  const formRef = useRef(null)
  const fileInputRef = useRef(null)
  const previewUrlsRef = useRef([])

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  useEffect(() => {
    if (state?.status !== "success") {
      return
    }

    formRef.current?.reset()
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    previewUrlsRef.current = []
    setPreviewUrls([])
    setSelectedFiles([])
  }, [state?.resetToken, state?.status])

  const selectedCountText = useMemo(() => {
    if (selectedFiles.length === 0) {
      return "No images selected"
    }

    if (selectedFiles.length === 1) {
      return selectedFiles[0].name
    }

    return `${selectedFiles.length} images selected`
  }, [selectedFiles])

  function handleFileChange(event) {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))

    const files = Array.from(event.target.files || [])
    setSelectedFiles(files)
    setFileError(getImageUploadError(files, bulkUploadLimits) || "")
    setAspectRatioError("")
    setDetectedSlot(null)

    const nextPreviewUrls = files.slice(0, 4).map((file) => URL.createObjectURL(file))
    previewUrlsRef.current = nextPreviewUrls
    setPreviewUrls(nextPreviewUrls)

    if (files.length === 0) {
      return
    }

    Promise.all(files.map(getImageLayout))
      .then((layouts) => {
        const detectedLayout = layouts.every((layout) => layout === layouts[0]) ? layouts[0] : null

        if (!detectedLayout) {
          setAspectRatioError("Upload portrait images together for Column or landscape images together for Row.")
          return
        }

        setDetectedSlot(detectedLayout)

        if (!allowedSlots.includes(detectedLayout)) {
          setAspectRatioError(`These images must use the ${detectedLayout === "row" ? "Row" : "Column"} layout.`)
          return
        }

        setSelectedSlot(detectedLayout)
      })
      .catch((error) => {
        setAspectRatioError(error.message)
      })
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={async (event) => {
        event.preventDefault()
        const form = event.currentTarget
        const errorMessage = getImageUploadError(selectedFiles, bulkUploadLimits)

        if (errorMessage) {
          setFileError(errorMessage)
          return
        }

        if (aspectRatioError) {
          setFileError(aspectRatioError)
          return
        }

        if (!cloudinaryFolder || selectedFiles.length === 0) {
          setFileError("Select at least one image.")
          return
        }

        setFileError("")
        setIsUploading(true)

        try {
          const uploadedImages = await uploadImagesDirectly(selectedFiles, cloudinaryFolder, bulkUploadLimits)
          const formData = new FormData(form)
          formData.delete("images")
          formData.append("uploadedImages", JSON.stringify(uploadedImages))
          formAction(formData)
        } catch (error) {
          setFileError(error?.message || "Failed to upload images.")
        } finally {
          setIsUploading(false)
        }
      }}
      className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
    >
      <input type="hidden" name={entityIdField} value={entityId} />

      {showLayoutFields ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="grid gap-1">
            <label htmlFor={`slot-${entityId}`} className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Slot
            </label>
            <select
              id={`slot-${entityId}`}
              name="slot"
              value={selectedSlot}
              onChange={(event) => {
                const nextSlot = event.target.value
                setSelectedSlot(nextSlot)
                setAspectRatioError(
                  detectedSlot && nextSlot !== detectedSlot
                    ? `These images must use the ${detectedSlot === "row" ? "Row" : "Column"} layout.`
                    : "",
                )
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {allowedSlots.includes("row") ? <option value="row">Row (Landscape)</option> : null}
              {allowedSlots.includes("column") ? <option value="column">Column (Portrait)</option> : null}
            </select>
          </div>

          <div className="grid gap-1">
            <label htmlFor={`orderStart-${entityId}`} className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Start Order
            </label>
            <input
              id={`orderStart-${entityId}`}
              name="orderStart"
              type="number"
              min={1}
              defaultValue={1}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>
      ) : null}

      <div className="grid gap-2">
        <label htmlFor={`images-${entityId}`} className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          Images
        </label>

        <input
          id={`images-${entityId}`}
          ref={fileInputRef}
          name="images"
          type="file"
          accept="image/*"
          multiple
          required
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="rounded-lg border border-dashed border-[#B58A2A]/70 bg-white p-3 text-left hover:bg-[#FDF9EF]"
        >
          <div className="flex items-center gap-2 text-sm text-slate-700">
            <ImagePlus className="h-4 w-4 text-[#B58A2A]" />
            <span>{selectedCountText}</span>
          </div>

          {previewUrls.length > 0 ? (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {previewUrls.map((url, index) => (
                <img key={`${url}-${index}`} src={url} alt="Selected upload preview" className="block max-h-20 w-full rounded-md bg-slate-50 object-contain" />
              ))}
            </div>
          ) : null}
        </button>
      </div>

      {fileError ? <p className="text-sm text-red-600">{fileError}</p> : null}
      {aspectRatioError && !fileError ? <p className="text-sm text-amber-700">{aspectRatioError}</p> : null}

      {state?.message && !fileError ? (
        <p className={`text-sm ${state.status === "error" ? "text-red-600" : "text-emerald-600"}`}>{state.message}</p>
      ) : null}

      <div>
        <SubmitButton
          idleLabel={`Upload ${entityLabel} Images`}
          pendingLabel="Uploading..."
          disabled={isUploading}
        />
      </div>
    </form>
  )
}
