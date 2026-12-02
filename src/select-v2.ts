import { AgentProfilesError } from "./errors.js";
import { profileIdV2 } from "./prepare-v2.js";
import type { PreparedAgentProfileRegistryV2 } from "./prepare-v2.js";
import type {
  AgentProfileV2Context,
  AgentProfileV2Diagnostic,
  AgentProfileV2ResolutionOptions,
  AgentProfileV2SelectionSource,
} from "./resolve-v2-types.js";
import type {
  AgentProfileV2Applicability,
  AgentProfileV2Binding,
  AgentProfileV2BindingSelector,
  AgentProfileV2Resource,
} from "./types-v2.js";

type Match =
  | Readonly<{ tier: number; reason?: never }>
  | Readonly<{ tier?: never; reason: string }>;
type Candidate = Readonly<{
  profileId: string;
  tier: number;
  binding: AgentProfileV2Binding;
}>;
export type SelectedAgentProfileV2 = Readonly<{
  chain: readonly AgentProfileV2Resource[];
  source: AgentProfileV2SelectionSource;
  binding?: AgentProfileV2Binding;
  diagnostics: readonly AgentProfileV2Diagnostic[];
}>;

function equalMatch(
  field: string,
  expected: string,
  actual: string | undefined,
  tier: number,
): Match {
  if (actual === undefined) return { reason: `missing:${field}` };
  return expected === actual ? { tier } : { reason: `mismatch:${field}` };
}

function familyMatch(
  selector: Readonly<{ providerId: string; canonicalModelFamilyId: string }>,
  context: AgentProfileV2Context,
): Match {
  const provider = equalMatch(
    "providerId",
    selector.providerId,
    context.providerId,
    3,
  );
  return provider.reason
    ? provider
    : equalMatch(
        "familyId",
        selector.canonicalModelFamilyId,
        context.familyId,
        3,
      );
}

function classMatch(classId: string, context: AgentProfileV2Context): Match {
  if (context.classes === undefined) return { reason: "missing:classes" };
  return context.classes.includes(classId)
    ? { tier: 3 }
    : { reason: "mismatch:classes" };
}

function selectorMatch(
  selector: AgentProfileV2BindingSelector,
  context: AgentProfileV2Context,
): Match {
  if ("artifactDigest" in selector)
    return equalMatch(
      "artifactDigest",
      selector.artifactDigest,
      context.artifactDigest,
      1,
    );
  if ("canonicalModelId" in selector)
    return equalMatch(
      "canonicalModelId",
      selector.canonicalModelId,
      context.canonicalModelId,
      2,
    );
  if ("canonicalModelFamilyId" in selector)
    return familyMatch(selector, context);
  if ("classId" in selector) return classMatch(selector.classId, context);
  return equalMatch(
    "modelSizeClass",
    selector.modelSizeClass,
    context.modelSizeClass,
    4,
  );
}

function listFailure(
  field: string,
  expected: readonly string[] | undefined,
  actual: string | undefined,
): string | undefined {
  if (expected === undefined) return undefined;
  if (actual === undefined) return `missing:${field}`;
  return expected.includes(actual) ? undefined : `mismatch:${field}`;
}

function classesFailure(
  expected: readonly string[] | undefined,
  actual: readonly string[] | undefined,
): string | undefined {
  if (expected === undefined) return undefined;
  if (actual === undefined) return "missing:classes";
  return expected.some((value) => actual.includes(value))
    ? undefined
    : "mismatch:classes";
}

function modelFailure(
  expected: AgentProfileV2Applicability["modelIds"],
  actual: string | undefined,
): string | undefined {
  if (expected === undefined) return undefined;
  if (actual === undefined) return "missing:wireModelId";
  const matches = expected.some((value) =>
    "exact" in value ? actual === value.exact : actual.startsWith(value.prefix),
  );
  return matches ? undefined : "mismatch:wireModelId";
}

