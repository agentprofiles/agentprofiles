import { describe, expect, it } from "vitest";

import {
  AgentProfilesError,
  prepareAgentProfileRegistryV2,
  resolveAgentProfileV2,
} from "../src/index.js";
import type {
  AgentProfileV2Binding,
  AgentProfileV2Common,
  AgentProfileV2Context,
  AgentProfileV2Resource,
} from "../src/index.js";

const context: AgentProfileV2Context = {
  providerId: "example",
  canonicalModelId: "canonical/model",
  wireModelId: "vendor/Model-1",
  artifactDigest: "sha256:abcd",
  familyId: "family",
  modelSizeClass: "small",
  classes: ["coding"],
  runtime: "embedded",
  task: "chat",
};

function profile(
  name: string,
  common?: AgentProfileV2Common,
  parent?: string,
): AgentProfileV2Resource {
  return {
    apiVersion: "agentprofiles.io/v2",
    kind: "AgentProfile",
    metadata: { namespace: "example", name },
    ...(parent ? { extends: `example/${parent}` } : {}),
    spec: common ? { common } : {},
  };
}

function registry(
  profiles: readonly AgentProfileV2Resource[],
  bindings: readonly AgentProfileV2Binding[] = [],
) {
  return prepareAgentProfileRegistryV2({
    schemaVersion: 2,
    profiles,
    bindings,
  });
}

const fallback = { fallbackProfileId: "example/base" };

function explicit(profiles: readonly AgentProfileV2Resource[]) {
  return resolveAgentProfileV2(registry(profiles), context, {
    ...fallback,
    explicit: { profileId: "example/child", source: "agent-explicit" },
  });
}

function contextDefault(
  profiles: readonly AgentProfileV2Resource[],
): string | undefined {
  return explicit(profiles).common?.model?.limits?.defaultContextWindow;
}

describe("v2 registry preparation", () => {
  it("rejects duplicate IDs, missing parents, cycles, and missing binding targets", () => {
    const base = profile("base");
    expect(() => registry([base, base])).toThrow("Duplicate profile");
    expect(() => registry([profile("child", undefined, "missing")])).toThrow(
      "Missing parent",
    );
    expect(() =>
      registry([
        profile("base", undefined, "child"),
        profile("child", undefined, "base"),
      ]),
    ).toThrow("cycle");
    expect(() =>
      registry(
        [base],
        [{ selector: { classId: "coding" }, profileId: "example/missing" }],
      ),
    ).toThrow("missing profile");
  });

  it("publishes an immutable copy without freezing or retaining caller data", () => {
    const input = {
      schemaVersion: 2,
      profiles: [profile("base")],
      bindings: [],
    };
    const prepared = prepareAgentProfileRegistryV2(input);
    input.profiles.push(profile("later"));
    expect(Object.keys(prepared.data.profiles)).toEqual(["example/base"]);
    expect(Object.isFrozen(input)).toBe(false);
    expect(Object.isFrozen(prepared.data.registry.profiles)).toBe(true);
    expect(
      Reflect.set(prepared.data.profiles, "example/new", profile("new")),
    ).toBe(false);
  });

  it("rejects an ancestry deeper than the declared limit", () => {
    const chain = Array.from({ length: 33 }, (_, index) =>
      profile(
        `p-${String(index)}`,
        undefined,
        index === 0 ? undefined : `p-${String(index - 1)}`,
      ),
    );
    expect(() => registry(chain)).toThrow("exceeds 32");
  });

  it("rejects cyclic and non-JSON owner data", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic["self"] = cyclic;
    const base = profile("base");
    expect(() =>
      registry([{ ...base, spec: { "example.com": cyclic } }]),
    ).toThrow("acyclic");
    expect(() =>
      registry([{ ...base, spec: { "example.com": { value: undefined } } }]),
    ).toThrow("JSON");
    expect(() =>
      registry([{ ...base, spec: { "example.com": { value: new Date(0) } } }]),
    ).toThrow("plain JSON");
  });

  it("prepares owner data with arrays too large to spread into a call", () => {
    const large = Array.from({ length: 1_000_000 }, () => 1);
    const prepared = registry([
      { ...profile("base"), spec: { "example.com": { values: large } } },
    ]);
    const section = prepared.data.profiles["example/base"]?.spec["example.com"];
    const values = (section as { values: readonly number[] }).values;
    expect(values).toHaveLength(large.length);
    expect(values).not.toBe(large);
    expect(Object.isFrozen(values)).toBe(true);
  });

  it("accumulates required owners and rejects conflicts or missing sections", () => {
    const base = {
      ...profile("base"),
      requiredOwners: [{ namespace: "example.com", schemaVersion: 1 }],
      spec: { "example.com": { native: { value: 8 } } },
    };
    const child = {
      ...profile("child", undefined, "base"),
      requiredOwners: [{ namespace: "provider.example", schemaVersion: 2 }],
      spec: { "provider.example": { value: 5 } },
    };
    const result = explicit([base, child]);
    expect(result.requiredOwners).toEqual([
      ...base.requiredOwners,
      ...child.requiredOwners,
    ]);
    expect(result.ownerSections.map((value) => value.value)).toEqual([
      base.spec["example.com"],
      child.spec["provider.example"],
    ]);
    expect(result.ownerSections.map((section) => section.origin.kind)).toEqual([
      "base",
      "profile",
    ]);
    expect(() =>
      registry([
        base,
        {
          ...child,
          requiredOwners: [{ namespace: "example.com", schemaVersion: 2 }],
        },
      ]),
    ).toThrow("Conflicting");
    expect(() =>
      resolveAgentProfileV2(
        registry([{ ...profile("base"), requiredOwners: base.requiredOwners }]),
        context,
        fallback,
      ),
    ).toThrow("Missing required owner");
    expect(
      explicit([
        base,
        {
          ...child,
          requiredOwners: [...base.requiredOwners, ...child.requiredOwners],
        },
      ]).requiredOwners,
    ).toEqual(result.requiredOwners);
  });

  it("allows an abstract parent to require a section supplied by its child", () => {
    const base = {
      ...profile("base"),
      requiredOwners: [{ namespace: "example.com", schemaVersion: 1 }],
    };
    const child = {
      ...profile("child", undefined, "base"),
      spec: { "example.com": {} },
    };
    expect(explicit([base, child]).requiredOwners).toEqual(base.requiredOwners);
  });
});

