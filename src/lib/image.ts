const maxDimension = 1920
const maxBytes = 5 * 1024 * 1024
const acceptedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

export async function compressAndStripImage(file: File): Promise<File> {
  if (!acceptedImageTypes.has(file.type)) {
    throw new Error('Choose a JPEG, PNG, or WebP photo.')
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('Choose a photo smaller than 20 MB before compression.')
  }
  if (typeof createImageBitmap !== 'function') {
    throw new Error('This browser cannot safely process photos. Try a current browser.')
  }

  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('The browser could not prepare this photo.')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result)
        else reject(new Error('The browser could not compress this photo.'))
      }, 'image/jpeg', 0.82)
    })
    if (blob.size > maxBytes) {
      throw new Error('The compressed photo is over 5 MB. Choose a smaller image.')
    }
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '') || 'photo'}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    })
  } finally {
    bitmap.close()
  }
}
