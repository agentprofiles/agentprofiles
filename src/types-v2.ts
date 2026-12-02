import type { ModelSizeClass } from "./types.js";

export type ProfileJsonValue =
  | null
  | boolean
  | number
  | string
  | readonly ProfileJsonValue[]
  | ProfileJsonObject;

export type ProfileJsonObject = {
  readonly [key: string]: ProfileJsonValue;
};

export type AgentProfileV2Task =
  "chat" | "decision" | "speech-synthesis" | "transcription" | "realtime";

export type AgentProfileV2Applicability = Readonly<{
  providers?: readonly string[];
  classes?: readonly string[];
  runtimes?: readonly string[];
  tasks?: readonly AgentProfileV2Task[];
  families?: readonly string[];
  sizeClasses?: readonly ModelSizeClass[];
  modelIds?: readonly (
    Readonly<{ exact: string }> | Readonly<{ prefix: string }>
  )[];
}>;

export type AgentProfileV2Common = Readonly<{
  model?: ProfileJsonObject;
  provider?: ProfileJsonObject;
  behavior?: Readonly<{
    chat?: ProfileJsonObject;
    decision?: ProfileJsonObject;
    synthesis?: ProfileJsonObject;
    transcription?: ProfileJsonObject;
    realtime?: ProfileJsonObject;
  }>;
}>;

export type AgentProfileV2Resource = Readonly<{
  apiVersion: "agentprofiles.io/v2";
  kind: "AgentProfile";
  metadata: Readonly<{
    namespace: string;
    name: string;
    sources?: readonly Readonly<{ uri: string; revision: string }>[];
  }>;
  extends?: string;
  appliesTo?: AgentProfileV2Applicability;
  requiredOwners?: readonly Readonly<{
    namespace: string;
    schemaVersion: number;
  }>[];
  spec: Readonly<{
    common?: AgentProfileV2Common;
  }> &
    Readonly<Record<string, unknown>>;
}>;

export type AgentProfileV2BindingSelector =
  | Readonly<{ artifactDigest: string }>
  | Readonly<{ canonicalModelId: string }>
  | Readonly<{ providerId: string; canonicalModelFamilyId: string }>
  | Readonly<{ classId: string }>
  | Readonly<{ modelSizeClass: ModelSizeClass }>;

export type AgentProfileV2Binding = Readonly<{
  selector: AgentProfileV2BindingSelector;
  profileId: string;
  appliesTo?: AgentProfileV2Applicability;
}>;

export type AgentProfileV2Registry = Readonly<{
  schemaVersion: 2;
  profiles: readonly AgentProfileV2Resource[];
  bindings: readonly AgentProfileV2Binding[];
}>;
