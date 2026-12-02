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
