import { renderAppIcon } from "@/lib/app-icon";

/** PNG icons referenced by the web app manifest, generated once at build time. */
const ICONS = {
  "icon-192.png": { size: 192 },
  "icon-512.png": { size: 512 },
  "maskable-512.png": { size: 512, maskable: true },
} as const;

type IconFile = keyof typeof ICONS;

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(ICONS).map((file) => ({ file }));
}

export async function GET(_request: Request, { params }: RouteContext<"/icons/[file]">) {
  const { file } = await params;
  return renderAppIcon(ICONS[file as IconFile]);
}
