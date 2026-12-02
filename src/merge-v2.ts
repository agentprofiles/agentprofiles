import { AgentProfilesError } from "./errors.js";
import { profileIdV2, profileOriginV2 } from "./prepare-v2.js";
import type { AgentProfileV2Origin } from "./resolve-v2-types.js";
import type {
  AgentProfileV2Common,
  AgentProfileV2Resource,
} from "./types-v2.js";
import { agentProfileV2Schema } from "./validate.js";

type SchemaNode = Readonly<{
  $ref?: string;
  type?: string;
  required?: readonly string[];
  properties?: Readonly<Record<string, SchemaNode>>;
}>;

type MergeState = {
  origins: Record<string, AgentProfileV2Origin>;
  origin: AgentProfileV2Origin;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function mergeablePaths(): ReadonlySet<string> {
  const definitions = agentProfileV2Schema["$defs"] as unknown as Record<
    string,
    SchemaNode
  >;
  const paths = new Set<string>(["/behavior/chat/prompt/sectionReplacements"]);
  const visit = (input: SchemaNode, path: string): void => {
    const node = input.$ref
      ? definitions[input.$ref.slice("#/$defs/".length)]
      : input;
    if (
      !node ||
      node.type !== "object" ||
      !node.properties ||
      node.required?.length
    )
      return;
    paths.add(path);
    for (const [key, child] of Object.entries(node.properties))
      visit(child, `${path}/${key}`);
  };
  const common = definitions["common"];
  if (!common) throw new AgentProfilesError("Missing common schema definition");
  visit(common, "");
  return paths;
}

const MERGEABLE_PATHS = mergeablePaths();

function eraseOrigins(state: MergeState, path: string): void {
  for (const key of Object.keys(state.origins)) {
    if (key === path || key.startsWith(`${path}/`))
      Reflect.deleteProperty(state.origins, key);
  }
}

function recordOrigins(state: MergeState, path: string, value: unknown): void {
  if (isRecord(value) && MERGEABLE_PATHS.has(path)) {
    for (const [key, child] of Object.entries(value))
      recordOrigins(state, `${path}/${key}`, child);
    return;
  }
  state.origins[path] = state.origin;
}

const MODE_CHOICES = new Set([
  "/behavior/transcription",
  "/behavior/realtime",
  "/behavior/transcription/segmentation",
  "/behavior/realtime/turnDetection",
]);

function modeChanged(
  previous: Record<string, unknown>,
  next: Record<string, unknown>,
  path: string,
): boolean {
  return (
    MODE_CHOICES.has(path) &&
    Object.hasOwn(previous, "mode") &&
    Object.hasOwn(next, "mode") &&
    previous["mode"] !== next["mode"]
  );
}

function mergeObjects(
  previous: Record<string, unknown>,
  next: Record<string, unknown>,
  path: string,
  state: MergeState,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...previous };
  if (Object.keys(next).length > 0) Reflect.deleteProperty(state.origins, path);
  if (
    path === "/model/limits" &&
    Object.hasOwn(next, "contextWindows") &&
    !Object.hasOwn(next, "defaultContextWindow")
  ) {
    delete result["defaultContextWindow"];
    eraseOrigins(state, `${path}/defaultContextWindow`);
  }
  for (const [key, child] of Object.entries(next)) {
    result[key] = mergeValue(result[key], child, `${path}/${key}`, state);
  }
  return result;
}

function mergeValue(
  previous: unknown,
  next: unknown,
  path: string,
  state: MergeState,
): unknown {
  if (
    MERGEABLE_PATHS.has(path) &&
    isRecord(previous) &&
    isRecord(next) &&
    !modeChanged(previous, next, path)
  ) {
    return mergeObjects(previous, next, path, state);
  }
  eraseOrigins(state, path);
  const result: unknown = structuredClone(next);
  recordOrigins(state, path, result);
  return result;
}

function validateContextWindows(
  common: AgentProfileV2Common | undefined,
): void {
  const limits = common?.model?.limits;
  const selected = limits?.defaultContextWindow;
  if (
    selected !== undefined &&
    !limits?.contextWindows?.some((window) => window.id === selected)
  ) {
    throw new AgentProfilesError(
      "Default context window is absent from the resolved options",
    );
  }
}

export function mergeAgentProfileV2Common(
  chain: readonly AgentProfileV2Resource[],
  packIdentities: Readonly<Record<string, string>>,
  baseProfileIds: ReadonlySet<string>,
): Readonly<{
  common?: AgentProfileV2Common;
  origins: Readonly<Record<string, AgentProfileV2Origin>>;
}> {
  let common: AgentProfileV2Common | undefined;
  const origins: Record<string, AgentProfileV2Origin> = {};
  const leaf = chain.at(-1);
  if (!leaf)
    throw new AgentProfilesError("Cannot resolve an empty profile ancestry");
  for (const profile of chain) {
    if (profile.spec.common === undefined) continue;
    const id = profileIdV2(profile);
    const origin = profileOriginV2(
      id,
      profileIdV2(leaf),
      packIdentities,
      baseProfileIds,
    );
    common = mergeValue(common, profile.spec.common, "", {
      origins,
      origin,
    }) as AgentProfileV2Common;
  }
  validateContextWindows(common);
  return { ...(common === undefined ? {} : { common }), origins };
}
