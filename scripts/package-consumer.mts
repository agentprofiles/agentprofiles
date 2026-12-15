import {
  agentProfileSchema,
  registrySchema,
  agentProfileV2Schema,
  registryV2Schema,
  resolvedAgentProfileV2Schema,
  parseAgentProfileYaml,
  parseAgentProfileRegistryYaml,
  parseAgentProfileRegistryV2Yaml,
  parseAgentProfileV2Yaml,
  prepareAgentProfileRegistryV2,
  resolveAgentProfileV2,
  type AgentProfileResource,
  type AgentProfileRegistry,
  type AgentProfileV2Registry,
  type AgentProfileV2Resource,
} from "agentprofiles";

const legacy: AgentProfileResource = parseAgentProfileYaml(`
apiVersion: agentprofiles.io/v1
kind: AgentProfile
metadata: { namespace: example, name: legacy }
spec: { common: { thinkingLevel: low } }
`);
const legacyRegistry: AgentProfileRegistry = parseAgentProfileRegistryYaml(
  JSON.stringify({ schemaVersion: 1, profiles: [legacy], bindings: [] }),
);
// @ts-expect-error Registry versions remain distinct in installed declarations.
const incompatible: AgentProfileV2Registry = legacyRegistry;
void incompatible;

const child = parseAgentProfileV2Yaml(`
apiVersion: agentprofiles.io/v2
kind: AgentProfile
metadata:
  namespace: example
  name: child
spec:
  common:
    behavior:
      realtime:
        mode: conversation
        voice: coral
`);
const voice: string | undefined = child.spec.common?.behavior?.realtime?.voice;
// @ts-expect-error Portable fields are closed in the installed declaration file.
void child.spec.common?.behavior?.realtime?.voic;
const resource: AgentProfileV2Resource = child;
const registry: AgentProfileV2Registry = parseAgentProfileRegistryV2Yaml(
  JSON.stringify({ schemaVersion: 2, profiles: [resource], bindings: [] }),
);
const prepared = prepareAgentProfileRegistryV2(registry);
const result = resolveAgentProfileV2(
  prepared,
  { task: "realtime" },
  { fallbackProfileId: "example/child" },
);
const origin: "base" | "profile" | undefined =
  result.ownerSections[0]?.origin.kind;
void voice;
void origin;

for (const schema of [
  agentProfileSchema,
  registrySchema,
  agentProfileV2Schema,
  registryV2Schema,
  resolvedAgentProfileV2Schema,
]) {
  const schemaId: string = schema.$id;
  const dialect: string = schema.$schema;
  void schemaId;
  void dialect;
}