describe("v2 selection", () => {
  const profiles = ["base", "artifact", "model", "class", "size"].map((name) =>
    profile(name),
  );
  const classBinding: AgentProfileV2Binding = {
    selector: { classId: "coding" },
    profileId: "example/class",
  };
  const modelBinding: AgentProfileV2Binding = {
    selector: { canonicalModelId: "canonical/model" },
    profileId: "example/model",
  };
  const bindings: AgentProfileV2Binding[] = [
    { selector: { modelSizeClass: "small" }, profileId: "example/size" },
    classBinding,
    modelBinding,
    {
      selector: { artifactDigest: "sha256:abcd" },
      profileId: "example/artifact",
    },
  ];

  it("uses artifact, exact model, class, size, then baseline without overlays", () => {
    const prepared = registry(profiles, bindings);
    const withoutArtifact = { ...context };
    delete withoutArtifact.artifactDigest;
    const variants: [AgentProfileV2Context, string][] = [
      [context, "artifact"],
      [withoutArtifact, "model"],
      [
        { providerId: "example", classes: ["coding"], modelSizeClass: "small" },
        "class",
      ],
      [{ modelSizeClass: "small" }, "size"],
      [{}, "base"],
    ];
    for (const [facts, name] of variants) {
      expect(resolveAgentProfileV2(prepared, facts, fallback).profileId).toBe(
        `example/${name}`,
      );
    }
    expect(
      resolveAgentProfileV2(
        prepared,
        {
          artifactDigest: "sha256:ffff",
          canonicalModelId: "different",
          classes: [],
          modelSizeClass: "large",
        },
        fallback,
      ).profileId,
    ).toBe("example/base");
  });

  it("filters binding and ancestor applicability before tier ambiguity", () => {
    const other = { ...profile("other"), appliesTo: { runtimes: ["other"] } };
    const child = profile("child", undefined, "other");
    const prepared = registry(
      [...profiles, other, child],
      [
        modelBinding,
        {
          selector: { canonicalModelId: "canonical/model" },
          profileId: "example/child",
        },
        {
          selector: { canonicalModelId: "canonical/model" },
          profileId: "example/class",
          appliesTo: { providers: ["other"] },
        },
      ],
    );
    const result = resolveAgentProfileV2(prepared, context, fallback);
    expect(result.profileId).toBe("example/model");
    expect(result.diagnostics).toHaveLength(2);
    expect(() =>
      resolveAgentProfileV2(prepared, context, {
        ...fallback,
        explicit: { profileId: "example/child", source: "defaults-explicit" },
      }),
    ).toThrow("does not apply");
  });

  it("rejects equal-tier class/family ambiguity instead of using declaration order", () => {
    const prepared = registry(profiles, [
      classBinding,
      {
        selector: { providerId: "example", canonicalModelFamilyId: "family" },
        profileId: "example/model",
      },
    ]);
    expect(() => resolveAgentProfileV2(prepared, context, fallback)).toThrow(
      "Ambiguous",
    );
  });

  it("does not use the longest matching prefix to break a tie", () => {
    const short = {
      ...profile("short"),
      appliesTo: { modelIds: [{ prefix: "vendor/" }] },
    };
    const long = {
      ...profile("long"),
      appliesTo: { modelIds: [{ prefix: "vendor/Model-" }] },
    };
    const prepared = registry(
      [profile("base"), short, long],
      [
        { selector: { classId: "coding" }, profileId: "example/short" },
        { selector: { classId: "coding" }, profileId: "example/long" },
      ],
    );
    expect(() => resolveAgentProfileV2(prepared, context, fallback)).toThrow(
      "Ambiguous",
    );
  });

  it("matches the wire model exactly without case or prefix normalization", () => {
    const leaf = {
      ...profile("model"),
      appliesTo: { modelIds: [{ exact: "vendor/Model-1" }] },
    };
    const prepared = registry([profile("base"), leaf], [modelBinding]);
    expect(resolveAgentProfileV2(prepared, context, fallback).profileId).toBe(
      "example/model",
    );
    const changed = resolveAgentProfileV2(
      prepared,
      { ...context, wireModelId: "Model-1" },
      fallback,
    );
    expect(changed.profileId).toBe("example/base");
    expect(
      resolveAgentProfileV2(
        prepared,
        { ...context, wireModelId: "vendor/model-1" },
        fallback,
      ).profileId,
    ).toBe("example/base");
  });

  it("keeps unknown facts distinct from known empty classes", () => {
    const prepared = registry(profiles, [classBinding]);
    expect(
      resolveAgentProfileV2(prepared, {}, fallback).diagnostics[0]?.reason,
    ).toBe("missing:classes");
    expect(
      resolveAgentProfileV2(prepared, { classes: [] }, fallback).diagnostics[0]
        ?.reason,
    ).toBe("mismatch:classes");
    expect(() =>
      resolveAgentProfileV2(
        prepared,
        {},
        {
          ...fallback,
          explicit: { profileId: "example/missing", source: "agent-explicit" },
        },
      ),
    ).toThrow("Unknown profile");
  });

  it("treats Object.prototype member names as unknown profile IDs", () => {
    const prepared = registry([profile("base")]);
    for (const id of [
      "constructor",
      "toString",
      "hasOwnProperty",
      "__proto__",
    ]) {
      const explicitId = () =>
        resolveAgentProfileV2(prepared, context, {
          ...fallback,
          explicit: { profileId: id, source: "agent-explicit" },
        });
      const fallbackId = () =>
        resolveAgentProfileV2(prepared, {}, { fallbackProfileId: id });
      for (const select of [explicitId, fallbackId]) {
        expect(select).toThrow(AgentProfilesError);
        expect(select).toThrow(`Unknown profile: ${id}`);
      }
    }
  });

  it("errors when even the baseline has unknown applicability", () => {
    const base = { ...profile("base"), appliesTo: { runtimes: ["embedded"] } };
    expect(() => resolveAgentProfileV2(registry([base]), {}, fallback)).toThrow(
      "Baseline profile does not apply",
    );
  });

  it("requires known matching facts across all applicability dimensions", () => {
    const scoped = {
      ...profile("model"),
      appliesTo: {
        providers: ["example"],
        runtimes: ["embedded"],
        tasks: ["chat"] as const,
        families: ["family"],
        sizeClasses: ["small"] as const,
        classes: ["coding"],
      },
    };
    const prepared = registry([profile("base"), scoped], [modelBinding]);
    expect(resolveAgentProfileV2(prepared, context, fallback).profileId).toBe(
      "example/model",
    );
    const noClasses = { ...context };
    delete noClasses.classes;
    expect(
      resolveAgentProfileV2(prepared, noClasses, fallback).diagnostics[0]
        ?.reason,
    ).toContain("missing:classes");
    expect(
      resolveAgentProfileV2(prepared, { ...context, classes: [] }, fallback)
        .profileId,
    ).toBe("example/base");
    const wireOnly = {
      ...profile("model"),
      appliesTo: { modelIds: [{ exact: "Model" }] },
    };
    expect(() =>
      resolveAgentProfileV2(
        registry([wireOnly]),
        {},
        { fallbackProfileId: "example/model" },
      ),
    ).toThrow("Baseline profile does not apply");
    const familyOnly = registry(
      [profile("base"), profile("model")],
      [
        {
          selector: { providerId: "example", canonicalModelFamilyId: "family" },
          profileId: "example/model",
        },
      ],
    );
    expect(
      resolveAgentProfileV2(familyOnly, {}, fallback).diagnostics[0]?.reason,
    ).toBe("missing:providerId");
  });
});

