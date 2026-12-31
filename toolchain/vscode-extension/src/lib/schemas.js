'use strict';

// JSON Schemas for the content and front matter of `openapi` code blocks, and for
// the front matter of pages.
//
// The official OpenAPI
// schema isn't applicable because the code blocks only contain the `paths`, and
// it knows neither the conventions of the documentation (like operation IDs and
// a single tag being required) nor the `x-rbac-*` extensions.

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'];

const STATUS_CODES = {
  200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content',
  304: 'Not Modified', 307: 'Temporary Redirect',
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found',
  405: 'Method Not Allowed', 406: 'Not Acceptable', 408: 'Request Timeout',
  409: 'Conflict', 410: 'Gone', 412: 'Precondition Failed',
  413: 'Payload Too Large', 422: 'Unprocessable Content',
  429: 'Too Many Requests', 500: 'Internal Server Error',
  501: 'Not Implemented', 503: 'Service Unavailable', 504: 'Gateway Timeout',
};

const ROLES = {
  'coredb-reader': 'Least privileged role',
  'coredb-developer': '',
  'coredb-admin': '',
  'tenant-admin': 'Most privileged role',
};

const text = (description) => ({ type: 'string', description });

const snippet = (label, body) => ({ label, body });

/**
 * @param {{name: string, description?: string}[]} tags The allowed tags, or an
 *   empty array to allow any
 */
