import { type TurboModule, TurboModuleRegistry } from "react-native";

import Constants from "expo-constants";

const LOCALHOST = /\/\/(localhost|127\.0\.0\.1)(?=[:/]|$)/;

interface SourceCodeModule extends TurboModule {
  getConstants(): { scriptURL?: string | null };
}

// The machine the JS bundle was loaded from, i.e. the Mac running Metro.
function devServerHost(): string | undefined {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) return hostUri.split(":")[0];

  // Builds without expo-dev-client don't get a hostUri, but React Native always
  // knows the URL it fetched the bundle from.
  const scriptURL =
    TurboModuleRegistry.get<SourceCodeModule>("SourceCode")?.getConstants()
      .scriptURL;
  const match = scriptURL ? /^https?:\/\/([^/:]+)/.exec(scriptURL) : null;
  return match?.[1];
}

// A phone's "localhost" is the phone itself. In development, point a localhost API URL
// at the machine Metro served the app from, so a real device on the same Wi-Fi reaches
// the local server without editing .env. Any other URL (a tunnel, staging) is left as is.
function resolveApiUrl(): string | undefined {
  const url = process.env.EXPO_PUBLIC_API_URL;
  if (!__DEV__ || !url || !LOCALHOST.test(url)) return url;

  const host = devServerHost();
  if (!host || host === "localhost" || host === "127.0.0.1") return url;

  return url.replace(LOCALHOST, `//${host}`);
}

export const API_URL = resolveApiUrl();
