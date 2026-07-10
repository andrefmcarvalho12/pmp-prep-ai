import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base: "./" makes the build work from any sub-path —
// GitHub Pages (user.github.io/repo/), GitLab Pages, or a plain folder.
export default defineConfig({
  plugins: [react()],
  base: "./"
});
