import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AgentProfilesError,
  agentProfileSchema,
  registrySchema,
  agentProfileV2Schema,
  registryV2Schema,
  resolvedAgentProfileV2Schema,
  parseAgentProfileV2Yaml,
  parseAgentProfileYaml,
  prepareAgentProfileRegistryV2,
  resolveAgentProfileV2,
  validateAgentProfile,
} from "agentprofiles";

for (const [path, schema] of [
  ["v1/agent-profile.schema.json", agentProfileSchema],
  ["v1/registry.schema.json", registrySchema],
  ["v2/agent-profile.schema.json", agentProfileV2Schema],
  ["v2/registry.schema.json", registryV2Schema],
  ["v2/resolved-profile.schema.json", resolvedAgentProfileV2Schema],
]) {
  assert.deepEqual(
    schema,
    JSON.parse(
      readFileSync(`node_modules/agentprofiles/schemas/${path}`, "utf8"),
    ),
  );
}

const v1 = {
  apiVersion: "agentprofiles.io/v1",
  kind: "AgentProfile",
  metadata: { namespace: "example", name: "legacy" },
  spec: { common: { thinkingLevel: "low" } },
};
assert.equal(validateAgentProfile(v1).spec.common.thinkingLevel, "low");
assert.throws(
  () => parseAgentProfileV2Yaml(JSON.stringify(v1)),
  AgentProfilesError,
);

const base = {
  apiVersion: "agentprofiles.io/v2",
  kind: "AgentProfile",
  metadata: { namespace: "example", name: "base" },
  requiredOwners: [{ namespace: "example.com", schemaVersion: 1 }],
  spec: {
    common: {
      behavior: { chat: { defaults: { generation: { temperature: 0 } } } },
    },
    "example.com": { schemaVersion: 1, nested: { preserve: false } },
  },
};
const child = {
  apiVersion: "agentprofiles.io/v2",
  kind: "AgentProfile",
  metadata: { namespace: "example", name: "child" },
  extends: "example/base",
  spec: {
    common: {
      behavior: {
        chat: { prompt: { instructions: { text: "Example instructions." } } },
      },
    },
  },
};
assert.throws(
  () => parseAgentProfileYaml(JSON.stringify(child)),
  AgentProfilesError,
);
const prepared = prepareAgentProfileRegistryV2({
  schemaVersion: 2,
  profiles: [base, child],
  bindings: [],
});
const resolved = resolveAgentProfileV2(
  prepared,
  { runtime: "example", task: "chat" },
  {
    fallbackProfileId: "example/base",
    explicit: { profileId: "example/child", source: "agent-explicit" },
  },
);
assert.equal(resolved.common.behavior.chat.defaults.generation.temperature, 0);
assert.equal(
  resolved.origins["/behavior/chat/defaults/generation/temperature"].kind,
  "base",
);
assert.equal(resolved.ownerSections[0].origin.kind, "base");
assert.deepEqual(resolved.ownerSections[0].value, base.spec["example.com"]);
assert.equal(
  resolved.common.behavior.chat.prompt.instructions.text,
  "Example instructions.",
);
assert.deepEqual(resolved.requiredOwners, base.requiredOwners);
assert.ok(Object.isFrozen(resolved.common.behavior.chat));
assert.ok(Object.isFrozen(prepared.data.registry.profiles));
assert.ok(!Object.isFrozen(base));
const embeddedBase = parseAgentProfileV2Yaml(readFileSync("base.yaml", "utf8"));
const embedded = resolveAgentProfileV2(
  prepareAgentProfileRegistryV2(
    { schemaVersion: 2, profiles: [embeddedBase], bindings: [] },
    { packIdentities: { "openclaw/base": "smoke-pack" } },
  ),
  { runtime: "embedded", task: "chat" },
  { fallbackProfileId: "openclaw/base" },
);
assert.equal(embedded.selection.source, "baseline");
assert.deepEqual(embedded.requiredOwners, [
  { namespace: "openclaw.ai", schemaVersion: 1 },
]);
assert.equal(embedded.ownerSections[0].origin.kind, "base");
assert.equal(embedded.ownerSections[0].origin.packIdentity, "smoke-pack");
assert.equal(
  embedded.ownerSections[0].value.embedded.chat.defaults.tools.toolSearch
    .searchDefaultLimit,
  8,
);
assert.equal(
  embedded.ownerSections[0].value.embedded.chat.defaults.tools.toolSearch
    .maxSearchLimit,
  20,
);
console.log(
  JSON.stringify({
    runtime: process.versions.bun ? "bun" : "node",
    version: process.versions.bun ?? process.versions.node,
    result: "pass",
  }),
);
