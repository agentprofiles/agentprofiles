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

export type AgentProfileV2PromptSource =
  | Readonly<{ text: string; file?: never }>
  | Readonly<{ file: Readonly<{ path: string }>; text?: never }>;

export type AgentProfileV2Requirements = Readonly<{
  capabilities?: readonly string[];
  route?: Readonly<{
    protocols?: readonly string[];
    endpointClasses?: readonly string[];
    credentialKinds?: readonly ("api-key" | "oauth" | "ambient" | "none")[];
  }>;
}>;

export type AgentProfileV2ReasoningLevel =
  "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max" | "adaptive";

export type AgentProfileV2Pricing = Readonly<{
  currency?: "USD";
  perTokens?: number;
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
}>;

export type AgentProfileV2Model = Readonly<{
  id?: string;
  displayName?: string;
  family?: string;
  revision?: string;
  artifactDigest?: string;
  parameters?: Readonly<{ total?: number; active?: number }>;
  limits?: Readonly<{
    contextWindowTokens?: number;
    maxContextWindowTokens?: number;
    maxOutputTokens?: number;
    contextWindows?: readonly Readonly<{ id: string; tokens: number }>[];
    defaultContextWindow?: string;
  }>;
  input?: readonly ("text" | "image" | "audio" | "video" | "document")[];
  reasoning?: Readonly<{
    levels?: readonly string[];
    required?: boolean;
    mode?: "effort" | "adaptive" | "budget";
    nativeEffortMap?: Readonly<Record<string, string | null>>;
  }>;
  pricing?: AgentProfileV2Pricing;
}>;

export type AgentProfileV2Provider = Readonly<{
  id?: string;
  modelId?: string;
  protocol?: string;
  endpoint?: string;
  capabilities?: Readonly<{
    generation?: Readonly<{ temperature?: boolean; verbosity?: boolean }>;
    tools?: Readonly<{ parallelCalls?: boolean }>;
    compaction?: Readonly<{
      automatic?: boolean;
      manual?: boolean;
      instructions?: readonly ("automatic" | "manual")[];
      triggerMetric?: "input-tokens" | "total-tokens";
      minimumTriggerTokens?: number;
    }>;
  }>;
}>;

export type AgentProfileV2ResponseFormat =
  | Readonly<{ type: "text" | "json-object" }>
  | Readonly<{
      type: "json-schema";
      schema: ProfileJsonObject;
      name?: string;
      strict?: boolean;
    }>;

export type AgentProfileV2Trigger = Readonly<{
  metric: "input-tokens" | "total-tokens";
}> &
  (
    | Readonly<{ tokens: number; contextFraction?: never }>
    | Readonly<{ contextFraction: number; tokens?: never }>
  );

export type AgentProfileV2Compaction =
  | Readonly<{ mode: "off" }>
  | Readonly<{
      mode: "native";
      trigger?: AgentProfileV2Trigger;
      instructions?: string;
      maxOutputTokens?: number;
    }>
  | Readonly<{
      mode: "summary";
      trigger?: AgentProfileV2Trigger;
      instructions: string;
      maxOutputTokens?: number;
    }>;

export type AgentProfileV2Chat = Readonly<{
  defaults?: Readonly<{
    reasoning?: Readonly<{
      level?: AgentProfileV2ReasoningLevel;
      budgetTokens?: number;
    }>;
    generation?: Readonly<{
      verbosity?: "low" | "medium" | "high";
      temperature?: number;
      topP?: number;
      frequencyPenalty?: number;
      presencePenalty?: number;
      seed?: number;
      maxOutputTokens?: number;
      stop?: readonly string[];
      responseFormat?: AgentProfileV2ResponseFormat;
    }>;
    tools?: Readonly<{
      parallelCalls?: boolean;
      choice?: "auto" | "none" | "required";
    }>;
    context?: Readonly<{ budgetTokens?: number }>;
    cache?: Readonly<{ retention?: "none" | "short" | "long" }>;
  }>;
  prompt?: Readonly<{
    instructions?: AgentProfileV2PromptSource | null;
    runtimeInstructions?: AgentProfileV2PromptSource | null;
    sectionReplacements?: Readonly<
      Record<string, AgentProfileV2PromptSource | null>
    >;
  }>;
  compaction?: AgentProfileV2Compaction;
  requirements?: AgentProfileV2Requirements;
}>;