function openapiSchema(tags) {
  const responseSnippets = {};
  for (const [code, name] of Object.entries(STATUS_CODES)) {
    responseSnippets[code] = {
      $ref: '#/definitions/response',
      description: name,
    };
  }

  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    required: ['paths'],
    additionalProperties: false,
    properties: {
      paths: {
        type: 'object',
        description: 'The endpoint path. Only describe a single endpoint per code block.',
        minProperties: 1,
        patternProperties: { '^/': { $ref: '#/definitions/pathItem' } },
        additionalProperties: false,
      },
    },
    definitions: {
      pathItem: {
        type: 'object',
        description:
          'URL path of the endpoint, with path parameters in curly braces. ' +
          'Omit the `/_arango/<API-version>` prefix, the toolchain adds it.',
        minProperties: 1,
        additionalProperties: false,
        properties: Object.fromEntries(
          HTTP_METHODS.map((method) => [method, { $ref: '#/definitions/operation' }])
        ),
      },

      operation: {
        type: 'object',
        description: 'An HTTP method of the endpoint. The headline above the code block is the summary.',
        required: ['operationId', 'description', 'responses'],
        additionalProperties: false,
        patternProperties: { '^x-(?!rbac-)': {} },
        properties: {
          operationId: {
            type: 'string',
            description: 'Unique name of the operation in camelCase, like `getCollectionProperties`.',
          },
          description: text('What the endpoint does. Supports Markdown and admonitions with the escaped shortcode syntax.'),
          deprecated: { type: 'boolean', description: 'Whether the endpoint is deprecated.' },
          'x-rbac-predefined-roles': {
            description:
              'Predefined roles that each grant access to the endpoint on their own, from the least to the most ' +
              'privileged role. Use an empty list if no predefined role grants access. ' +
              'Use a key-value pair to add a remark.',
            type: 'array',
            uniqueItems: true,
            items: {
              anyOf: [
                { type: 'string', enum: Object.keys(ROLES), enumDescriptions: Object.values(ROLES) },
                {
                  type: 'object',
                  minProperties: 1,
                  maxProperties: 1,
                  additionalProperties: false,
                  properties: Object.fromEntries(
                    Object.keys(ROLES).map((role) => [role, text('Remark about the limitations for this role.')])
                  ),
                },
              ],
            },
          },
          'x-rbac-permissions': {
            description: 'The permission checks that the server performs.',
            type: 'array',
            items: {
              anyOf: [
                { $ref: '#/definitions/rbacCheck' },
                {
                  type: 'object',
                  required: ['anyOf'],
                  additionalProperties: false,
                  properties: {
                    anyOf: {
                      type: 'array',
                      description: 'Alternative checks of which one suffices.',
                      items: { $ref: '#/definitions/rbacCheck' },
                    },
                    if: text('Condition under which the check is performed, like `in a cluster`.'),
                  },
                },
              ],
            },
          },
          'x-rbac-access': {
            description: 'Marks endpoints that require no authentication. Do not combine it with the other `x-rbac-*` extensions.',
            enum: ['public'],
          },
          parameters: {
            type: 'array',
            description: 'Path parameters, query parameters, and HTTP headers.',
            items: { $ref: '#/definitions/parameter' },
          },
          requestBody: { $ref: '#/definitions/requestBody' },
          responses: {
            type: 'object',
            description: 'The possible responses by HTTP status code. Quote the status codes.',
            minProperties: 1,
            additionalProperties: false,
            properties: {
              ...responseSnippets,
              default: { $ref: '#/definitions/response', description: 'Any status code that is not listed.' },
            },
            patternProperties: { '^[1-5](?:[0-9]{2}|XX)$': { $ref: '#/definitions/response' } },
          },
          tags: {
            type: 'array',
            description: 'A single tag to categorize the endpoint.',
            minItems: 1,
            maxItems: 1,
            items: tags.length
              ? {
                  type: 'string',
                  enum: tags.map((tag) => tag.name),
                  enumDescriptions: tags.map((tag) => tag.description || ''),
                }
              : { type: 'string' },
          },
        },
      },

      rbacCheck: {
        type: 'object',
        required: ['action'],
        additionalProperties: false,
        properties: {
          action: text('The action, like `db:Read`.'),
          resource: text(
            'The resource, like `db:collection:{database-name}:{collection}`. Use the names of path parameters ' +
              'in curly braces and angle brackets for names from elsewhere. Omit it for administrative actions.'
          ),
          if: text('Condition under which the check is performed, like `in a cluster`.'),
        },
      },

      parameter: {
        type: 'object',
        required: ['name', 'in', 'description', 'schema'],
        additionalProperties: false,
        defaultSnippets: [
          snippet('Path parameter', {
            name: '$1', in: 'path', required: true, description: '|\n  $2', schema: { type: 'string' },
          }),
          snippet('Query parameter', {
            name: '$1', in: 'query', required: false, description: '|\n  $2', schema: { type: '${3:string}' },
          }),
        ],
        properties: {
          name: text('Name of the parameter. For path parameters, it needs to match the placeholder in the path.'),
          in: {
            type: 'string',
            description: 'Location of the parameter.',
            enum: ['path', 'query', 'header', 'cookie'],
          },
          required: { type: 'boolean', description: 'Whether the parameter is mandatory. Always `true` for path parameters.' },
          deprecated: { type: 'boolean', description: 'Whether the parameter is deprecated.' },
          description: text('What the parameter does. Supports Markdown.'),
          example: { description: 'Example value.' },
          schema: { $ref: '#/definitions/schema' },
        },
        if: { required: ['in'], properties: { in: { const: 'path' } } },
        then: { required: ['required'], properties: { required: { const: true } } },
      },

      requestBody: {
        type: 'object',
        description: 'The payload of the request.',
        required: ['content'],
        additionalProperties: false,
        properties: {
          description: text('Description of the request body. Supports Markdown.'),
          required: { type: 'boolean', description: 'Whether the request body is mandatory.' },
          content: { $ref: '#/definitions/content' },
        },
      },

      response: {
        type: 'object',
        required: ['description'],
        additionalProperties: false,
        properties: {
          description: text('When this response is returned. Supports Markdown.'),
          headers: {
            type: 'object',
            description: 'HTTP headers of the response by name.',
            additionalProperties: {
              type: 'object',
              additionalProperties: false,
              properties: {
                description: text('What the header contains.'),
                required: { type: 'boolean', description: 'Whether the header is always present.' },
                deprecated: { type: 'boolean', description: 'Whether the header is deprecated.' },
                example: { description: 'Example value.' },
                schema: { $ref: '#/definitions/schema' },
              },
            },
          },
          content: { $ref: '#/definitions/content' },
        },
      },

      content: {
        type: 'object',
        description: 'The payload by media type.',
        minProperties: 1,
        properties: {
          'application/json': { $ref: '#/definitions/mediaType' },
          'text/plain; charset=utf-8': { $ref: '#/definitions/mediaType' },
          'application/octet-stream': { $ref: '#/definitions/mediaType' },
        },
        additionalProperties: { $ref: '#/definitions/mediaType' },
      },

      mediaType: {
        type: 'object',
        additionalProperties: false,
        properties: {
          schema: { $ref: '#/definitions/schema' },
          example: { description: 'Example value for the entire payload.' },
          examples: { type: 'object', description: 'Multiple named example values.' },
        },
      },

      typeName: { enum: ['object', 'array', 'string', 'integer', 'number', 'boolean', 'null'] },

      schema: {
        description: 'The structure of the value (JSON Schema).',
        type: ['object', 'boolean'],
        additionalProperties: false,
        properties: {
          description: text('What the attribute or value is about. Supports Markdown.'),
          type: {
            description: 'Data type, or a list of data types.',
            anyOf: [
              { $ref: '#/definitions/typeName' },
              { type: 'array', minItems: 1, items: { $ref: '#/definitions/typeName' } },
            ],
          },
          format: { type: 'string', description: 'Format of the value.', examples: ['date-time', 'date', 'uuid', 'uri', 'int64', 'double'] },
          title: text('Short name of the schema.'),
          deprecated: { type: 'boolean', description: 'Whether the attribute is deprecated.' },
          default: { description: 'The value that is used if the attribute is not specified.' },
          example: { description: 'Example value.' },
          examples: { type: 'array', description: 'Example values.' },
          enum: { type: 'array', description: 'List of the possible values.' },
          const: { description: 'The only possible value.' },

          required: {
            type: 'array',
            description: 'Names of the attributes that are mandatory (`object`).',
            items: { type: 'string' },
            uniqueItems: true,
          },
          properties: {
            type: 'object',
            description: 'The attributes by name (`object`).',
            additionalProperties: { $ref: '#/definitions/schema' },
          },
          patternProperties: {
            type: 'object',
            description: 'The attributes by regular expression for the name (`object`).',
            additionalProperties: { $ref: '#/definitions/schema' },
          },
          additionalProperties: {
            description: 'Whether other attributes are allowed, or the structure of their values (`object`).',
            $ref: '#/definitions/schema',
          },
          minProperties: { type: 'integer', minimum: 0, description: 'Minimum number of attributes (`object`).' },
          maxProperties: { type: 'integer', minimum: 0, description: 'Maximum number of attributes (`object`).' },

          items: { description: 'The structure of the array elements (`array`).', $ref: '#/definitions/schema' },
          prefixItems: {
            type: 'array',
            description: 'The structure of the array elements by position (`array`).',
            items: { $ref: '#/definitions/schema' },
          },
          minItems: { type: 'integer', minimum: 0, description: 'Minimum number of elements (`array`).' },
          maxItems: { type: 'integer', minimum: 0, description: 'Maximum number of elements (`array`).' },
          uniqueItems: { type: 'boolean', description: 'Whether the elements need to be unique (`array`).' },

          minimum: { type: 'number', description: 'Lowest possible value (`integer`, `number`).' },
          maximum: { type: 'number', description: 'Highest possible value (`integer`, `number`).' },
          exclusiveMinimum: { type: 'number', description: 'The value needs to be greater than this (`integer`, `number`).' },
          exclusiveMaximum: { type: 'number', description: 'The value needs to be less than this (`integer`, `number`).' },
          multipleOf: { type: 'number', description: 'The value needs to be a multiple of this (`integer`, `number`).' },

          minLength: { type: 'integer', minimum: 0, description: 'Minimum number of characters (`string`).' },
          maxLength: { type: 'integer', minimum: 0, description: 'Maximum number of characters (`string`).' },
          pattern: text('Regular expression that the value needs to match (`string`).'),

          oneOf: { $ref: '#/definitions/schemaList', description: 'Exactly one of the schemas applies.' },
          anyOf: { $ref: '#/definitions/schemaList', description: 'At least one of the schemas applies.' },
          allOf: { $ref: '#/definitions/schemaList', description: 'All of the schemas apply.' },
          not: { description: 'The schema must not apply.', $ref: '#/definitions/schema' },
          readOnly: { type: 'boolean', description: 'Whether the attribute is only part of responses.' },
          writeOnly: { type: 'boolean', description: 'Whether the attribute is only part of requests.' },
        },
      },
      schemaList: { type: 'array', minItems: 1, items: { $ref: '#/definitions/schema' } },
    },
  };
}

