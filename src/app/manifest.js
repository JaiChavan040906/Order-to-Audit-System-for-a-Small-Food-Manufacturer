// Web app manifest: lets a salesman "Add to home screen" and open the order
// screen like an app.
export default function manifest() {
  return {
    name: "Snack Factory Orders",
    short_name: "Orders",
    description: "Take orders for the snack factory, even with a weak network.",
    start_url: "/sales/new",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#065f46",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
