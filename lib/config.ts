// Feature flags. `NEXT_PUBLIC_*` so the same value is readable on the server
// (to gate AI enrichment) and the client (to show the manual-tag editor).

// AI enrichment (auto-tagging) is on unless explicitly disabled. When off,
// items are saved without AI tags and the user tags them manually.
export const aiEnabled = process.env.NEXT_PUBLIC_AI_ENABLED !== "false";
