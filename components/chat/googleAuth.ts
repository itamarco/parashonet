/**
 * Google Identity Services (GIS) token client, browser only. Asks for a short-lived
 * access token with the drive.file scope (files this app creates). The token lives
 * only in memory for the single export request; it is never stored.
 */

export const DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const GIS_SRC = "https://accounts.google.com/gsi/client";

type TokenResponse = { access_token?: string; error?: string };
type TokenClient = { requestAccessToken: (overrides?: { prompt?: string }) => void };
type GoogleOAuth2 = {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: { type?: string }) => void;
  }) => TokenClient;
};

declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

export class GoogleAuthError extends Error {
  constructor(readonly reason: "cancelled" | "failed" | "unavailable") {
    super(reason);
  }
}

export function googleClientId(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
}

let loading: Promise<void> | null = null;

/** Loads the GIS script once. Call early (when the sheet opens) so the popup opens on the click. */
export function loadGoogleIdentity(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new GoogleAuthError("unavailable"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** Opens Google's consent popup and resolves with an access token for drive.file. */
export async function requestDriveToken(clientId = googleClientId()): Promise<string> {
  if (!clientId) throw new GoogleAuthError("unavailable");
  await loadGoogleIdentity();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) throw new GoogleAuthError("unavailable");

  return new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_FILE_SCOPE,
      callback: (response) => {
        if (response.access_token) resolve(response.access_token);
        else reject(new GoogleAuthError(response.error === "access_denied" ? "cancelled" : "failed"));
      },
      error_callback: (error) =>
        reject(new GoogleAuthError(error.type === "popup_closed" || error.type === "popup_failed_to_open" ? "cancelled" : "failed")),
    });
    client.requestAccessToken();
  });
}
