const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Chat Message API',
      version: '1.0.0',
      description: 'API for sending and retrieving messages between users',
      contact: {
        name: 'API Support',
        email: 'support@example.com',
      },
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server',
      },
    ],
    components: {
      schemas: {
        User: {
          type: 'object',
          properties: {
            _id: {
              type: 'string',
              description: 'User ID (ObjectId)',
            },
            username: {
              type: 'string',
              description: 'Username',
            },
            email: {
              type: 'string',
              description: 'User email',
            },
            role: {
              type: 'string',
              default: 'user',
              enum: ['user', 'admin'],
            },
          },
        },
        MessageContent: {
          type: 'object',
          properties: {
            type: {
              type: 'string',
              enum: ['file', 'text'],
              description: 'Message type',
            },
            text: {
              type: 'string',
              description: 'Message content (text) or file path',
            },
          },
          required: ['type', 'text'],
        },
        Message: {
          type: 'object',
          properties: {
            _id: {
              type: 'string',
              description: 'Message ID',
            },
            from: {
              $ref: '#/components/schemas/User',
            },
            to: {
              $ref: '#/components/schemas/User',
            },
            messageContent: {
              $ref: '#/components/schemas/MessageContent',
            },
            read: {
              type: 'boolean',
              default: false,
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
            },
            updatedAt: {
              type: 'string',
              format: 'date-time',
            },
          },
        },
      },
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./routes/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

console.log('✅ Swagger spec generated. Routes scanned from:', options.apis);
console.log('📄 Swagger spec status:', typeof swaggerSpec === 'object' ? 'Valid object' : 'Invalid');

module.exports = swaggerSpec;
