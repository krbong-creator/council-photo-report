import type { FitMode, RotationDeg } from '../types/report'
import { PHOTO_SLOT_ASPECT } from '../constants/layout'

interface PhotoPreviewImgProps {
  src: string
  alt: string
  fit: FitMode
  rotation: RotationDeg
  aspectRatio?: number
}

/**
 * Renders a photo with exact 0/90/180/270 degree rotation and contain/cover fit
 * matching the exported PDF & Excel geometry without clipping or overflow.
 */
export function PhotoPreviewImg({
  src,
  alt,
  fit,
  rotation,
  aspectRatio = PHOTO_SLOT_ASPECT,
}: PhotoPreviewImgProps) {
  const isQuarterTurn = rotation === 90 || rotation === 270
  const fitClass = fit === 'cover' ? 'object-cover' : 'object-contain'

  if (!isQuarterTurn) {
    return (
      <img
        src={src}
        alt={alt}
        draggable={false}
        className={`h-full w-full select-none ${fitClass}`}
        style={rotation === 180 ? { transform: 'rotate(180deg)' } : undefined}
      />
    )
  }

  // For 90°/270° turns inside a box of aspect ratio A = W/H, sizing the rotated wrapper
  // to width=(100/A)% and height=(100*A)% maps its rotated dimensions 1:1 onto W x H.
  return (
    <div
      className="pointer-events-none absolute top-1/2 left-1/2 flex items-center justify-center"
      style={{
        width: `${(1 / aspectRatio) * 100}%`,
        height: `${aspectRatio * 100}%`,
        transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
      }}
    >
      <img src={src} alt={alt} draggable={false} className={`h-full w-full select-none ${fitClass}`} />
    </div>
  )
}
