---
title: Resolving a v2 registry
description:
  Immutable preparation, deterministic selection, and portable inheritance.
---

# Resolving a v2 registry

The v2 resolver works on decoded resources. It prepares an immutable registry,
selects one applicable leaf, and resolves its portable fields. Native owner
sections remain ordered raw data for the owning adapter.

## Prepare once

Run `npm install agentprofiles` (v2 APIs require 0.2.0 or later). Save
[minimal.yaml](/examples/v2/minimal.yaml) and
[openai-tts.yaml](/examples/v2/openai-tts.yaml) in the working directory. Run
the snippets in order in one Node.js ES module.

```js
import { readFileSync } from "node:fs";
import {
  parseAgentProfileV2Yaml,
  prepareAgentProfileRegistryV2,
  resolveAgentProfileV2,
} from "agentprofiles";

const profiles = ["minimal.yaml", "openai-tts.yaml"].map((file) =>
  parseAgentProfileV2Yaml(readFileSync(file, "utf8")),
);
const prepared = prepareAgentProfileRegistryV2({
  schemaVersion: 2,
  profiles,
  bindings: [
    {
      selector: { canonicalModelId: "gpt-4o-mini-tts" },
      profileId: "openclaw/openai-tts",
    },
  ],
});
```

Preparation validates the registry and rejects duplicate IDs, missing parents,
missing binding targets, cycles, and ancestry longer than 32 resources. It
accumulates required owners by namespace. Conflicting versions are errors. A
selected chain with a missing required section fails after selection, before
handoff. An abstract parent may leave that section for a child to supply.

Preparation copies the input and freezes the complete snapshot. Later caller
mutations cannot alter that snapshot. It rejects non-JSON and cyclic data.
Unknown owner fields remain opaque. The core does not validate their contracts.

The host can pass `{ packIdentities }` as the second argument to preparation,
mapping profile IDs to verified pack identities. Omitted identities remain
unknown. Preparation reads no files and fetches no remote content.

## Select with existing facts

```js
const result = resolveAgentProfileV2(
  prepared,
  {
    providerId: "openai",
    canonicalModelId: "gpt-4o-mini-tts",
    wireModelId: "gpt-4o-mini-tts",
    task: "speech-synthesis",
  },
  { fallbackProfileId: "example/minimal" },
);
console.log(result.profileId, result.common?.behavior?.synthesis?.voice);
```

This prints `openclaw/openai-tts coral`. Change only the task to `chat` and the
speech profile no longer applies. The resolver selects `example/minimal`, which
supplies no voice. The host chooses the baseline with `fallbackProfileId`. Other
profiles inherit its fields only if their ancestry includes it.

The host supplies already selected context. The resolver never derives that
context from profile descriptors. Wire model IDs retain the provider's existing
normalization. The resolver does not lowercase, strip prefixes, or create
aliases. Canonical-model selectors compare separate canonical identity facts.

Missing facts are unknown. `classes: []` means a known empty set. Diagnostics
preserve that distinction. A binding whose selector or ancestry cannot match is
excluded before tier selection.

Automatic tiers are artifact, canonical model, declared class/provider family,
trusted size, and baseline. The first eligible tier wins. More than one eligible
binding in that tier is an error, even when one prefix is longer. Only the
selected leaf's explicit ancestry contributes behavior.

For an explicit choice, the host first resolves configuration precedence. It can
then name the profile directly, bypassing automatic bindings.

```js
resolveAgentProfileV2(prepared, result.context, {
  fallbackProfileId: "example/minimal",
  explicit: {
    profileId: "openclaw/openai-tts",
    source: "agent-explicit",
  },
});
```

With the original speech context this succeeds. With `chat` it throws. The named
profile must exist, and the context must satisfy its constraints and those of
every parent. The same rule applies to a `defaults-explicit` choice.

## Merge portable fields

The resolver applies the
[v2 field rules](./specification-v2.md#inheritance-and-provenance). Only
declared settings objects merge by field. Scalars and lists replace. Prompt
sources, compaction strategies, response formats, and complete audio format
tuples replace as units. Changing a mode replaces that complete block. An empty
child settings object inherits existing fields.

Named prompt replacements merge by section name, replacing each complete source.
Null remains explicit suppression in permitted fields. Strings retain their
loaded bytes. Native rendering and its existing normalization happen later.

A replacement context-window list does not retain a default from the old list.
An explicit default absent from the resolved list is an error. The
resolved-value schema checks complete task modes, descriptor identities, and
pricing units after inheritance.

## Inspect the result

The result contains:

| Field            | Meaning                                                                       |
| ---------------- | ----------------------------------------------------------------------------- |
| `profileId`      | Selected leaf                                                                 |
| `context`        | Immutable copy of declared selection facts                                    |
| `selection`      | Explicit source or automatic tier and matching binding                        |
| `ancestry`       | Root-first profile IDs and known pack identities                              |
| `common`         | Validated, resolved portable fields                                           |
| `origins`        | Source profile, base/profile origin, inheritance, and pack identity per field |
| `requiredOwners` | Cumulative namespace/version obligations                                      |
| `ownerSections`  | Ordered raw sections with their source origin                                 |
| `diagnostics`    | Reasons automatic bindings were excluded                                      |

Origin paths are relative to `common`, for example
`/behavior/chat/defaults/generation/temperature`. Atomic values have one origin
for the complete value. Base classification comes from `baseProfileIds`, or the
fallback profile when that option is omitted. Explicitly writing the same value
in a child records the child's authored origin.

The result and its nested values are frozen. The original caller's data is not
frozen. Owner adapters receive raw sections and their base/profile origins so
materialized defaults do not masquerade as explicit configuration.

## Finish at the host boundary

The host must load bounded pack-local files against their declaring roots and
preserve their source identity. A file reference is not a resolved text source
merely because portable inheritance succeeded.

After selection, the host validates each required owner contract and version. It
checks task requirements against authoritative route/runtime capabilities.
Ignored optional sections provide neither settings nor capability support. An
unmet requirement fails execution. The host must not select a weaker profile or
another account, endpoint, model, or runtime to escape it.

Then the owning adapters apply native field semantics and preserve their
existing clamping, omission, errors, and lifecycle. This library does not merge
native owner fields or execute a provider request. Complete runtime and
rendered-prompt parity remain separate integration requirements.

## Installed-package qualification

After the existing checks and build, CI runs `npm run test:package`. This packs
and installs the package into a temporary consumer, checks the installed types
and schema files, and exercises v1 isolation, v2 resolution, and owner
provenance in Node and the pinned OpenClaw Bun runtime. The proof records both
the PR head and the checked-out tree, which can be a GitHub merge commit. It
compares the library source, schemas, build and npm configuration, dependency
manifests, README, and license with the PR head before packing. The proof lists
the exact paths checked; this is input equality, not a claim of byte-identical
archives from separate builds. CI retains the archive and its integrity proof
for one day for integration testing. This does not publish a package or
establish runtime-adapter support.

Schema exports use the structural `AgentProfileJsonSchema` type. Their `$id` and
`$schema` values are strings; other schema keywords are JSON values. This avoids
invalid ambient value initializers in the bundled TypeScript declarations. The
JSON schema files and the v1 resource/parser types are unchanged.
