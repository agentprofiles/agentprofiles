---
title: Agent Profiles
description:
  Explicit model and provider behavior, with one selected profile and a
  traceable parent chain.
---

# Model and provider behavior, in one profile

Agent Profiles describe how a harness should use a model it already selected:
prompt contributions, request preferences, task behavior, and native controls.
The model catalogue, account, tools, and permissions keep their existing owners.

<div class="link-grid">
  <a class="profile-card" href="/specification-v2">
    <strong>Explore v2</strong>
    <span>Task-specific behavior, explicit inheritance, and native owner boundaries.</span>
  </a>
  <a class="profile-card" href="/specification">
    <strong>Use v1</strong>
    <span>The existing format and API remain available unchanged.</span>
  </a>
  <a class="profile-card" href="/examples">
    <strong>Read complete examples</strong>
    <span>Inspect the resource, its sources, and the behavior it requests.</span>
  </a>
</div>

## Start with the selected model

The host selects the model, provider route, account, runtime, and task first. A
profile then supplies behavior for that context. It cannot reroute the request
or grant a capability, tool, or permission.

```yaml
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
        prompt:
          instructions:
            text: Follow the requested output format.
```

This profile requests low verbosity for chat. The host checks adapter support
and preserves explicit user settings.

## Select one profile, follow one chain

1. The host supplies the model and provider IDs, runtime, and task.
2. The resolver checks whether an explicit choice applies. For automatic
   selection it ranks bindings whose selectors and applicability checks pass.
3. It merges portable fields along the selected profile's parent chain.
4. The host checks required owners, route conditions, and capabilities.
5. Native adapters apply the behavior through their existing protocols.

Matching profiles do not become implicit overlays. Equal-tier ambiguity is an
error. Each inherited field retains its source and origin so a shared default
does not masquerade as explicit user configuration.

## Tasks keep their own meaning

| Task          | Profile behavior                                                       |
| ------------- | ---------------------------------------------------------------------- |
| Chat          | Prompt contributions, reasoning and generation preferences, compaction |
| Decision      | Typed reasoning preferences and supported requirements                 |
| Synthesis     | Voice, delivery direction, speed, and output format                    |
| Transcription | Recognition hints, language, audio, and segmentation                   |
| Realtime      | Conversational instructions, audio, and turn handling                  |

Conversation instructions, synthesis direction, and recognition hints are
different fields. A voice or decision request does not inherit a chat tool loop.
Provider-specific controls use versioned domain sections. The portable core
preserves those sections without defining or merging their fields.

## Format support and runtime support are separate

| Surface            | What it provides                                                                  |
| ------------------ | --------------------------------------------------------------------------------- |
| v1                 | Existing resource, registry, and parse/validate APIs                              |
| v2 reference API   | Task-specific schemas, typed parsing, decoded registry preparation and resolution |
| A consumer adapter | Native settings, support checks, and lifecycle behavior for its own runtime       |

Install the [reference library](https://www.npmjs.com/package/agentprofiles)
with `npm install agentprofiles`. Version 0.2.0 introduced the v2 APIs.
[Resolve a speech profile](./resolution-v2.md#prepare-once) to see how the task
affects selection without making a provider request.

- [v1 specification](./specification.md)
- [v2 specification](./specification-v2.md)
- [v2 registry resolution](./resolution-v2.md)
- [Complete examples and downloadable schemas](./examples.md)
- [Source repository](https://github.com/agentprofiles/agentprofiles)

## Keep factual and operational authority in place

Profiles can describe models and providers for generic consumers. A host with an
authoritative catalogue keeps using that catalogue for identity, limits, prices,
capabilities, and availability.

Profiles do not define agents or business objectives. They do not contain
credentials, permission grants, arbitrary payload bags, or executable hooks.
Installation and file loading happen before requests. Adapters retain their
protocol, cancellation, streaming, replay, and session responsibilities.