describe("v2 common materialization", () => {
  it("completes an inherited mode without discarding earlier partial fields", () => {
    const base = profile("base", {
      behavior: { realtime: { voice: "shared" } },
      model: {
        id: "described",
        reasoning: { mode: "effort", levels: ["low"] },
      },
    });
    const child = profile(
      "child",
      {
        behavior: { realtime: { mode: "conversation" } },
        model: { reasoning: { mode: "budget" } },
      },
      "base",
    );
    const result = explicit([base, child]);
    expect(result.common?.behavior?.realtime).toEqual({
      voice: "shared",
      mode: "conversation",
    });
    expect(result.common?.model?.reasoning).toEqual({
      mode: "budget",
      levels: ["low"],
    });
  });

  it("does not attribute an empty settings object as an authored field", () => {
    expect(
      explicit([profile("base", {}), profile("child", {}, "base")]).origins,
    ).toEqual({});
  });

  it("inherits same-mode task fragments and replaces changed task modes", () => {
    const base = profile("base", {
      behavior: {
        realtime: { mode: "conversation", voice: "old" },
        transcription: { mode: "batch", language: "en" },
      },
    });
    const child = profile(
      "child",
      {
        behavior: {
          realtime: { voice: "new" },
          transcription: { mode: "streaming" },
        },
      },
      "base",
    );
    const result = explicit([base, child]);
    expect(result.common?.behavior?.realtime).toEqual({
      mode: "conversation",
      voice: "new",
    });
    expect(result.common?.behavior?.transcription).toEqual({
      mode: "streaming",
    });
  });

  it("preserves zero/false/base origin and replaces whole lists and prompt sources", () => {
    const base = profile("base", {
      behavior: {
        chat: {
          defaults: {
            generation: { temperature: 0, stop: ["old"] },
            tools: { parallelCalls: false },
          },
          prompt: {
            instructions: { file: { path: "./base.md" } },
            sectionReplacements: { interaction_style: { text: "friendly" } },
          },
        },
      },
    });
    const child = profile(
      "child",
      {
        behavior: {
          chat: {
            defaults: { generation: { stop: [] } },
            prompt: { sectionReplacements: { interaction_style: null } },
          },
        },
      },
      "base",
    );
    const result = explicit([base, child]);
    expect(result.common?.behavior?.chat?.defaults).toEqual({
      generation: { temperature: 0, stop: [] },
      tools: { parallelCalls: false },
    });
    expect(result.common?.behavior?.chat?.prompt).toEqual({
      instructions: { file: { path: "./base.md" } },
      sectionReplacements: { interaction_style: null },
    });
    expect(
      result.origins["/behavior/chat/defaults/generation/temperature"],
    ).toMatchObject({
      profileId: "example/base",
      kind: "base",
      inherited: true,
    });
    expect(
      result.origins["/behavior/chat/defaults/generation/stop"],
    ).toMatchObject({
      profileId: "example/child",
      kind: "profile",
      inherited: false,
    });
  });

  it("replaces compaction and response-format choices as complete units", () => {
    const base = profile("base", {
      behavior: {
        chat: {
          compaction: {
            mode: "summary",
            instructions: "summarize",
            trigger: { metric: "input-tokens", tokens: 100 },
          },
          defaults: {
            generation: {
              responseFormat: {
                type: "json-schema",
                schema: { type: "object" },
                strict: true,
              },
            },
          },
        },
      },
    });
    const child = profile(
      "child",
      {
        behavior: {
          chat: {
            compaction: { mode: "native" },
            defaults: { generation: { responseFormat: { type: "text" } } },
          },
        },
      },
      "base",
    );
    const result = explicit([base, child]);
    const chat = result.common?.behavior?.chat;
    expect(chat?.compaction).toEqual({
      mode: "native",
    });
    expect(chat?.defaults?.generation?.responseFormat).toEqual({
      type: "text",
    });
  });

  it("does not leak an inherited context default into replaced options", () => {
    const base = profile("base", {
      model: {
        id: "described",
        limits: {
          contextWindows: [{ id: "a", tokens: 100 }],
          defaultContextWindow: "a",
        },
      },
    });
    const child = profile(
      "child",
      { model: { limits: { contextWindows: [{ id: "b", tokens: 200 }] } } },
      "base",
    );
    expect(contextDefault([base, child])).toBeUndefined();
    expect(() =>
      explicit([
        base,
        profile(
          "child",
          { model: { limits: { defaultContextWindow: "missing" } } },
          "base",
        ),
      ]),
    ).toThrow("absent from");
    expect(
      contextDefault([
        base,
        profile(
          "child",
          { model: { limits: { maxOutputTokens: 50 } } },
          "base",
        ),
      ]),
    ).toBe("a");
    expect(
      contextDefault([
        base,
        profile(
          "child",
          {
            model: {
              limits: {
                contextWindows: [{ id: "b", tokens: 200 }],
                defaultContextWindow: "b",
              },
            },
          },
          "base",
        ),
      ]),
    ).toBe("b");
  });

  it("retains selected requirements for host checks instead of selecting a weaker profile", () => {
    const base = profile("base");
    const child = profile("child", {
      behavior: {
        chat: { requirements: { capabilities: ["example.required"] } },
      },
    });
    const prepared = registry(
      [base, child],
      [{ selector: { classId: "coding" }, profileId: "example/child" }],
    );
    const result = resolveAgentProfileV2(prepared, context, fallback);
    expect(result.profileId).toBe("example/child");
    expect(result.common?.behavior?.chat?.requirements?.capabilities).toEqual([
      "example.required",
    ]);
    expect(Object.isFrozen(result.common?.behavior?.chat)).toBe(true);
    expect(Object.isFrozen(result.context.classes)).toBe(true);
  });

  it("keeps inherited file provenance and copies context without unrelated properties", () => {
    const base = profile("base", {
      behavior: {
        chat: { prompt: { instructions: { file: { path: "./prompt.md" } } } },
      },
    });
    const child = profile("child", {}, "base");
    const prepared = prepareAgentProfileRegistryV2(
      { schemaVersion: 2, profiles: [base, child], bindings: [] },
      { packIdentities: { "example/base": "sha256:abcd" } },
    );
    const withExtra = { ...context, unrelated: "not a resolution fact" };
    const result = resolveAgentProfileV2(prepared, withExtra, {
      ...fallback,
      explicit: { profileId: "example/child", source: "agent-explicit" },
    });
    expect(result.origins["/behavior/chat/prompt/instructions"]).toMatchObject({
      packIdentity: "sha256:abcd",
      inherited: true,
    });
    expect(result.context).not.toHaveProperty("unrelated");
  });

  it("never uses informational descriptors to change selected identity", () => {
    const base = profile("base");
    const child = profile("child", {
      model: { id: "different/model" },
      provider: { id: "different" },
    });
    const prepared = registry(
      [base, child],
      [
        {
          selector: { canonicalModelId: "canonical/model" },
          profileId: "example/child",
        },
      ],
    );
    const result = resolveAgentProfileV2(prepared, context, fallback);
    expect(result.profileId).toBe("example/child");
    expect(result.context).toEqual(context);
    expect(result.common?.model?.id).toBe("different/model");
  });
});
