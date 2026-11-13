/**
 * iOS shows a launch image for home-screen web apps only if one matches the
 * device's exact screen size; otherwise it flashes white. These are the
 * current iPhone screen classes (CSS points × pixel ratio, portrait).
 */
export interface SplashScreen {
  id: string;
  width: number;
  height: number;
  ratio: number;
}

export const SPLASH_SCREENS: readonly SplashScreen[] = [
  { id: "440x956", width: 440, height: 956, ratio: 3 }, // 16 Pro Max, 17 Pro Max
  { id: "402x874", width: 402, height: 874, ratio: 3 }, // 16 Pro, 17 Pro, 17
  { id: "420x912", width: 420, height: 912, ratio: 3 }, // Air
  { id: "430x932", width: 430, height: 932, ratio: 3 }, // 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  { id: "393x852", width: 393, height: 852, ratio: 3 }, // 14 Pro, 15, 15 Pro, 16, 16e
  { id: "428x926", width: 428, height: 926, ratio: 3 }, // 12/13 Pro Max, 14 Plus
  { id: "390x844", width: 390, height: 844, ratio: 3 }, // 12, 13, 14
  { id: "375x812", width: 375, height: 812, ratio: 3 }, // X, XS, 11 Pro, 12/13 mini
  { id: "414x896-3", width: 414, height: 896, ratio: 3 }, // XS Max, 11 Pro Max
  { id: "414x896-2", width: 414, height: 896, ratio: 2 }, // XR, 11
  { id: "375x667", width: 375, height: 667, ratio: 2 }, // SE (2nd/3rd gen), 8
];

/** <link rel="apple-touch-startup-image"> entries for the root metadata. */
export function startupImages() {
  return SPLASH_SCREENS.map(({ id, width, height, ratio }) => ({
    url: `/splash/${id}.png`,
    media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
  }));
}
