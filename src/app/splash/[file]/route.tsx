import { notFound } from "next/navigation";

import { renderSplash } from "@/lib/app-icon";
import { SPLASH_SCREENS } from "@/lib/splash-screens";

/** iOS launch images, one per iPhone screen class, rendered once at build time. */
export const dynamicParams = false;

export function generateStaticParams() {
  return SPLASH_SCREENS.map(({ id }) => ({ file: `${id}.png` }));
}

export async function GET(_request: Request, { params }: RouteContext<"/splash/[file]">) {
  const { file } = await params;
  const screen = SPLASH_SCREENS.find(({ id }) => `${id}.png` === file);
  if (!screen) notFound();
  return renderSplash({ width: screen.width * screen.ratio, height: screen.height * screen.ratio });
}
