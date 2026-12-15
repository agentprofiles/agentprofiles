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

Use Node.js 20 or later with ES modules. The
[npm package](https://www.npmjs.com/package/agentprofiles) has included both
format versions since 0.2.0.

```sh
npm install agentprofiles
```

## Use v2

Choose the parser that matches the document's `apiVersion`. A decision profile
can request `auto`, `on`, or `off` for reasoning.

```ts
import { parseAgentProfileV2Yaml } from "agentprofiles";

const profile = parseAgentProfileV2Yaml(`
apiVersion: agentprofiles.io/v2
kind: AgentProfile
metadata:
  namespace: example
  name: quick-decision
appliesTo:
  tasks: [decision]
spec:
  common:
    behavior:
      decision:
        reasoning: "off"
`);

console.log(profile.spec.common?.behavior?.decision?.reasoning); // off
```

Parsing validates one resource. Try
[resolving a registry](docs/resolution-v2.md#prepare-once) with the
[speech profile](fixtures/v2/valid/openai-tts.yaml) and an
[empty baseline](fixtures/v2/valid/minimal.yaml). The resolver selects a profile
and inherits portable fields. The host loads packs and referenced files, checks
task support, and applies native settings. See the
[v2 specification](docs/specification-v2.md).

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
and JSON Schemas. In v1 the harness selects bindings, resolves inheritance, and
loads files.

See the [v1 specification](docs/specification.md) for the complete v1 format.

## License

[MIT](LICENSE)
