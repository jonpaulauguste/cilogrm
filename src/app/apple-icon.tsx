import { renderAppIcon } from "@/lib/app-icon";

// iOS uses this for the home-screen icon. It applies its own rounded mask,
// so we render a full-bleed square.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return renderAppIcon({ size: size.width, maskable: true });
}
