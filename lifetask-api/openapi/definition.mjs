const errorResponse = (description) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
})

export function buildDefinition(pkg) {
  return {
    openapi: '3.1.0',
    info: {
      title: `${pkg.name} API`,
      version: pkg.version,
      description: pkg.description ?? ''
    },
    servers: [{ url: '/' }],
    components: {
      securitySchemes: {
        sessionCookie: { type: 'apiKey', in: 'cookie', name: 'better-auth.session_token', description: 'Session cookie issued by /api/auth' },
        accessToken: { type: 'http', scheme: 'bearer', description: 'Personal one-way ingest access token issued by POST /integrations/tokens' },
        webhookSecret: { type: 'http', scheme: 'bearer', description: 'Shared secret configured on the Plunk webhook step' }
      },
      parameters: {
        ResourceId: { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
      },
      schemas: {
        Error: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message', 'retryable', 'requestId'],
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
                retryable: { type: 'boolean' },
                requestId: { type: 'string' },
                details: { type: 'object', additionalProperties: true }
              }
            }
          }
        },
        HealthReport: {
          type: 'object',
          required: ['status', 'dependencies'],
          properties: {
            status: { type: 'string', enum: ['ok', 'degraded', 'unavailable'] },
            dependencies: {
              type: 'array',
              items: {
                type: 'object',
                required: ['name', 'provider', 'classification', 'state', 'healthy'],
                properties: {
                  name: { type: 'string' },
                  provider: { type: 'string' },
                  classification: { type: 'string', enum: ['critical', 'feature-dependent', 'optional'] },
                  state: { type: 'string' },
                  healthy: { type: 'boolean' }
                }
              }
            }
          }
        }
      },
      responses: {
        ValidationError: errorResponse('The request failed validation'),
        Unauthenticated: errorResponse('Authentication is required'),
        Forbidden: errorResponse('The caller lacks the required permission'),
        NotFound: errorResponse('The resource does not exist or is not visible to the caller'),
        Conflict: errorResponse('The request conflicts with the current state'),
        PayloadTooLarge: errorResponse('The request body exceeds the configured limit'),
        UnsupportedMediaType: errorResponse('The content type is not allowed'),
        DependencyUnavailable: errorResponse('A required dependency failed; the request can be retried'),
        NotSupported: errorResponse('The configured provider does not support this operation')
      }
    }
  }
}

export const apis = ['src/**/*.controller.ts']