/** Schema for the front matter of `openapi` code blocks */
function frontMatterSchema({ apiVersions, services }) {
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    additionalProperties: false,
    properties: {
      apiVersions: {
        type: 'array',
        description:
          'ArangoDB API versions that the endpoint is available in. Defaults to the `allowedAPIVersions` of the ' +
          'ArangoDB version in `site/data/versions.yaml` except for `experimental`.',
        minItems: 1,
        uniqueItems: true,
        items: apiVersions.length ? { type: 'string', enum: apiVersions } : { type: 'string' },
      },
      service: {
        type: 'string',
        description:
          'Service that the endpoint belongs to if it is not ArangoDB, as defined in `site/data/openapi_services.yaml`.',
        ...(services.length ? { enum: services } : {}),
      },
    },
  };
}

/**
 * Schema for the front matter of pages
 *
 * @param {string[]} groups Navigation groups that exist in the section already
 */
function pageSchema(groups) {
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    required: ['title', 'menuTitle', 'weight'],
    additionalProperties: false,
    properties: {
      title: { type: 'string', minLength: 1, description: 'The level 1 headline of the page. Also the title in search results, followed by the product name.' },
      menuTitle: { type: 'string', minLength: 1, description: 'Short title for the navigation menu, the breadcrumbs, and lists of pages.' },
      weight: {
        type: 'integer',
        minimum: 1,
        description: 'Position in the navigation within the section, from low to high. The weight of an `_index.md` file is the position of its folder.',
      },
      description: {
        type: 'string',
        description:
          'Lead paragraph below the headline, and the description in search results. Summarize what the page is about ' +
          'with the most important information first, in 50 to 160 characters. No links and no period at the end.',
      },
      group: {
        type: 'string',
        minLength: 1,
        description:
          'Label in the navigation above the first page of the group. Either all or none of the pages in a section ' +
          'need a group, and the pages of a group need to be adjacent by weight.',
        ...(groups.length ? { examples: groups } : {}),
      },
      aliases: {
        type: 'array',
        description:
          'Former URL paths of the page that redirect to it, like `old-name` or `../old-folder/old-name`. They are ' +
          'relative to the parent folder of the page. For an `_index.md` file, this is the parent of its folder.',
        items: { type: 'string', minLength: 1 },
        uniqueItems: true,
      },
      pageToc: {
        type: 'object',
        description: 'Settings for the table of contents.',
        additionalProperties: false,
        properties: {
          maxHeadlineLevel: { type: 'integer', minimum: 1, maximum: 6, description: 'Omit headlines with a higher level, e.g. 4 to 6 if set to 3.' },
        },
      },
      draft: { type: 'boolean', description: 'Whether to exclude the page from the website.' },
      home: { type: 'object', description: 'The content of the home page.' },
    },
  };
}

module.exports = { openapiSchema, frontMatterSchema, pageSchema };
