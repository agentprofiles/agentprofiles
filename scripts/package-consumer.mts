import {
  agentProfileSchema,
  registrySchema,
  agentProfileV2Schema,
  registryV2Schema,
  resolvedAgentProfileV2Schema,
  parseAgentProfileV2Yaml,
  prepareAgentProfileRegistryV2,
  resolveAgentProfileV2,
  type AgentProfileV2Resource,
} from "agentprofiles";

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
        voice: coral
`);
const voice: string | undefined = child.spec.common?.behavior?.realtime?.voice;
// @ts-expect-error Portable fields are closed in the installed declaration file.
void child.spec.common?.behavior?.realtime?.voic;
const resource: AgentProfileV2Resource = child;
const prepared = prepareAgentProfileRegistryV2({
  schemaVersion: 2,
  profiles: [resource],
  bindings: [],
});
const result = resolveAgentProfileV2(
  prepared,
  {},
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
