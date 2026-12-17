import { NativeModules } from "react-native";

/**
 * Small app settings that must survive a restart (the language, spoken
 * confirmations, whether first-time setup was finished). Kept in the native
 * module's durable flag store (SharedPreferences), which the app already
 * ships, so no new storage library is needed. Without the native module
 * (Jest, a broken build) the values live in memory for the session.
 */
const memory = new Map();

function native() {
  return NativeModules.SmartraysTracking;
}

export async function readSetting(key) {
  const module = native();

  if (module?.getFlag) {
    return module.getFlag(key);
  }

  return memory.has(key) ? memory.get(key) : null;
}

export async function writeSetting(key, value) {
  const module = native();
  const stored = value === undefined || value === null ? null : String(value);

  if (module?.setFlag) {
    await module.setFlag(key, stored);
    return;
  }

  memory.set(key, stored);
}
