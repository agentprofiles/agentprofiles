import { copyFile, cp, mkdir, readdir, rm } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const publicRoot = new URL("docs/public/", root);
const schemas = new URL("schemas/", publicRoot);
const examples = new URL("examples/", publicRoot);

// These ignored build outputs always come from the canonical source files.
await rm(schemas, { recursive: true, force: true });
await rm(examples, { recursive: true, force: true });
await cp(new URL("schemas/", root), schemas, { recursive: true });
const output = new URL("v2/", examples);
await mkdir(output, { recursive: true });
const fixtures = new URL("fixtures/v2/valid/", root);
for (const entry of await readdir(fixtures, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith(".yaml")) {
    await copyFile(new URL(entry.name, fixtures), new URL(entry.name, output));
  }
}
