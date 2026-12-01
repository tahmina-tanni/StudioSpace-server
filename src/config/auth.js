import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { getDB } from "./db.js";

let authInstance = null;
let authInitPromise = null; // Mutex: prevents concurrent auth initialization races

export async function getAuth() {
  if (authInstance) return authInstance;

  if (!authInitPromise) {
    authInitPromise = (async () => {
      const db = await getDB();
      const secret = process.env.BETTER_AUTH_SECRET || "studiospace_default_dev_secret_at_least_32_characters_long_123456";
      const baseURL = process.env.BETTER_AUTH_URL || "http://localhost:5000";
      const clientURL = process.env.CLIENT_URL || "http://localhost:3000";
      const normalizedClientURL = clientURL.replace(/\/+$/, "");

      authInstance = betterAuth({
        database: mongodbAdapter(db),
        secret: secret,
        baseURL: baseURL,
        trustedOrigins: [clientURL],
        onAPIError: {
          errorURL: `${normalizedClientURL}/login`
        },
        account: {
          accountLinking: {
            requireLocalEmailVerified: true
          }
        },
        emailAndPassword: {
          enabled: true,
          autoSignIn: true
        },
        socialProviders: {
          ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET
            }
          })
        },
        user: {
          additionalFields: {
            role: {
              type: "string",
              defaultValue: "user",
              input: false // Strict server enforcement: clients cannot register themselves as admin or host
            }
          }
        },
        session: {
          cookieCache: {
            enabled: true,
            maxAge: 60, // 60 seconds short-lived cache window
            strategy: "jwt"
          }
        },
        advanced: {
          cookiePrefix: "studiospace",
          useSecureCookies: process.env.NODE_ENV === "production",
          crossSubDomainCookies: {
            enabled: false
          },
          defaultCookieAttributes: {
            httpOnly: true,
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            secure: process.env.NODE_ENV === "production"
          }
        },
        plugins: [
          jwt({
            sessionCookieCache: true,
            jwks: {
              keyPairConfig: {
                alg: "EdDSA",
                crv: "Ed25519"
              }
            }
          })
        ]
      });

      return authInstance;
    })();
  }

  return authInitPromise;
}
