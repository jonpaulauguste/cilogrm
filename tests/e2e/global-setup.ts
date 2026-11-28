import fs from "node:fs";
import path from "node:path";

import { BASE_URL } from "../../playwright.config";

import { MEMBERS, resetMember, sessionCookies, type MemberName } from "./members";

export const STATE_DIR = path.join(__dirname, ".auth");
export const stateFile = (name: MemberName) => path.join(STATE_DIR, `${name}.json`);

/** Fresh members and saved sessions before every run. */
export default async function globalSetup() {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  for (const name of Object.keys(MEMBERS) as MemberName[]) {
    await resetMember(name);
    const cookies = await sessionCookies(name, BASE_URL);
    fs.writeFileSync(stateFile(name), JSON.stringify({ cookies, origins: [] }));
  }
}
