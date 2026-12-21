import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const html = new URL("./ff14-tea-p4-simulator.html", import.meta.url);
const template = await readFile(html, "utf8");
const script = /<script>\n[\s\S]*?\n<\/script>/g;
if ([...template.matchAll(script)].length !== 1) throw new Error("Expected one inline bundle.");
const { outputFiles } = await build({
  absWorkingDir: fileURLToPath(new URL(".", import.meta.url)),
  entryPoints: ["entry.tsx"],
  bundle: true,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  jsx: "automatic",
  minify: true,
  write: false,
});
const escaped = outputFiles[0].text.trimEnd().replace(/<\/script/gi, "<\\/script");
await writeFile(html, template.replace(script, () => "<script>\n" + escaped + "\n</script>"));
