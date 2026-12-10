import fs from "fs";
import path from "path";
import { APP_BUILD, APP_VERSION } from "./appVersion";

test("APP_VERSION and APP_BUILD match android/app/build.gradle", () => {
  const gradle = fs.readFileSync(path.join(__dirname, "../../android/app/build.gradle"), "utf8");

  expect(gradle).toMatch(new RegExp(`versionCode ${APP_BUILD}\\b`));
  expect(gradle).toMatch(new RegExp(`versionName "${APP_VERSION.replace(/\./g, "\\.")}"`));
});
