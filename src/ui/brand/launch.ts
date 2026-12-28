// Launch images: what an iPhone shows from a tap on the home screen icon until the first page is
// drawn, instead of an empty screen. iOS takes only an image of exactly the screen's size, so there
// is one per screen and theme. scripts/render-icons.ts draws them into public/icons/launch/; after a
// change here run `pnpm icons:render`.

type Screen = { width: number; height: number; scale: number }

/** Portrait screens, in points, of the iPhones that run iOS 17 or later (from Xcode 27's devices). */
export const LAUNCH_SCREENS: Screen[] = [
  { width: 375, height: 667, scale: 2 }, // SE (2nd, 3rd)
  { width: 414, height: 896, scale: 2 }, // XR, 11
  { width: 375, height: 812, scale: 3 }, // XS, 11 Pro, 12 mini, 13 mini
  { width: 390, height: 844, scale: 3 }, // 12, 12 Pro, 13, 13 Pro, 14, 16e, 17e
  { width: 393, height: 852, scale: 3 }, // 14 Pro, 15, 15 Pro, 16
  { width: 402, height: 874, scale: 3 }, // 16 Pro, 17, 17 Pro, 18 Pro
  { width: 414, height: 896, scale: 3 }, // XS Max, 11 Pro Max
  { width: 420, height: 912, scale: 3 }, // Air
  { width: 428, height: 926, scale: 3 }, // 12 Pro Max, 13 Pro Max, 14 Plus
  { width: 430, height: 932, scale: 3 }, // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  { width: 440, height: 956, scale: 3 }, // 16 Pro Max, 17 Pro Max, 18 Pro Max
  { width: 466, height: 678, scale: 3 }, // Duo, closed
  { width: 669, height: 951, scale: 3 }, // Duo, open
]

export const LAUNCH_THEMES = ['light', 'dark'] as const

/** The image's size in pixels; its name has it too. */
export function launchImage(
  { width, height, scale }: Screen,
  theme: (typeof LAUNCH_THEMES)[number],
) {
  const size = { width: width * scale, height: height * scale }
  return { ...size, file: `launch/${size.width}x${size.height}-${theme}.png` }
}

/**
 * For `appleWebApp.startupImage`. iOS keeps one image, the one that fits when the app is added to the
 * home screen: a later change of the phone's theme, or of the image, shows only after adding it again.
 */
export const LAUNCH_IMAGES = LAUNCH_SCREENS.flatMap((screen) =>
  LAUNCH_THEMES.map((theme) => ({
    url: `/icons/${launchImage(screen, theme).file}`,
    media: `(device-width: ${screen.width}px) and (device-height: ${screen.height}px) and (-webkit-device-pixel-ratio: ${screen.scale}) and (orientation: portrait) and (prefers-color-scheme: ${theme})`,
  })),
)
