// Build only the public client. No environment variables or server dependencies.
import { createHash } from "node:crypto";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  rmSync,
  readdirSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const text = (path) => readFileSync(path, "utf8");
const dest = "dist/assets/orbita";
rmSync("dist", { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
for (const f of readdirSync("media")) {
  if (!/^[a-z0-9-]+\.(webp|svg|woff2|jpg)$/.test(f) && f !== "NOTICE.txt")
    throw new Error("Unexpected public asset: " + f);
  copyFileSync("media/" + f, dest + "/" + f);
}
let html = text("index.html");
for (const [file, names] of [
  ["style.css", "font day six seven staff nine ten"],
  ["app.js", "illustrations day staff access classroom reports live"],
]) {
  const ext = file.split(".")[1];
  const source =
    "/*! See NOTICE.txt for Manrope and Lucide licenses. */\n" +
    names
      .split(" ")
      .map((n) => text(`src/${n}.${ext}`))
      .join("\n");
  if (ext === "js") new Script(source);
  const hash = createHash("sha256").update(source).digest("hex").slice(0, 12);
  const asset = file.replace(".", `-${hash}.`);
  writeFileSync(dest + "/" + asset, source);
  html = html.replace("/" + file, "/" + asset);
}
writeFileSync("dist/index.html", html);
