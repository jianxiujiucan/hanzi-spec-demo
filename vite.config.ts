import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import dynamicImportVars from "@rollup/plugin-dynamic-import-vars";

export default defineConfig({
  base: "/hanzi-spec-demo/",
  plugins: [vue()],
  build: {
    rollupOptions: {
      plugins: [
        dynamicImportVars({
          include: ["**/node_modules/hanzi-spec/src/index.js"],
        }),
      ],
    },
  },
});
