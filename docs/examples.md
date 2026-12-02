---
title: Complete examples
description:
  Download versioned schemas and inspect complete v2 profile resources.
---

# Complete examples

These resources demonstrate the v2 source contract. They require a v2 consumer.
Their metadata identifies the source revision behind each worked example.
Capability-constrained examples are explicit choices, not universal defaults or
proof of live provider support.

## Download the schemas

These downloads are generated from the repository's canonical schemas during the
site build. Edit the source schema rather than a website copy.

| Version | Schema                                                                                                                                                                    |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1      | [Resource](/schemas/v1/agent-profile.schema.json) · [Registry](/schemas/v1/registry.schema.json)                                                                          |
| v2      | [Authored resource](/schemas/v2/agent-profile.schema.json) · [Resolved resource](/schemas/v2/resolved-profile.schema.json) · [Registry](/schemas/v2/registry.schema.json) |

An authored child can omit a mode it inherits. Resolved validation requires the
complete mode after inheritance. Prompt sources, compaction strategies, and
audio-format tuples remain complete choices when replaced.

## Read a complete resource

| Example                                                         | What to inspect                                                      |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| [Scoped base](/examples/v2/base.yaml)                           | OpenClaw embedded defaults with base origin                          |
| [Generic GPT-5 behavior](/examples/v2/gpt-5-behavior.yaml)      | Complete model guidance, friendly section, and a host-declared class |
| [Direct GPT leaf](/examples/v2/gpt-5-6-sol.yaml)                | Explicit route-qualified preferences over the generic parent         |
| [Friendly-off child](/examples/v2/gpt-5-6-sol-no-friendly.yaml) | Suppress one optional section while retaining stable guidance        |
| [Anthropic API](/examples/v2/claude-opus-5-5.yaml)              | Explicit reasoning choice and native compaction requirements         |
| [Native Codex](/examples/v2/gpt-5-4-codex.yaml)                 | Separate runtime controls and total-token compaction accounting      |
| [Typed decision](/examples/v2/openai-decision.yaml)             | Decision behavior without a chat prompt or tool loop                 |
| [Speech synthesis](/examples/v2/openai-tts.yaml)                | Voice and file-output preferences                                    |
| [Streaming transcription](/examples/v2/openai-stt.yaml)         | Recognition input and segmentation units                             |
| [Realtime conversation](/examples/v2/openai-realtime.yaml)      | Audio format, turn detection, and response handling                  |

Each download is one resource. A pack stores that resource as `profile.yaml`.
Install the referenced parent packs too. `extends` is a resource ID, not a path
for arbitrary filesystem or network access.

The current scoped base and generic GPT examples use the inspected OpenClaw
revision recorded in their metadata. Other worked provider/runtime resources
retain historical source attribution and require refresh before migration. The
native Codex example is not an executed native-session claim.

## Inspect inheritance separately from execution

A child can replace an ordinary scalar or list. It can merge declared settings
fields, replace a complete prompt source, or replace a complete compaction
strategy. A mode change replaces its task block.

`requiredOwners` accumulates across ancestry. A child cannot remove an inherited
obligation. Conflicting versions of the same owner are an error.

The host checks the selected result against actual route and runtime support. It
does not treat an ignored owner section or informational descriptor as proof of
a capability. An unmet requirement fails without selecting another account,
model, provider, or runtime.

[Read the complete resolution rules](./resolution-v2.md).

## Refresh downloads during local preview

`npm run dev` and `npm run build:docs` both generate downloads from the
canonical schemas and fixtures before starting VitePress. After editing a schema
or example fixture during development, run `npm run docs:assets` and refresh the
browser, or restart the dev server. Markdown changes keep using the existing
VitePress watcher.
