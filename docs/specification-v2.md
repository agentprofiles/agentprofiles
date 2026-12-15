---
title: Agent Profiles v2
description: Task-specific profile contract alongside unchanged v1.
---

# Agent Profiles v2

Version 2 describes model and provider behavior for a model, route, runtime, and
task that the host already selected. It adds task-specific settings, complete
prompt contributions, applicability, and required-owner declarations. The
[v1 specification](./specification.md) and its resource meaning remain
unchanged.

This reference implementation follows the accepted contract in
[OpenClaw RFC 0067](https://github.com/openclaw/rfcs/pull/18). It parses and
validates v2 documents and resolves decoded registries. See
[registry resolution](./resolution-v2.md) for immutable preparation, selection,
and portable inheritance. It does not load filesystem packs, check live
capabilities, or execute native adapters. A valid resource is not proof of
runtime support.

## Versions and entry points

| Contract        | v1                              | v2                                |
| --------------- | ------------------------------- | --------------------------------- |
| Resource        | `agentprofiles.io/v1`           | `agentprofiles.io/v2`             |
| Registry        | `schemaVersion: 1`              | `schemaVersion: 2`                |
| Resource parser | `parseAgentProfileYaml`         | `parseAgentProfileV2Yaml`         |
| Registry parser | `parseAgentProfileRegistryYaml` | `parseAgentProfileRegistryV2Yaml` |

The [`agentprofiles` npm package](https://www.npmjs.com/package/agentprofiles)
exports both APIs from version 0.2.0 onward. Each parser accepts only its own
format version. Choose the parser by `apiVersion` or registry `schemaVersion`.

```ts
import { parseAgentProfileV2Yaml } from "agentprofiles";

const profile = parseAgentProfileV2Yaml(`
apiVersion: agentprofiles.io/v2
kind: AgentProfile
metadata:
  namespace: example
  name: concise-chat
appliesTo:
  tasks: [chat]
spec:
  common:
    behavior:
      chat:
        defaults:
          generation:
            verbosity: low
`);
```

## Resource and pack

Each pack contains one `profile.yaml`. Optional `extends` names one fully
qualified `namespace/name` parent. The host loads the resources into a registry
and resolves file references before requests. Inherited files stay relative to
the pack that declared them. The library follows parent IDs in that registry and
preserves file references during inheritance.

The resource allows these fields:

| Field            | Required | Meaning                                                     |
| ---------------- | -------- | ----------------------------------------------------------- |
| `apiVersion`     | Yes      | Exactly `agentprofiles.io/v2`                               |
| `kind`           | Yes      | Exactly `AgentProfile`                                      |
| `metadata`       | Yes      | Namespace, name, and optional source attributions           |
| `extends`        | No       | One fully qualified parent ID                               |
| `appliesTo`      | No       | Constraints on already selected execution context           |
| `requiredOwners` | No       | Owner namespaces and contract versions needed for execution |
| `spec`           | Yes      | Optional common fields and opaque domain objects            |

Metadata source entries contain `uri` and `revision`. They document provenance.
They are not instructions to download content during a request.

Names follow the same lowercase name grammar as v1. The profile ID is
`metadata.namespace/metadata.name`. YAML permits one JSON-compatible document.
Duplicate keys, anchors, aliases, and custom tags are invalid. Unknown core
fields fail validation.

## Authored fragments and resolved values

Authored fields can inherit from a parent. A child may contain only
`realtime: { voice: coral }`, `transcription: { language: en }`, or an empty
task object. The authored parser validates supplied fields without requiring a
mode that an ancestor may provide. Model/provider descriptors and pricing fields
also permit partial authored overrides.

After inheritance, `validateResolvedAgentProfileV2` checks the complete portable
shape. A present realtime/transcription block requires its mode. Present model
and provider descriptors require their IDs. Present pricing requires currency
and token units. Segmentation and turn detection require their mode. This
validator checks a materialized value. It does not perform inheritance.

Atomic choices remain complete even in authored data: prompt sources, compaction
strategies, audio format tuples, and response formats cannot be partial
fragments. Changing those choices replaces the complete value.

Portable TypeScript types name their fields and distinguish authored optional
modes from resolved required modes. Only opaque owner sections and embedded JSON
Schema payloads use open JSON object types.

## Common behavior and descriptors

`spec.common` is optional. It contains optional `model`, `provider`, and
`behavior` objects. Descriptors are informational. They never choose a route,
grant capabilities, or override the host's authoritative catalogue.

`model` describes identity, revision, parameter counts, inputs, limits,
reasoning metadata, and prices. A price of zero differs from an omitted price.
`provider` describes its ID, wire model ID, protocol, endpoint, and
capabilities. Missing facts stay unknown. Never infer trusted model size from a
name.

| Task block               | Purpose                                                                 |
| ------------------------ | ----------------------------------------------------------------------- |
| `behavior.chat`          | Generation/reasoning preferences, tool interaction, prompts, compaction |
| `behavior.decision`      | Typed decision reasoning preference and requirements                    |
| `behavior.synthesis`     | Voice, speed, delivery instructions, language, output format            |
| `behavior.transcription` | Batch/streaming mode, language, recognition hint, audio, segmentation   |
| `behavior.realtime`      | Conversation/delegation mode, voice, audio, turn handling               |

`appliesTo.tasks` filters selection. Use `speech-synthesis` for
`behavior.synthesis`. The other four task names match their block names.
Omitting `appliesTo.tasks` adds no task constraint. An ancestor's constraints
still apply.

The resolver merges every declared task block in the selected chain. The host
reads the block for its task. An optional field missing throughout the chain
stays unspecified. For example, a decision without a reasoning preference keeps
the host's decision defaults even when the profile specifies chat reasoning.

Generation preferences include verbosity, sampling values, penalties, seed,
output-token cap, stop sequences, and response format. Reasoning preferences
include a semantic level or token budget where supported. Tool preferences
include parallel calls and tool choice. Code Mode, Tool Search, process limits,
and other harness-specific settings belong to the owning domain section.

The
[v2 schema](https://github.com/agentprofiles/agentprofiles/blob/main/schemas/v2/agent-profile.schema.json)
is the complete field reference. It defines closed common objects, scalar types,
units, ranges, and allowed values. Common meanings must apply across independent
harnesses. A provider-specific scale or flag belongs to its owner's schema.

## Applicability and selection

Applicability can constrain providers, runtimes, tasks, families, declared
classes, trusted size classes, and exact or literal-prefix model IDs.
Constraints across dimensions combine with AND. Alternatives within one
dimension combine with OR. A missing context fact cannot match. Automatic
selection excludes candidates with false or unknown applicability before ranking
them and records the reason. All ancestor constraints must hold. A child cannot
widen its parent. An explicit choice with false or unknown applicability fails.

`modelIds` matches the provider-owned resolved wire model ID after existing
provider normalization. The resolver does not lowercase, strip prefixes, or add
aliases. Canonical-model bindings use separate canonical identity facts. A
trusted class can preserve an existing host predicate that literal prefixes
cannot reproduce. Profiles cannot define executable class predicates.

Hosts select one leaf. Explicit agent selection precedes explicit global
selection. Automatic v2 bindings use these fixed tiers:

1. Exact immutable artifact.
2. Exact `canonicalModelId`.
3. Declared behavioral class or provider-scoped family.
4. Trusted total-parameter size.
5. The host's baseline profile.

The tier-two selector compares only the canonical model ID. After a selector
matches, the resolver checks `appliesTo` on the binding, then on each profile in
the chain. After selection, the host checks route requirements such as the
protocol, endpoint class, and credential kind.

Equal-tier ambiguity is an error. Declaration order and longest-prefix matching
are not tie-breakers. Other matching profiles do not become overlays. Installing
a profile does not install a binding or grant its author priority.

V2 registries contain `schemaVersion: 2`, v2 resources, and bindings. A binding
has one selector kind and one `profileId`. Selector kinds are `artifactDigest`,
`canonicalModelId`, `providerId` plus `canonicalModelFamilyId`, `classId`, and
`modelSizeClass`. Hosts supply trusted class and size metadata.

The registry parser validates this shape. Preparation rejects duplicate IDs,
missing parents/targets, and cycles. Selection rejects ambiguous matches.

## Inheritance and provenance

Resolve the selected leaf's one-parent ancestry from root to child:

| Value                    | Rule                                                  |
| ------------------------ | ----------------------------------------------------- |
| Omitted field            | Inherit value and origin                              |
| Scalar or list           | Replace, including valid false, zero, and empty lists |
| Declared settings object | Merge its declared fields                             |
| Prompt source            | Replace the complete source                           |
| Compaction strategy      | Replace the complete strategy                         |
| Changed task mode        | Replace the task block                                |
| Owner section            | Preserve ancestry for the owning consumer             |

An empty settings object adds no fields. It is not deletion. Null suppresses
only a field whose schema permits null. Optional prompt sources permit null.
Required protocol instructions remain under host control.

Record field provenance independently from value. Base defaults retain base
origin after inheritance. Repeating a value in a leaf gives it authored origin.
This matters when existing model fallback differs from the shared base. Explicit
host configuration and run/call overrides retain their existing precedence above
ordinary profile defaults.

## Prompt and compaction sources

Chat prompts use `instructions`, `sectionReplacements`, and
`runtimeInstructions`. Each contribution is complete inline `text`, a pack-local
`file.path`, or null where suppression is permitted. Load sources without
normalization. Separately, preserve the existing renderer's normalization,
order, section identity, matching predicate, and cache placement. Source
equality and rendered-byte parity are different checks.

XML-like text markers are literal content. They do not create components or an
interpolation language. Dynamic contributions retain their existing host hooks.
Disabling friendly style cannot remove stable model guidance or protocol
instructions. Adapters must reject unqualified replacement of protocol or
approval sections. The current OpenClaw `tool_call_style` replacement remains
deferred until its owner can preserve that guidance through a separately
reviewed change.

A compaction strategy is `off`, `native`, or `summary`. A trigger uses either
positive `tokens` or a `contextFraction` greater than zero and at most one. Its
metric is explicitly `input-tokens` or `total-tokens`. Summary mode requires
instructions. Off mode accepts no trigger or compaction options.

Automatic and manual compaction can expose different native support. Adapters
retain eligibility, rounding, clamping, prompt carriers, history effects, and
fallback behavior. The schema cannot prove native support.

## Owners, requirements, and authority

A domain section is an opaque JSON object. The core never defines, validates,
defaults, or merges the owner's fields. It preserves raw ancestry for that
owner.

```yaml
requiredOwners:
  - namespace: example.com
    schemaVersion: 1
spec:
  example.com:
    schemaVersion: 1
    mode: compact
```

Owner requirements accumulate through the complete ancestry by namespace.
Repeated identical versions are idempotent. Different versions for the same
namespace fail resolution. A child cannot remove an inherited obligation. This
is an explicit exception to ordinary list replacement.

The executing host must register the required owner, support the requested
version, and validate the required section. Missing sections, unsupported
versions, and unknown required owners fail before dispatch. An optional ignored
namespace contributes no settings or capabilities.

Task `requirements` name required capabilities and route conditions. Only
trusted selected-route/runtime facts can satisfy them. Neither informational
descriptors nor opaque owner data can assert capability support. Ordinary
unsupported preferences retain the adapter's existing omission, clamping, error,
or fallback behavior. A requirement produces an explicit unsupported result
after selection. The host must not try a lower-tier profile to escape the
requirement. Neither case silently selects another route or account.

## File and lifecycle boundaries

File paths are relative to the declaring pack. Absolute paths, URI schemes,
backslashes, and parent traversal are invalid. A loader must also check actual
containment, symlinks, regular-file type, UTF-8, and size limits. Parsing a
resource alone does not read or validate its files.

Registry preparation limits each chain to 32 resources. The host enforces the
loader's resource, prompt, pack, and file-count limits. It validates the
snapshot before publishing it. Failed reload retains the last valid snapshot.
Active requests keep their original snapshot. No request triggers a remote
fetch.

## Conformance and migration

Shared fixtures live in `fixtures/v2`. Valid and invalid documents exercise
version separation, task fields, prompt choices, owner opacity, and value
bounds. Existing v1 fixtures remain unchanged.

Migration is explicit. Do not rewrite a v1 resource or reinterpret its selector
silently. Compare selected profile, inherited behavior, explicit overrides,
prompt bytes, native preparation, and failures before activating a v2
replacement. Schema validity, resolver support, adapter support, and live parity
are separate claims. See the RFC for the complete migration and execution gates.
