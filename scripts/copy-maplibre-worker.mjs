import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const maplibreDist = dirname(fileURLToPath(import.meta.resolve("maplibre-gl")));
const publicDirectory = join(process.cwd(), "public");

await mkdir(publicDirectory, { recursive: true });
await Promise.all(
  [
    "maplibre-gl-worker.mjs",
    "maplibre-gl-worker.mjs.map",
    "maplibre-gl-shared.mjs",
    "maplibre-gl-shared.mjs.map",
  ].map((fileName) => copyFile(join(maplibreDist, fileName), join(publicDirectory, fileName))),
);
