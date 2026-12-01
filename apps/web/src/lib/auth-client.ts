/// <reference types="vite/client" />
import { createAuthClient } from "better-auth/react"
import { adminClient } from "better-auth/client/plugins"
import { API_BASE_URL } from "./api"

const authBase = API_BASE_URL.replace(/\/+$/, "").replace(/\/api$/, "");

export const authClient = createAuthClient({
    baseURL: authBase,
    fetchOptions: {
        credentials: "include", // Required for cross-origin cookies (e.g. localhost:5173 -> localhost:3001)
    },
    plugins: [
        adminClient(),
    ],
})

export const { signIn, signUp, signOut, useSession } = authClient;
