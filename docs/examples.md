---
title: Complete examples
description:
  Download versioned schemas and inspect complete v2 profile resources.
---

# Complete examples

Use these v2 resources to test parsing and resolution. Where present,
`metadata.sources` records the source revision. Check historical examples
against your current provider and runtime before migrating.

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
| [Minimal](/examples/v2/minimal.yaml)                            | An empty spec for a host that needs a neutral baseline               |
| [Scoped base](/examples/v2/base.yaml)                           | Code Mode and Tool Search settings for embedded chat only            |
| [Generic GPT-5 behavior](/examples/v2/gpt-5-behavior.yaml)      | Complete model guidance, friendly section, and a host-declared class |
| [Direct GPT leaf](/examples/v2/gpt-5-6-sol.yaml)                | Explicit route-qualified preferences over the generic parent         |
| [Friendly-off child](/examples/v2/gpt-5-6-sol-no-friendly.yaml) | Suppress one optional section while retaining stable guidance        |
| [Anthropic API](/examples/v2/claude-opus-5-5.yaml)              | Explicit reasoning choice and native compaction requirements         |
| [Native Codex](/examples/v2/gpt-5-4-codex.yaml)                 | Separate runtime controls and total-token compaction accounting      |
| [Typed decision](/examples/v2/openai-decision.yaml)             | Decision behavior without a chat prompt or tool loop                 |
| [Speech synthesis](/examples/v2/openai-tts.yaml)                | Voice and file-output preferences                                    |
| [Streaming transcription](/examples/v2/openai-stt.yaml)         | Recognition input and segmentation units                             |
| [Realtime conversation](/examples/v2/openai-realtime.yaml)      | Audio format, turn detection, and response handling                  |

Each download is one resource. For a pack, save it as `profile.yaml` and install
its parent packs too. For a local example with no parent packs, try
[resolving the speech and minimal resources](./resolution-v2.md#prepare-once).

## Choose a baseline

The host chooses its fallback profile. The scoped example `openclaw/base`
requires `openclaw.ai` schema version 1 and restricts every descendant to
embedded chat. The
[OpenClaw built-in base](https://github.com/openclaw/openclaw/blob/b63b1e1ee193ce89448550b133dd2cfe26cba503/src/agents/model-profiles/base.yml)
at the linked revision carries optional Tool Search defaults only and has no
task or runtime constraint. Both resources use the same ID, so loading both into
one registry fails.

Even on its own, the historical example fails OpenClaw's
[owner schema](https://github.com/openclaw/openclaw/blob/b63b1e1ee193ce89448550b133dd2cfe26cba503/src/agents/model-profile.ts#L28-L39)
at that revision. During registry preparation, OpenClaw rejects `codeMode`
because `embedded.chat.defaults.tools` accepts only `toolSearch`.

## Inspect inheritance separately from execution

For the friendly-off example, load the scoped base, generic GPT-5 behavior,
direct GPT leaf, and friendly-off child. The child sets `interaction_style` to
`null`. It retains the generic instructions, the leaf's route and capability
requirements, and the base's required owner.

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