function applicabilityFailure(
  applicability: AgentProfileV2Applicability | undefined,
  context: AgentProfileV2Context,
): string | undefined {
  if (!applicability) return undefined;
  const scalar: readonly (readonly [
    string,
    readonly string[] | undefined,
    string | undefined,
  ])[] = [
    ["providerId", applicability.providers, context.providerId],
    ["runtime", applicability.runtimes, context.runtime],
    ["task", applicability.tasks, context.task],
    ["familyId", applicability.families, context.familyId],
    ["modelSizeClass", applicability.sizeClasses, context.modelSizeClass],
  ];
  for (const [field, expected, actual] of scalar) {
    const reason = listFailure(field, expected, actual);
    if (reason) return reason;
  }
  return (
    classesFailure(applicability.classes, context.classes) ??
    modelFailure(applicability.modelIds, context.wireModelId)
  );
}

function chainFor(
  prepared: PreparedAgentProfileRegistryV2,
  id: string,
): readonly AgentProfileV2Resource[] {
  const chain = prepared.data.chains[id];
  if (!chain) throw new AgentProfilesError(`Unknown profile: ${id}`);
  return chain;
}

function ancestryFailure(
  chain: readonly AgentProfileV2Resource[],
  context: AgentProfileV2Context,
): string | undefined {
  for (const profile of chain) {
    const reason = applicabilityFailure(profile.appliesTo, context);
    if (reason) return `${profileIdV2(profile)}:${reason}`;
  }
  return undefined;
}

function candidateFor(
  prepared: PreparedAgentProfileRegistryV2,
  binding: AgentProfileV2Binding,
  context: AgentProfileV2Context,
): Candidate | string {
  const match = selectorMatch(binding.selector, context);
  if (match.tier === undefined) return match.reason;
  const failure =
    applicabilityFailure(binding.appliesTo, context) ??
    ancestryFailure(chainFor(prepared, binding.profileId), context);
  return failure ?? { profileId: binding.profileId, tier: match.tier, binding };
}

function explicitSelection(
  prepared: PreparedAgentProfileRegistryV2,
  context: AgentProfileV2Context,
  options: AgentProfileV2ResolutionOptions,
): SelectedAgentProfileV2 | undefined {
  if (!options.explicit) return undefined;
  const chain = chainFor(prepared, options.explicit.profileId);
  const failure = ancestryFailure(chain, context);
  if (failure)
    throw new AgentProfilesError("Explicit profile does not apply", [failure]);
  return { chain, source: options.explicit.source, diagnostics: [] };
}

function automaticSelection(
  prepared: PreparedAgentProfileRegistryV2,
  context: AgentProfileV2Context,
  fallback: string,
): SelectedAgentProfileV2 {
  const diagnostics: AgentProfileV2Diagnostic[] = [];
  const candidates: Candidate[] = [];
  for (const binding of prepared.data.registry.bindings) {
    const candidate = candidateFor(prepared, binding, context);
    if (typeof candidate === "string")
      diagnostics.push({ profileId: binding.profileId, reason: candidate });
    else candidates.push(candidate);
  }
  if (candidates.length === 0) {
    const chain = chainFor(prepared, fallback);
    const failure = ancestryFailure(chain, context);
    if (failure)
      throw new AgentProfilesError("Baseline profile does not apply", [
        failure,
      ]);
    return { chain, source: "baseline", diagnostics };
  }
  return highestTierSelection(prepared, candidates, diagnostics);
}

function highestTierSelection(
  prepared: PreparedAgentProfileRegistryV2,
  candidates: readonly Candidate[],
  diagnostics: readonly AgentProfileV2Diagnostic[],
): SelectedAgentProfileV2 {
  const tier = Math.min(...candidates.map((candidate) => candidate.tier));
  const matches = candidates.filter((candidate) => candidate.tier === tier);
  const selected = matches[0];
  if (matches.length !== 1 || !selected) {
    throw new AgentProfilesError(
      `Ambiguous profile bindings at tier ${String(tier)}`,
      matches.map((match) => match.profileId),
    );
  }
  const sources = ["baseline", "artifact", "model", "class", "size"] as const;
  const source = sources[tier];
  if (!source) throw new AgentProfilesError("Invalid profile selection tier");
  return {
    chain: chainFor(prepared, selected.profileId),
    source,
    binding: selected.binding,
    diagnostics,
  };
}

export function selectAgentProfileV2(
  prepared: PreparedAgentProfileRegistryV2,
  context: AgentProfileV2Context,
  options: AgentProfileV2ResolutionOptions,
): SelectedAgentProfileV2 {
  return (
    explicitSelection(prepared, context, options) ??
    automaticSelection(prepared, context, options.fallbackProfileId)
  );
}
