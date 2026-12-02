# Agent Profiles

Agent Profiles is an open format and reference TypeScript library for
customizing agent harnesses for specific AI models. It validates portable
profile resources while keeping model identity, provider transport, credentials,
and serving settings in their existing owners.

In v1, a profile can select a stable system prompt and a portable thinking
level. A domain-named section can carry behavior owned by one harness:

```yaml
apiVersion: agentprofiles.io/v1
kind: AgentProfile
metadata:
  namespace: acme
  name: compact
extends: acme/base
spec:
  common:
    systemPrompt:
      file:
        path: ./prompts/system.md
    thinkingLevel: low
  example.com:
    mode: compact
```

## Install

```sh
npm install agentprofiles
```

## Use v1

The parser accepts one YAML document and returns a validated, typed profile. It
rejects invalid schemas, duplicate keys, YAML anchors, and multiple documents.

```ts
import { parseAgentProfileYaml } from "agentprofiles";

const profile = parseAgentProfileYaml(`
apiVersion: agentprofiles.io/v1
kind: AgentProfile
metadata:
  namespace: acme
  name: compact
spec:
  common:
    thinkingLevel: low
  example.com:
    mode: compact
`);

console.log(profile.metadata.name);
```

The core checks that a domain-named section is a JSON object and otherwise
preserves it unchanged. The consumer that owns the domain validates its fields
and defines its defaults and inheritance rules.

The v1 API also exports registry parsing, object validation, TypeScript types,
and JSON Schemas. The v1 entry points do not resolve inheritance or select
bindings; harness integrations own those operations for v1.

Neither version loads profile packs or reads referenced files. The owning
harness resolves files and applies native domain settings.

See the [v1 specification](docs/specification.md) for the complete v1 format.

## Version 2

The v2 API requires package version 0.2.0 or later. If that version is not yet
available from npm, build this source revision. Package versions are separate
from the `agentprofiles.io/v1` and `agentprofiles.io/v2` format versions.

V2 adds explicit parsing, validation, and decoded-registry resolution alongside
the unchanged v1 resource API. See
[the v2 specification](docs/specification-v2.md) for task-specific behavior,
version separation, and responsibilities that remain with the runtime adapter.

## License

[MIT](LICENSE)
