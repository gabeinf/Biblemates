import { definePaywall } from "superwall/config";

export default definePaywall({
  name: "Biblemates Pro",
  background: { light: "#fffaf0", dark: "#fffaf0" },
  // The page draws edge to edge and positions its controls with the SDK's safe-area variables.
  insets: "none",
  products: {
    annual: "com.gabeinf.biblemates.pro.annual",
    family: "com.gabeinf.biblemates.pro.family.annual",
    monthly: "com.gabeinf.biblemates.pro.monthly",
  },
});
