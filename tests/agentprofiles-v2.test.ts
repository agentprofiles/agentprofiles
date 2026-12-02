import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  AgentProfilesError,
  parseAgentProfileRegistryV2Yaml,
  parseAgentProfileV2Yaml,
  parseAgentProfileYaml,
  validateAgentProfile,
  validateAgentProfileRegistryV2,
  validateAgentProfileV2,
  validateResolvedAgentProfileV2,
} from "../src/index.js";

const fixtures = fileURLToPath(new URL("../fixtures/v2/", import.meta.url));
const fixture = (name: string): string =>
  readFileSync(`${fixtures}${name}`, "utf8");

describe("v2 resource conformance", () => {
  for (const filename of readdirSync(`${fixtures}valid`)) {
    it(`accepts ${filename}`, () => {
      expect(
        parseAgentProfileV2Yaml(fixture(`valid/${filename}`)).apiVersion,
      ).toBe("agentprofiles.io/v2");
    });
  }

  for (const filename of readdirSync(`${fixtures}invalid`)) {
    it(`rejects ${filename}`, () => {
      expect(() =>
        parseAgentProfileV2Yaml(fixture(`invalid/${filename}`)),
      ).toThrow(AgentProfilesError);
    });
  }

  it("keeps v1 and v2 entry points separate", () => {
    const v2 = fixture("valid/minimal.yaml");
    expect(() => parseAgentProfileYaml(v2)).toThrow(AgentProfilesError);
    const v1 = v2.replace("agentprofiles.io/v2", "agentprofiles.io/v1");
    expect(() => parseAgentProfileV2Yaml(v1)).toThrow(AgentProfilesError);
    const original = {
      apiVersion: "agentprofiles.io/v1",
      kind: "AgentProfile",
      metadata: { namespace: "example", name: "unchanged" },
      spec: { common: {} },
    };
    expect(validateAgentProfile(original).apiVersion).toBe(
      "agentprofiles.io/v1",
    );
    expect(() => validateAgentProfileV2(original)).toThrow(AgentProfilesError);
  });

  it("retains false, zero, and unknown owner objects", () => {
    const value = {
      apiVersion: "agentprofiles.io/v2",
      kind: "AgentProfile",
      metadata: { namespace: "example", name: "opaque" },
      spec: {
        common: {
          behavior: {
            chat: {
              defaults: {
                generation: { temperature: 0 },
                tools: { parallelCalls: false },
              },
            },
          },
        },
        "example.com": { nested: { arbitrary: [false, 0, null] } },
      },
    };
    expect(validateAgentProfileV2(value)).toEqual(value);
  });

  it("preserves null only in a supported prompt slot", () => {
    const child = parseAgentProfileV2Yaml(
      fixture("valid/gpt-5-6-sol-no-friendly.yaml"),
    );
    expect(child.spec.common?.behavior?.chat).toEqual({
      prompt: { sectionReplacements: { interaction_style: null } },
    });
    expect(() =>
      validateAgentProfileV2({ ...child, spec: { common: null } }),
    ).toThrow(AgentProfilesError);
  });

  it("accepts authored child fragments while requiring resolved modes", () => {
    for (const name of [
      "realtime-child",
      "transcription-child",
      "empty-task-child",
    ]) {
      const child = parseAgentProfileV2Yaml(fixture(`valid/${name}.yaml`));
      expect(() => validateResolvedAgentProfileV2(child)).toThrow(
        AgentProfilesError,
      );
    }
  });

  it("exposes closed typed fields on authored children", () => {
    const child = parseAgentProfileV2Yaml(fixture("valid/realtime-child.yaml"));
    const realtime = child.spec.common?.behavior?.realtime;
    const voice: string | undefined = realtime?.voice;
    expect(voice).toBe("coral");
    // @ts-expect-error Portable fields are closed, so misspellings must fail typechecking.
    expect(realtime?.voic).toBeUndefined();
  });

  it("exposes the required mode after resolved validation", () => {
    const child = parseAgentProfileV2Yaml(fixture("valid/realtime-child.yaml"));
    const resolved = validateResolvedAgentProfileV2({
      ...child,
      spec: {
        common: {
          behavior: { realtime: { mode: "conversation", voice: "coral" } },
        },
      },
    });
    const realtime = resolved.spec.common?.behavior?.realtime;
    if (realtime) {
      const mode: "conversation" | "delegation" = realtime.mode;
      expect(mode).toBe("conversation");
    }
  });

  it("requires complete descriptor identity and pricing after inheritance", () => {
    const value = {
      apiVersion: "agentprofiles.io/v2",
      kind: "AgentProfile",
      metadata: { namespace: "example", name: "described-child" },
      extends: "example/base",
      spec: {
        common: { model: { displayName: "Example", pricing: { input: 0 } } },
      },
    };
    expect(validateAgentProfileV2(value)).toEqual(value);
    expect(() => validateResolvedAgentProfileV2(value)).toThrow(
      AgentProfilesError,
    );
    expect(
      validateResolvedAgentProfileV2(
        parseAgentProfileV2Yaml(fixture("valid/described-model.yaml")),
      ).spec.common?.model?.id,
    ).toBe("example/model");
  });

  it("rejects anchors and multiple documents with the shared YAML parser", () => {
    const source = fixture("valid/base.yaml");
    expect(() => parseAgentProfileV2Yaml(`${source}\n---\n${source}`)).toThrow(
      "Expected exactly one YAML document",
    );
    expect(() =>
      parseAgentProfileV2Yaml(
        source.replace("metadata:", "metadata: &identity"),
      ),
    ).toThrow("YAML anchors are not supported");
  });
});

describe("v2 registry shape", () => {
  const profile = parseAgentProfileV2Yaml(fixture("valid/minimal.yaml"));
  const registry = {
    schemaVersion: 2,
    profiles: [profile],
    bindings: [
      {
        selector: { classId: "coding" },
        appliesTo: { tasks: ["chat"] },
        profileId: "example/minimal",
      },
    ],
  };

  it("validates objects and parses registry documents", () => {
    expect(validateAgentProfileRegistryV2(registry)).toEqual(registry);
    expect(parseAgentProfileRegistryV2Yaml(JSON.stringify(registry))).toEqual(
      registry,
    );
  });

  it("rejects mixed resource versions and compound selector kinds", () => {
    expect(() =>
      validateAgentProfileRegistryV2({
        ...registry,
        profiles: [{ ...profile, apiVersion: "agentprofiles.io/v1" }],
      }),
    ).toThrow(AgentProfilesError);
    expect(() =>
      validateAgentProfileRegistryV2({
        ...registry,
        bindings: [
          {
            profileId: "example/minimal",
            selector: { classId: "coding", modelSizeClass: "small" },
          },
        ],
      }),
    ).toThrow(AgentProfilesError);
  });
});
