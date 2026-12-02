import {
  Ajv2020,
  type ErrorObject,
  type ValidateFunction,
} from "ajv/dist/2020.js";

import agentProfileSchemaJson from "../schemas/v1/agent-profile.schema.json" with { type: "json" };
import registrySchemaJson from "../schemas/v1/registry.schema.json" with { type: "json" };
import agentProfileV2SchemaJson from "../schemas/v2/agent-profile.schema.json" with { type: "json" };
import registryV2SchemaJson from "../schemas/v2/registry.schema.json" with { type: "json" };
import resolvedAgentProfileV2SchemaJson from "../schemas/v2/resolved-profile.schema.json" with { type: "json" };
import { AgentProfilesError } from "./errors.js";
import type { AgentProfileRegistry, AgentProfileResource } from "./types.js";
import type {
  AgentProfileV2Registry,
  AgentProfileV2Resource,
  ProfileJsonObject,
  ResolvedAgentProfileV2Resource,
} from "./types-v2.js";

export type AgentProfileJsonSchema = ProfileJsonObject &
  Readonly<{
    $schema: string;
    $id: string;
  }>;

// Explicit types keep JSON value initializers out of bundled declarations.
const agentProfileSchema: AgentProfileJsonSchema = agentProfileSchemaJson;
const registrySchema: AgentProfileJsonSchema = registrySchemaJson;
const agentProfileV2Schema: AgentProfileJsonSchema = agentProfileV2SchemaJson;
const registryV2Schema: AgentProfileJsonSchema = registryV2SchemaJson;
const resolvedAgentProfileV2Schema: AgentProfileJsonSchema =
  resolvedAgentProfileV2SchemaJson;

const ajv = new Ajv2020({
  allErrors: true,
  allowMatchingProperties: true,
  strict: true,
});

ajv.addSchema(agentProfileSchema);
ajv.addSchema(registrySchema);
ajv.addSchema(agentProfileV2Schema);
ajv.addSchema(registryV2Schema);
ajv.addSchema(resolvedAgentProfileV2Schema);

const profileValidator = requireValidator(
  "https://agentprofiles.io/schemas/v1/agent-profile.schema.json",
);
const registryValidator = requireValidator(
  "https://agentprofiles.io/schemas/v1/registry.schema.json",
);

export {
  agentProfileSchema,
  registrySchema,
  agentProfileV2Schema,
  registryV2Schema,
  resolvedAgentProfileV2Schema,
};

export function validateAgentProfileV2(value: unknown): AgentProfileV2Resource {
  validate(
    requireValidator(
      "https://agentprofiles.io/schemas/v2/agent-profile.schema.json",
    ),
    value,
    "Invalid Agent Profile v2",
  );
  return value as AgentProfileV2Resource;
}

export function validateAgentProfileRegistryV2(
  value: unknown,
): AgentProfileV2Registry {
  validate(
    requireValidator(
      "https://agentprofiles.io/schemas/v2/registry.schema.json",
    ),
    value,
    "Invalid Agent Profile v2 registry",
  );
  return value as AgentProfileV2Registry;
}

export function validateResolvedAgentProfileV2(
  value: unknown,
): ResolvedAgentProfileV2Resource {
  validate(
    requireValidator(
      "https://agentprofiles.io/schemas/v2/resolved-profile.schema.json",
    ),
    value,
    "Invalid resolved Agent Profile v2",
  );
  return value as ResolvedAgentProfileV2Resource;
}

export function validateAgentProfile(value: unknown): AgentProfileResource {
  validate(profileValidator, value, "Invalid Agent Profile");
  return value as AgentProfileResource;
}

export function validateAgentProfileRegistry(
  value: unknown,
): AgentProfileRegistry {
  validate(registryValidator, value, "Invalid Agent Profile registry");
  return value as AgentProfileRegistry;
}

function requireValidator(schemaId: string): ValidateFunction {
  const validator = ajv.getSchema(schemaId);
  if (!validator) {
    throw new AgentProfilesError(`Missing bundled schema: ${schemaId}`);
  }
  return validator;
}

function validate(
  validator: ValidateFunction,
  value: unknown,
  message: string,
): asserts value {
  if (!validator(value)) {
    throw new AgentProfilesError(message, formatErrors(validator.errors));
  }
}

function formatErrors(errors: ErrorObject[] | null | undefined): string[] {
  return (errors ?? []).map((error) => {
    const path = error.instancePath || "/";
    return `${path} ${error.message ?? "is invalid"}`;
  });
}
