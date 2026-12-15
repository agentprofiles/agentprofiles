import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "dist", "package-proof");
const bunSource = "b63b1e1ee193ce89448550b133dd2cfe26cba503";
const fixtures = [
  "v1/valid/domain-extension.yaml",
  "v1/resolved/registry.json",
  "v2/valid/base.yaml",
  "v2/valid/realtime-child.yaml",
];
const scratch = await mkdtemp(join(tmpdir(), "agentprofiles-package-"));

function run(command, args, cwd = root) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      OPENCLAW_BUN_CACHE_ROOT: join(scratch, "bun-cache"),
    },
  });
  if (result.status !== 0) {
    throw new Error(
      `${command} failed (${result.status}):\n${result.stdout ?? ""}\n${result.stderr ?? ""}`,
    );
  }
  return result.stdout.trim();
}

async function stageBun() {
  const scripts = join(scratch, "scripts");
  await mkdir(join(scripts, "lib"), { recursive: true });
  for (const file of ["stage-openclaw-bun.sh", "lib/openclaw-bun.json"]) {
    const response = await fetch(
      `https://raw.githubusercontent.com/openclaw/openclaw/${bunSource}/scripts/${file}`,
      { signal: AbortSignal.timeout(30000) },
    );
    if (!response.ok)
      throw new Error(`Bun staging source download failed: ${response.status}`);
    await writeFile(join(scripts, file), await response.text());
  }
  const runtime = join(scratch, "runtime");
  run("/bin/bash", [
    join(scripts, "stage-openclaw-bun.sh"),
    runtime,
    process.platform,
    process.arch,
  ]);
  return join(runtime, "bin", "bun");
}

try {
  await rm(output, { recursive: true, force: true });
  run("git", ["diff", "--quiet", "HEAD"]);
  const checkoutSha = run("git", ["rev-parse", "HEAD"]);
  const headSha = process.env.SOURCE_HEAD_SHA ?? checkoutSha;
  const packageInputPaths = [
    "src",
    "schemas",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "tsup.config.*",
    "README*",
    "LICENSE*",
    ".npmignore",
    ".npmrc",
    ".gitignore",
    ".github/workflows/ci.yml",
    "scripts/check-package.mjs",
    "scripts/package-consumer.mjs",
    "scripts/package-consumer.mts",
    ...fixtures.map((file) => `fixtures/${file}`),
  ];
  run("git", ["diff", "--quiet", headSha, "--", ...packageInputPaths]);
  const packDirectory = join(scratch, "pack");
  const consumer = join(scratch, "consumer");
  await mkdir(packDirectory);
  await mkdir(consumer);
  const [pack] = JSON.parse(
    run("npm", ["pack", "--json", "--pack-destination", packDirectory]),
  );
  if (!pack?.filename || !pack.integrity)
    throw new Error("npm pack returned no artifact identity");
  const requiredFiles = [
    "dist/index.js",
    "dist/index.d.ts",
    "schemas/v1/agent-profile.schema.json",
    "schemas/v1/registry.schema.json",
    "schemas/v2/agent-profile.schema.json",
    "schemas/v2/registry.schema.json",
    "schemas/v2/resolved-profile.schema.json",
  ];
  const packedFiles = new Set(pack.files.map(({ path }) => path));
  for (const file of requiredFiles) {
    if (!packedFiles.has(file)) throw new Error(`Package missing ${file}`);
  }
  const archive = join(packDirectory, pack.filename);
  await writeFile(
    join(consumer, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  run(
    "npm",
    ["install", "--ignore-scripts", "--no-audit", "--no-fund", archive],
    consumer,
  );
  await copyFile(
    join(root, "scripts", "package-consumer.mjs"),
    join(consumer, "smoke.mjs"),
  );
  await copyFile(
    join(root, "scripts", "package-consumer.mts"),
    join(consumer, "consumer.mts"),
  );
  for (const file of fixtures) {
    await copyFile(
      join(root, "fixtures", file),
      join(consumer, basename(file)),
    );
  }
  await writeFile(
    join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        module: "NodeNext",
        moduleResolution: "NodeNext",
        target: "ES2022",
        lib: ["ES2022"],
        types: [],
      },
      include: ["consumer.mts"],
    }),
  );
  const node = JSON.parse(run(process.execPath, ["smoke.mjs"], consumer));
  const bunExecutable = await stageBun();
  const bunRevision = run(bunExecutable, ["--revision"]);
  const bun = JSON.parse(run(bunExecutable, ["smoke.mjs"], consumer));
  run(process.execPath, [
    join(root, "node_modules", "typescript", "bin", "tsc"),
    "--project",
    consumer,
  ]);
  for (const version of ["v1", "v2"]) {
    await readFile(
      join(
        consumer,
        "node_modules",
        "agentprofiles",
        "schemas",
        version,
        "agent-profile.schema.json",
      ),
    );
  }
  const proof = {
    headSha,
    checkoutSha,
    packageInputsMatchHead: true,
    packageInputPaths,
    filename: pack.filename,
    integrity: pack.integrity,
    sha256: createHash("sha256")
      .update(await readFile(archive))
      .digest("hex"),
    runtimes: [node, bun],
    installedTypes: "pass",
    requiredFiles,
    bunSource,
    bunRevision,
  };
  await mkdir(output, { recursive: true });
  await copyFile(archive, join(output, pack.filename));
  await writeFile(
    join(output, "proof.json"),
    `${JSON.stringify(proof, null, 2)}\n`,
  );
  console.log(JSON.stringify(proof));
} finally {
  await rm(scratch, { recursive: true, force: true });
}
