import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

/**
 * Better Auth client for the TransitFlow Next.js frontend.
 *
 * Authentication is hosted in the separate Express backend, so the additional
 * user fields are declared manually here (we must not import backend-only
 * modules). `credentials: "include"` is required so the session cookie set by
 * the backend is sent with cross-origin requests.
 */
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  fetchOptions: {
    credentials: "include",
  },
  plugins: [
    inferAdditionalFields({
      user: {
        role: {
          type: "string",
          input: false,
        },
      },
    }),
  ],
});
