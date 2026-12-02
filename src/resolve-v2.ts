import { AgentProfilesError } from "./errors.js";
import { mergeAgentProfileV2Common } from "./merge-v2.js";
import {
  checkRequiredSectionsV2,
  freezeProfileValue,
  profileIdV2,
  profileOriginV2,
  requiredOwnersV2,
} from "./prepare-v2.js";
import type { PreparedAgentProfileRegistryV2 } from "./prepare-v2.js";
import type {
  AgentProfileV2Context,
  AgentProfileV2OwnerSection,
  AgentProfileV2ResolutionOptions,
  AgentProfileV2Resolved,
} from "./resolve-v2-types.js";
import { selectAgentProfileV2 } from "./select-v2.js";
import type { AgentProfileV2Resource, ProfileJsonObject } from "./types-v2.js";
import { validateResolvedAgentProfileV2 } from "./validate.js";

function ownerSections(
  chain: readonly AgentProfileV2Resource[],
  leafId: string,
  packIdentities: Readonly<Record<string, string>>,
  bases: ReadonlySet<string>,
): readonly AgentProfileV2OwnerSection[] {
  return chain.flatMap((profile) =>
    Object.entries(profile.spec)
      .filter(([namespace]) => namespace !== "common")
      .map(([namespace, value]) => ({
        profileId: profileIdV2(profile),
        namespace,
        value: value as ProfileJsonObject,
        origin: profileOriginV2(
          profileIdV2(profile),
          leafId,
          packIdentities,
          bases,
        ),
      })),
  );
}

function contextSnapshot(
  context: AgentProfileV2Context,
): AgentProfileV2Context {
  const keys = [
    "providerId",
    "canonicalModelId",
    "wireModelId",
    "artifactDigest",
    "familyId",
    "modelSizeClass",
    "classes",
    "runtime",
    "task",
  ] as const;
  const entries = keys
    .filter((key) => context[key] !== undefined)
    .map((key) => [key, context[key]] as const);
  return freezeProfileValue(
    structuredClone(Object.fromEntries(entries)),
  ) as AgentProfileV2Context;
}

export function resolveAgentProfileV2(
  prepared: PreparedAgentProfileRegistryV2,
  context: AgentProfileV2Context,
  options: AgentProfileV2ResolutionOptions,
): AgentProfileV2Resolved {
  const snapshot = contextSnapshot(context);
  const selected = selectAgentProfileV2(prepared, snapshot, options);
  checkRequiredSectionsV2(selected.chain);
  const leaf = selected.chain.at(-1);
  if (!leaf) throw new AgentProfilesError("Selected profile has no ancestry");
  const bases = new Set(options.baseProfileIds ?? [options.fallbackProfileId]);
  const merged = mergeAgentProfileV2Common(
    selected.chain,
    prepared.data.packIdentities,
    bases,
  );
  const materialized = validateResolvedAgentProfileV2({
    ...leaf,
    spec: merged.common === undefined ? {} : { common: merged.common },
  });
  return freezeProfileValue({
    profileId: profileIdV2(leaf),
    context: snapshot,
    selection: {
      source: selected.source,
      ...(selected.binding ? { binding: selected.binding } : {}),
    },
    ancestry: selected.chain.map((profile) => {
      const id = profileIdV2(profile);
      const identity = prepared.data.packIdentities[id];
      return {
        profileId: id,
        ...(identity === undefined ? {} : { packIdentity: identity }),
      };
    }),
    ...(materialized.spec.common === undefined
      ? {}
      : { common: materialized.spec.common }),
    origins: merged.origins,
    requiredOwners: requiredOwnersV2(selected.chain),
    ownerSections: ownerSections(
      selected.chain,
      profileIdV2(leaf),
      prepared.data.packIdentities,
      bases,
    ),
    diagnostics: selected.diagnostics,
  });
}
