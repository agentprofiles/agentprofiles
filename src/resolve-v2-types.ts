import type { ModelSizeClass } from "./types.js";
import type {
  AgentProfileV2Binding,
  AgentProfileV2Registry,
  AgentProfileV2Resource,
  AgentProfileV2Task,
  ProfileJsonObject,
  ResolvedAgentProfileV2Common,
} from "./types-v2.js";

export type AgentProfileV2Context = Readonly<{
  providerId?: string;
  canonicalModelId?: string;
  wireModelId?: string;
  artifactDigest?: string;
  familyId?: string;
  modelSizeClass?: ModelSizeClass;
  classes?: readonly string[];
  runtime?: string;
  task?: AgentProfileV2Task;
}>;

export type AgentProfileV2SelectionSource =
  | "agent-explicit"
  | "defaults-explicit"
  | "artifact"
  | "model"
  | "class"
  | "size"
  | "baseline";

export type AgentProfileV2Origin = Readonly<{
  profileId: string;
  packIdentity?: string;
  kind: "base" | "profile";
  inherited: boolean;
}>;

export type AgentProfileV2OwnerSection = Readonly<{
  profileId: string;
  namespace: string;
  value: ProfileJsonObject;
  origin: AgentProfileV2Origin;
}>;

export type AgentProfileV2Diagnostic = Readonly<{
  profileId: string;
  reason: string;
}>;

export type AgentProfileV2ResolutionOptions = Readonly<{
  fallbackProfileId: string;
  baseProfileIds?: readonly string[];
  explicit?: Readonly<{
    profileId: string;
    source: "agent-explicit" | "defaults-explicit";
  }>;
}>;

export type AgentProfileV2Resolved = Readonly<{
  profileId: string;
  context: AgentProfileV2Context;
  selection: Readonly<{
    source: AgentProfileV2SelectionSource;
    binding?: AgentProfileV2Binding;
  }>;
  ancestry: readonly Readonly<{
    profileId: string;
    packIdentity?: string;
  }>[];
  common?: ResolvedAgentProfileV2Common;
  origins: Readonly<Record<string, AgentProfileV2Origin>>;
  requiredOwners: NonNullable<AgentProfileV2Resource["requiredOwners"]>;
  ownerSections: readonly AgentProfileV2OwnerSection[];
  diagnostics: readonly AgentProfileV2Diagnostic[];
}>;

export type AgentProfileV2PreparationOptions = Readonly<{
  packIdentities?: Readonly<Record<string, string>>;
}>;

export type AgentProfileV2PreparedData = Readonly<{
  registry: AgentProfileV2Registry;
  profiles: Readonly<Record<string, AgentProfileV2Resource>>;
  chains: Readonly<Record<string, readonly AgentProfileV2Resource[]>>;
  packIdentities: Readonly<Record<string, string>>;
}>;
