// Lets partners, drivers and customers add KrisluxECO to the phone's home screen.
export default function manifest() {
  return {
    id: "/",
    name: "KrisluxECO",
    short_name: "KrisluxECO",
    description: "Orders, live quality checks and deliveries",
    // Opens the right work area for the signed-in person.
    start_url: "/post-login",
    scope: "/",
    display: "standalone",
    background_color: "#FAF7F2",
    theme_color: "#0D140F",
    icons: [
      { src: "/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/app-icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Track an order", url: "/track" },
      { name: "My orders", url: "/user/profile?tab=orders" },
    ],
  };
}
