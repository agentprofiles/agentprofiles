export { AgentProfilesError } from "./errors.js";
export {
  parseAgentProfileRegistryYaml,
  parseAgentProfileYaml,
  parseAgentProfileV2Yaml,
  parseAgentProfileRegistryV2Yaml,
} from "./parse.js";
export type {
  AgentProfileBinding,
  AgentProfileBindingSelector,
  AgentProfileCommon,
  AgentProfileRegistry,
  AgentProfileResource,
  AgentProfileSpec,
  AgentProfileSystemPrompt,
  AgentProfileThinkingLevel,
  ModelSizeClass,
} from "./types.js";
export type {
  AgentProfileV2Applicability,
  AgentProfileV2Binding,
  AgentProfileV2BindingSelector,
  AgentProfileV2Common,
  AgentProfileV2Chat,
  AgentProfileV2Compaction,
  AgentProfileV2Model,
  AgentProfileV2Provider,
  AgentProfileV2Realtime,
  AgentProfileV2Requirements,
  AgentProfileV2Transcription,
  AgentProfileV2Synthesis,
  AgentProfileV2PromptSource,
  AgentProfileV2Registry,
  AgentProfileV2Resource,
  AgentProfileV2Task,
  ProfileJsonObject,
  ProfileJsonValue,
  ResolvedAgentProfileV2Common,
  ResolvedAgentProfileV2Resource,
} from "./types-v2.js";
export {
  agentProfileSchema,
  registrySchema,
  validateAgentProfile,
  validateAgentProfileRegistry,
  agentProfileV2Schema,
  registryV2Schema,
  validateAgentProfileV2,
  validateAgentProfileRegistryV2,
  resolvedAgentProfileV2Schema,
  validateResolvedAgentProfileV2,
} from "./validate.js";

export {
  PreparedAgentProfileRegistryV2,
  prepareAgentProfileRegistryV2,
} from "./prepare-v2.js";
export { resolveAgentProfileV2 } from "./resolve-v2.js";
export type {
  AgentProfileV2Context,
  AgentProfileV2Diagnostic,
  AgentProfileV2Origin,
  AgentProfileV2OwnerSection,
  AgentProfileV2PreparationOptions,
  AgentProfileV2ResolutionOptions,
  AgentProfileV2Resolved,
  AgentProfileV2SelectionSource,
} from "./resolve-v2-types.js";

export type { AgentProfileJsonSchema } from "./validate.js";