export type AgentProfileV2Audio = Readonly<{
  encoding:
    "g711_ulaw" | "pcm16" | "g711_alaw" | "pcm32" | "float16" | "float32";
  sampleRateHz: number;
  channels: 1 | 2;
}>;

export type AgentProfileV2Synthesis = Readonly<{
  voice?: string;
  speed?: number;
  outputFormat?:
    "mp3" | "opus" | "aac" | "flac" | "wav" | "pcm" | "mulaw" | "alaw";
  prompt?: AgentProfileV2PromptSource | null;
  language?: string;
  requirements?: AgentProfileV2Requirements;
}>;

export type AgentProfileV2Transcription = Readonly<{
  mode?: "batch" | "streaming";
  language?: string;
  prompt?: AgentProfileV2PromptSource | null;
  inputAudio?: AgentProfileV2Audio;
  segmentation?: Readonly<{
    mode?: "server-vad" | "manual" | "endpointing";
    threshold?: number;
    prefixPaddingMs?: number;
    silenceDurationMs?: number;
    endpointingMs?: number;
  }>;
  requirements?: AgentProfileV2Requirements;
}>;

export type AgentProfileV2RealtimeAudio = Readonly<{
  encoding: "g711_ulaw" | "pcm16";
  sampleRateHz: number;
  channels: 1 | 2;
}>;

export type AgentProfileV2Realtime = Readonly<{
  mode?: "conversation" | "delegation";
  voice?: string;
  inputAudio?: AgentProfileV2RealtimeAudio;
  outputAudio?: AgentProfileV2RealtimeAudio;
  inputTranscriptionModel?: string;
  noiseReduction?: "near-field" | null;
  turnDetection?: Readonly<{
    mode?: "server-vad";
    threshold?: number;
    prefixPaddingMs?: number;
    silenceDurationMs?: number;
    createResponse?: boolean;
    interruptResponse?: boolean;
  }>;
  prompt?: AgentProfileV2PromptSource | null;
  requirements?: AgentProfileV2Requirements;
}>;

export type AgentProfileV2Common = Readonly<{
  model?: AgentProfileV2Model;
  provider?: AgentProfileV2Provider;
  behavior?: Readonly<{
    chat?: AgentProfileV2Chat;
    decision?: Readonly<{
      reasoning?: "auto" | "off" | "on";
      requirements?: AgentProfileV2Requirements;
    }>;
    synthesis?: AgentProfileV2Synthesis;
    transcription?: AgentProfileV2Transcription;
    realtime?: AgentProfileV2Realtime;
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
  spec: Readonly<{ common?: AgentProfileV2Common }> &
    Readonly<Record<string, unknown>>;
}>;

export type ResolvedAgentProfileV2Transcription = Omit<
  AgentProfileV2Transcription,
  "mode" | "segmentation"
> &
  Readonly<{
    mode: "batch" | "streaming";
    segmentation?:
      | Readonly<{ mode: "manual" }>
      | Readonly<{ mode: "endpointing"; endpointingMs?: number }>
      | Readonly<{
          mode: "server-vad";
          threshold?: number;
          prefixPaddingMs?: number;
          silenceDurationMs?: number;
        }>;
  }>;

export type ResolvedAgentProfileV2Realtime = Omit<
  AgentProfileV2Realtime,
  "mode" | "turnDetection"
> &
  Readonly<{
    mode: "conversation" | "delegation";
    turnDetection?: NonNullable<AgentProfileV2Realtime["turnDetection"]> &
      Readonly<{ mode: "server-vad" }>;
  }>;

export type ResolvedAgentProfileV2Common = Omit<
  AgentProfileV2Common,
  "model" | "provider" | "behavior"
> &
  Readonly<{
    model?: AgentProfileV2Model &
      Readonly<{
        id: string;
        pricing?: AgentProfileV2Pricing &
          Readonly<{ currency: "USD"; perTokens: number }>;
      }>;
    provider?: AgentProfileV2Provider & Readonly<{ id: string }>;
    behavior?: Omit<
      NonNullable<AgentProfileV2Common["behavior"]>,
      "transcription" | "realtime"
    > &
      Readonly<{
        transcription?: ResolvedAgentProfileV2Transcription;
        realtime?: ResolvedAgentProfileV2Realtime;
      }>;
  }>;

export type ResolvedAgentProfileV2Resource = Omit<
  AgentProfileV2Resource,
  "spec"
> &
  Readonly<{
    spec: Readonly<{ common?: ResolvedAgentProfileV2Common }> &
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
