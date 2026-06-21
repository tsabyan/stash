import type { MetadataRoute } from "next";

// Served at /manifest.webmanifest. Includes a share_target so an installed PWA
// can receive links/text shared from other apps (routed to /share).
export default function manifest(): MetadataRoute.Manifest & {
  share_target?: unknown;
} {
  return {
    name: "mymind",
    short_name: "mymind",
    description: "Save anything. Find it again. Without organizing a thing.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8f8",
    theme_color: "#2d2d2d",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    share_target: {
      action: "/share",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}
