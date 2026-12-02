import { AgentProfilesError } from "./errors.js";
import type {
  AgentProfileV2PreparationOptions,
  AgentProfileV2Origin,
  AgentProfileV2PreparedData,
} from "./resolve-v2-types.js";
import type { AgentProfileV2Resource } from "./types-v2.js";
import { validateAgentProfileRegistryV2 } from "./validate.js";

export function profileIdV2(profile: AgentProfileV2Resource): string {
  return `${profile.metadata.namespace}/${profile.metadata.name}`;
}

// Spreading an array into push() passes every element as a call argument and
// overflows the stack on large arrays, so traversal queues grow one item at a time.
function pushAll(target: unknown[], items: readonly unknown[]): void {
  for (const item of items) target.push(item);
}

// Lookups by caller-supplied IDs must not reach Object.prototype members.
function nullPrototypeRecord<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

export function freezeProfileValue<T>(value: T): T {
  const pending: unknown[] = [value];
  const seen = new WeakSet();
  while (pending.length > 0) {
    const item = pending.pop();
    if (item === null || typeof item !== "object" || seen.has(item)) continue;
    seen.add(item);
    pushAll(pending, Object.values(item as Record<string, unknown>));
    Object.freeze(item);
  }
  return value;
}

function isJsonScalar(value: unknown): boolean {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  );
}

function jsonChildren(value: unknown): unknown[] {
  if (Array.isArray(value)) return value as unknown[];
  if (value === null || typeof value !== "object") {
    throw new AgentProfilesError(
      "Profile registry must contain only JSON values",
    );
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new AgentProfilesError(
      "Profile registry must contain plain JSON objects",
    );
  }
  return Object.values(value as Record<string, unknown>);
}

function copyRegistryInput(value: unknown): unknown {
  const pending: unknown[] = [value];
  const seen = new WeakSet();
  while (pending.length > 0) {
    const item = pending.pop();
    if (isJsonScalar(item)) continue;
    const children = jsonChildren(item);
    if (seen.has(item as object)) continue;
    seen.add(item as object);
    pushAll(pending, children);
  }
  try {
    // The serialization check rejects cycles instead of publishing a cyclic snapshot.
    JSON.stringify(value);
    return structuredClone(value);
  } catch {
    throw new AgentProfilesError("Profile registry must be acyclic JSON data");
  }
}

function indexProfiles(
  profiles: readonly AgentProfileV2Resource[],
): Record<string, AgentProfileV2Resource> {
  const result = nullPrototypeRecord<AgentProfileV2Resource>();
  for (const profile of profiles) {
    const id = profileIdV2(profile);
    if (Object.hasOwn(result, id))
      throw new AgentProfilesError(`Duplicate profile: ${id}`);
    result[id] = profile;
  }
  return result;
}

function buildChain(
  id: string,
  profiles: Readonly<Record<string, AgentProfileV2Resource>>,
): readonly AgentProfileV2Resource[] {
  const chain: AgentProfileV2Resource[] = [];
  const seen = new Set<string>();
  let current: string | undefined = id;
  while (current !== undefined) {
    if (seen.has(current))
      throw new AgentProfilesError(`Profile inheritance cycle: ${current}`);
    const profile: AgentProfileV2Resource | undefined = profiles[current];
    if (!profile)
      throw new AgentProfilesError(`Missing parent profile: ${current}`);
    seen.add(current);
    chain.push(profile);
    if (chain.length > 32)
      throw new AgentProfilesError(
        `Profile ancestry exceeds 32 resources: ${id}`,
      );
    current = profile.extends;
  }
  return chain.reverse();
}

function buildChains(
  profiles: Readonly<Record<string, AgentProfileV2Resource>>,
): Record<string, readonly AgentProfileV2Resource[]> {
  const chains = nullPrototypeRecord<readonly AgentProfileV2Resource[]>();
  for (const id of Object.keys(profiles)) chains[id] = buildChain(id, profiles);
  return chains;
}

export function requiredOwnersV2(
  chain: readonly AgentProfileV2Resource[],
): NonNullable<AgentProfileV2Resource["requiredOwners"]> {
  const required = new Map<string, number>();
  for (const profile of chain) {
    for (const owner of profile.requiredOwners ?? []) {
      const previous = required.get(owner.namespace);
      if (previous !== undefined && previous !== owner.schemaVersion) {
        throw new AgentProfilesError(
          `Conflicting required owner versions: ${owner.namespace}`,
        );
      }
      required.set(owner.namespace, owner.schemaVersion);
    }
  }
  return [...required].map(([namespace, schemaVersion]) => ({
    namespace,
    schemaVersion,
  }));
}

export function checkRequiredSectionsV2(
  chain: readonly AgentProfileV2Resource[],
): void {
  for (const owner of requiredOwnersV2(chain)) {
    if (
      !chain.some((profile) => Object.hasOwn(profile.spec, owner.namespace))
    ) {
      throw new AgentProfilesError(
        `Missing required owner section: ${owner.namespace}`,
      );
    }
  }
}

function prepareData(
  value: unknown,
  options: AgentProfileV2PreparationOptions,
): AgentProfileV2PreparedData {
  const registry = validateAgentProfileRegistryV2(copyRegistryInput(value));
  const profiles = indexProfiles(registry.profiles);
  const chains = buildChains(profiles);
  for (const chain of Object.values(chains)) requiredOwnersV2(chain);
  for (const binding of registry.bindings) {
    if (!Object.hasOwn(profiles, binding.profileId)) {
      throw new AgentProfilesError(
        `Binding names missing profile: ${binding.profileId}`,
      );
    }
  }
  return freezeProfileValue({
    registry,
    profiles,
    chains,
    packIdentities: { ...options.packIdentities },
  });
}

export class PreparedAgentProfileRegistryV2 {
  readonly #data: AgentProfileV2PreparedData;

  private constructor(data: AgentProfileV2PreparedData) {
    this.#data = data;
    Object.freeze(this);
  }

  static from(
    value: unknown,
    options: AgentProfileV2PreparationOptions = {},
  ): PreparedAgentProfileRegistryV2 {
    return new PreparedAgentProfileRegistryV2(prepareData(value, options));
  }

  get data(): AgentProfileV2PreparedData {
    return this.#data;
  }
}

export function prepareAgentProfileRegistryV2(
  value: unknown,
  options: AgentProfileV2PreparationOptions = {},
): PreparedAgentProfileRegistryV2 {
  return PreparedAgentProfileRegistryV2.from(value, options);
}

export function profileOriginV2(
  profileId: string,
  leafId: string,
  packIdentities: Readonly<Record<string, string>>,
  baseProfileIds: ReadonlySet<string>,
): AgentProfileV2Origin {
  const identity = packIdentities[profileId];
  return {
    profileId,
    kind: baseProfileIds.has(profileId) ? "base" : "profile",
    inherited: profileId !== leafId,
    ...(identity === undefined ? {} : { packIdentity: identity }),
  };
}
