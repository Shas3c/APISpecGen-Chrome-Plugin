// Import schema generator functionality
const SchemaGenerator = {
  inferType(value) {
    if (value === null) return { type: 'null' };
    if (typeof value === 'boolean') return { type: 'boolean' };
    if (typeof value === 'number') {
      return Number.isInteger(value) ? { type: 'integer' } : { type: 'number' };
    }
    if (typeof value === 'string') {
      return this.inferStringType(value);
    }
    if (Array.isArray(value)) {
      return this.inferArrayType(value);
    }
    if (typeof value === 'object') {
      return this.inferObjectType(value);
    }
    return { type: 'string' };
  },

  inferStringType(value) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return { type: 'string', format: 'date' };
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
      return { type: 'string', format: 'date-time' };
    }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return { type: 'string', format: 'email' };
    }
    if (/^https?:\/\//.test(value)) {
      return { type: 'string', format: 'uri' };
    }
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
      return { type: 'string', format: 'uuid' };
    }
    return { type: 'string' };
  },

  inferArrayType(array) {
    if (array.length === 0) {
      return { type: 'array', items: { type: 'string' } };
    }
    const itemTypes = array.map(item => this.inferType(item));
    const uniqueTypes = [...new Set(itemTypes.map(t => JSON.stringify(t)))];
    if (uniqueTypes.length === 1) {
      return { type: 'array', items: itemTypes[0] };
    }
    return {
      type: 'array',
      items: {
        anyOf: uniqueTypes.map(t => JSON.parse(t))
      }
    };
  },

  inferObjectType(obj) {
    const properties = {};
    const required = [];
    for (const [key, value] of Object.entries(obj)) {
      if (value !== null && value !== undefined) {
        properties[key] = this.inferType(value);
        required.push(key);
      }
    }
    return {
      type: 'object',
      properties,
      required: required.length > 0 ? required : undefined
    };
  },

  generateSchema(data) {
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch {
        return { type: 'string' };
      }
    }
    return this.inferType(data);
  }
};

class APISpecGenerator {
  constructor() {
    this.isRecording = false;
    this.apiCalls = new Map();
    this.requestData = new Map();
    this.responseData = new Map();
  }

  async init() {
    const result = await chrome.storage.local.get(['isRecording']);
    this.isRecording = result.isRecording || false;
    
    if (this.isRecording) {
      this.startRecording();
    }
  }

  startRecording() {
    chrome.webRequest.onBeforeRequest.addListener(
      this.handleRequest.bind(this),
      { urls: ["<all_urls>"] },
      ["requestBody"]
    );

    chrome.webRequest.onBeforeSendHeaders.addListener(
      this.handleRequestHeaders.bind(this),
      { urls: ["<all_urls>"] },
      ["requestHeaders"]
    );

    chrome.webRequest.onCompleted.addListener(
      this.handleResponse.bind(this),
      { urls: ["<all_urls>"] },
      ["responseHeaders"]
    );
  }

  stopRecording() {
    chrome.webRequest.onBeforeRequest.removeListener(this.handleRequest.bind(this));
    chrome.webRequest.onBeforeSendHeaders.removeListener(this.handleRequestHeaders.bind(this));
    chrome.webRequest.onCompleted.removeListener(this.handleResponse.bind(this));
  }

  handleRequest(details) {
    if (!this.isApiRequest(details.url)) return;

    const url = new URL(details.url);
    const requestData = {
      method: details.method,
      url: details.url,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      body: details.requestBody,
      timestamp: Date.now()
    };

    this.requestData.set(details.requestId, requestData);
  }

  handleRequestHeaders(details) {
    if (!this.requestData.has(details.requestId)) return;

    const requestData = this.requestData.get(details.requestId);
    requestData.headers = {};
    
    details.requestHeaders?.forEach(header => {
      requestData.headers[header.name.toLowerCase()] = header.value;
    });
  }

  handleResponse(details) {
    if (!this.requestData.has(details.requestId)) return;

    const requestData = this.requestData.get(details.requestId);
    requestData.statusCode = details.statusCode;
    requestData.responseHeaders = {};
    
    details.responseHeaders?.forEach(header => {
      requestData.responseHeaders[header.name.toLowerCase()] = header.value;
    });

    // Wait for response body from content script
    this.responseData.set(details.requestId, requestData);
    
    // Process after timeout if no body received
    setTimeout(() => {
      if (this.responseData.has(details.requestId)) {
        const data = this.responseData.get(details.requestId);
        this.processApiCall(data);
        this.responseData.delete(details.requestId);
        this.requestData.delete(details.requestId);
      }
    }, 1000);
  }

  isApiRequest(url) {
    try {
      const urlObj = new URL(url);
      
      // Exclude JavaScript endpoints
      if (this.isJavaScriptEndpoint(url)) {
        return false;
      }
      
      return urlObj.pathname.includes('/api/') || 
             urlObj.hostname.includes('api.') ||
             this.hasApiHeaders(url);
    } catch {
      return false;
    }
  }

  isJavaScriptEndpoint(url) {
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname.toLowerCase();
      
      // Check for JavaScript file extensions
      if (pathname.endsWith('.js') || pathname.endsWith('.mjs') || pathname.endsWith('.jsx')) {
        return true;
      }
      
      // Check for JavaScript-related paths
      if (pathname.includes('/js/') || pathname.includes('/javascript/') || 
          pathname.includes('/assets/js/') || pathname.includes('/static/js/')) {
        return true;
      }
      
      // Check for common JS library patterns
      if (pathname.includes('jquery') || pathname.includes('bootstrap') || 
          pathname.includes('angular') || pathname.includes('react') || 
          pathname.includes('vue') || pathname.includes('lodash')) {
        return true;
      }
      
      return false;
    } catch {
      return false;
    }
  }

  hasApiHeaders(url) {
    // Additional logic to identify API requests
    return false;
  }

  processApiCall(requestData) {
    const key = `${requestData.method}:${requestData.path}`;
    
    if (!this.apiCalls.has(key)) {
      this.apiCalls.set(key, {
        method: requestData.method,
        path: requestData.path,
        examples: [],
        parameters: new Map(),
        responses: new Map(),
        requestBodySchema: null,
        servers: new Set()
      });
    }

    const apiCall = this.apiCalls.get(key);
    
    // Extract server info
    try {
      const url = new URL(requestData.url);
      apiCall.servers.add(`${url.protocol}//${url.host}`);
    } catch {}
    
    // Extract path parameters
    this.extractPathParameters(requestData.path, apiCall.parameters);
    
    // Extract query parameters with examples
    Object.entries(requestData.query).forEach(([param, value]) => {
      if (!apiCall.parameters.has(`query:${param}`)) {
        apiCall.parameters.set(`query:${param}`, {
          name: param,
          in: 'query',
          schema: SchemaGenerator.inferType(value),
          examples: []
        });
      }
      const paramInfo = apiCall.parameters.get(`query:${param}`);
      if (!paramInfo.examples.includes(value)) {
        paramInfo.examples.push(value);
      }
    });

    // Process request body
    if (requestData.body && ['POST', 'PUT', 'PATCH'].includes(requestData.method)) {
      try {
        const bodyData = typeof requestData.body === 'string' ? 
          JSON.parse(requestData.body) : requestData.body;
        const bodySchema = SchemaGenerator.generateSchema(bodyData);
        apiCall.requestBodySchema = this.mergeSchemas(apiCall.requestBodySchema, bodySchema);
      } catch {}
    }

    // Store example
    const example = {
      request: {
        headers: requestData.headers,
        query: requestData.query,
        body: requestData.body
      },
      response: {
        statusCode: requestData.statusCode,
        headers: requestData.responseHeaders,
        body: requestData.responseBody
      },
      timestamp: requestData.timestamp
    };
    
    apiCall.examples.push(example);

    // Store response info with schema
    if (!apiCall.responses.has(requestData.statusCode)) {
      apiCall.responses.set(requestData.statusCode, {
        examples: [],
        headers: new Set(),
        schema: null
      });
    }

    const responseInfo = apiCall.responses.get(requestData.statusCode);
    Object.keys(requestData.responseHeaders).forEach(header => {
      responseInfo.headers.add(header);
    });
    
    responseInfo.examples.push(example.response);
    
    // Generate response schema
    if (requestData.responseBody) {
      try {
        const responseSchema = SchemaGenerator.generateSchema(requestData.responseBody);
        responseInfo.schema = this.mergeSchemas(responseInfo.schema, responseSchema);
      } catch {}
    }
  }

  extractPathParameters(path, parameters) {
    const segments = path.split('/');
    segments.forEach((segment, index) => {
      if (this.isPathParameter(segment)) {
        const paramName = this.getParameterName(segment);
        if (!parameters.has(`path:${paramName}`)) {
          parameters.set(`path:${paramName}`, {
            name: paramName,
            in: 'path',
            required: true,
            schema: this.getParameterSchema(segment),
            examples: []
          });
        }
        const paramInfo = parameters.get(`path:${paramName}`);
        if (!paramInfo.examples.includes(segment)) {
          paramInfo.examples.push(segment);
        }
      }
    });
  }

  getParameterName(segment) {
    if (/^[0-9]+$/.test(segment)) return 'id';
    if (/^[a-f0-9-]{36}$/.test(segment)) return 'uuid';
    return 'id';
  }

  getParameterSchema(segment) {
    if (/^[0-9]+$/.test(segment)) return { type: 'integer' };
    if (/^[a-f0-9-]{36}$/.test(segment)) return { type: 'string', format: 'uuid' };
    return { type: 'string' };
  }

  mergeSchemas(schema1, schema2) {
    if (!schema1) return schema2;
    if (!schema2) return schema1;
    
    if (schema1.type !== schema2.type) {
      return { anyOf: [schema1, schema2] };
    }
    
    if (schema1.type === 'object' && schema2.type === 'object') {
      const properties = { ...schema1.properties };
      const required = new Set([...(schema1.required || [])]);
      
      for (const [key, value] of Object.entries(schema2.properties || {})) {
        if (properties[key]) {
          properties[key] = this.mergeSchemas(properties[key], value);
        } else {
          properties[key] = value;
        }
      }
      
      if (schema2.required) {
        schema2.required.forEach(field => {
          if (required.has(field)) {
            required.add(field);
          }
        });
      }
      
      return {
        type: 'object',
        properties,
        required: required.size > 0 ? Array.from(required) : undefined
      };
    }
    
    return schema1.format ? schema1 : schema2;
  }

  isPathParameter(segment) {
    // Skip API versions and short alphanumeric strings
    if (/^v[0-9]+$/i.test(segment) || segment.length < 4) return false;
    // Convert numeric IDs, UUIDs, and longer alphanumeric strings
    return /^[0-9]+$/.test(segment) || 
           /^[a-f0-9-]{36}$/.test(segment) ||
           (/^[a-zA-Z0-9_-]+$/.test(segment) && /[0-9]/.test(segment));
  }

  async generateOpenAPISpec(selectedServerUrl = null) {
    const spec = {
      openapi: "3.1.0",
      info: {
        title: "Generated API Specification",
        version: "1.0.0",
        description: "Auto-generated from intercepted API traffic",
        contact: {
          name: "API Spec Generator",
          url: "https://github.com/api-spec-generator"
        }
      },
      servers: [],
      paths: {},
      components: {
        schemas: {},
        examples: {}
      }
    };

    // Extract unique servers
    const servers = new Set();
    this.apiCalls.forEach(apiCall => {
      apiCall.servers.forEach(server => servers.add(server));
    });

    // If a specific server is selected, filter API calls for that server only
    if (selectedServerUrl) {
      spec.servers = [{ 
        url: selectedServerUrl,
        description: `Server at ${selectedServerUrl}`
      }];
      
      // Generate paths only for the selected server
      this.apiCalls.forEach((apiCall, key) => {
        if (apiCall.servers.has(selectedServerUrl)) {
          const path = this.normalizePathForOpenAPI(apiCall.path);
          
          if (!spec.paths[path]) {
            spec.paths[path] = {};
          }

          spec.paths[path][apiCall.method.toLowerCase()] = this.generateOperation(apiCall);
        }
      });
    } else {
      // Include all servers and paths (original behavior)
      spec.servers = Array.from(servers).map(url => ({ 
        url,
        description: `Server at ${url}`
      }));

      // Generate paths
      this.apiCalls.forEach((apiCall, key) => {
        const path = this.normalizePathForOpenAPI(apiCall.path);
        
        if (!spec.paths[path]) {
          spec.paths[path] = {};
        }

        spec.paths[path][apiCall.method.toLowerCase()] = this.generateOperation(apiCall);
      });
    }

    return spec;
  }

  getAvailableServers() {
    const servers = new Set();
    this.apiCalls.forEach(apiCall => {
      apiCall.servers.forEach(server => servers.add(server));
    });
    return Array.from(servers);
  }

  normalizePathForOpenAPI(path) {
    // Convert numeric IDs, UUIDs, and alphanumeric strings (excluding API versions and short strings)
    return path.replace(/\/[0-9]+/g, '/{id}')
               .replace(/\/[a-f0-9-]{36}/g, '/{uuid}')
               .replace(/\/([a-zA-Z0-9_-]*[0-9][a-zA-Z0-9_-]*)/g, (match, segment) => {
                 return /^v[0-9]+$/i.test(segment) || segment.length < 4 ? match : '/{id}';
               });
  }

  generateOperation(apiCall) {
    const operation = {
      summary: `${apiCall.method} ${apiCall.path}`,
      description: `Auto-generated endpoint for ${apiCall.method} ${apiCall.path}`,
      operationId: `${apiCall.method.toLowerCase()}_${apiCall.path.replace(/[^a-zA-Z0-9]/g, '_')}`,
      parameters: [],
      responses: {}
    };

    // Generate parameters
    apiCall.parameters.forEach((paramInfo, key) => {
      const param = {
        name: paramInfo.name,
        in: paramInfo.in,
        required: paramInfo.required || paramInfo.in === 'path',
        schema: paramInfo.schema
      };
      
      if (paramInfo.examples.length > 0) {
        param.example = paramInfo.examples[0];
        if (paramInfo.examples.length > 1) {
          param.examples = {};
          paramInfo.examples.forEach((example, index) => {
            param.examples[`example${index + 1}`] = {
              value: example,
              summary: `Example ${index + 1}`
            };
          });
        }
      }
      
      operation.parameters.push(param);
    });

    // Generate responses
    apiCall.responses.forEach((responseInfo, statusCode) => {
      const response = {
        description: this.getStatusDescription(statusCode),
        headers: {}
      };

      // Add response headers
      responseInfo.headers.forEach(header => {
        response.headers[header] = {
          schema: { type: 'string' }
        };
      });

      // Add response content
      if (responseInfo.schema) {
        response.content = {
          'application/json': {
            schema: responseInfo.schema
          }
        };
        
        // Add examples
        if (responseInfo.examples.length > 0) {
          response.content['application/json'].examples = {};
          responseInfo.examples.slice(0, 3).forEach((example, index) => {
            if (example.body) {
              try {
                const parsedBody = typeof example.body === 'string' ? 
                  JSON.parse(example.body) : example.body;
                response.content['application/json'].examples[`example${index + 1}`] = {
                  value: parsedBody,
                  summary: `Response example ${index + 1}`
                };
              } catch {}
            }
          });
        }
      }

      operation.responses[statusCode] = response;
    });

    // Add request body if POST/PUT/PATCH
    if (['POST', 'PUT', 'PATCH'].includes(apiCall.method) && apiCall.requestBodySchema) {
      operation.requestBody = {
        description: 'Request body',
        required: true,
        content: {
          'application/json': {
            schema: apiCall.requestBodySchema
          }
        }
      };
      
      // Add request examples
      const requestExamples = apiCall.examples
        .filter(ex => ex.request.body)
        .slice(0, 3);
        
      if (requestExamples.length > 0) {
        operation.requestBody.content['application/json'].examples = {};
        requestExamples.forEach((example, index) => {
          try {
            const parsedBody = typeof example.request.body === 'string' ? 
              JSON.parse(example.request.body) : example.request.body;
            operation.requestBody.content['application/json'].examples[`example${index + 1}`] = {
              value: parsedBody,
              summary: `Request example ${index + 1}`
            };
          } catch {}
        });
      }
    }

    return operation;
  }

  getStatusDescription(statusCode) {
    const descriptions = {
      200: 'OK',
      201: 'Created',
      204: 'No Content',
      400: 'Bad Request',
      401: 'Unauthorized',
      403: 'Forbidden',
      404: 'Not Found',
      500: 'Internal Server Error'
    };
    return descriptions[statusCode] || 'Response';
  }

  async toggleRecording() {
    this.isRecording = !this.isRecording;
    await chrome.storage.local.set({ isRecording: this.isRecording });
    
    if (this.isRecording) {
      this.startRecording();
    } else {
      this.stopRecording();
    }
    
    return this.isRecording;
  }

  async exportSpec(selectedServerUrl = null) {
    const spec = await this.generateOpenAPISpec(selectedServerUrl);
    return JSON.stringify(spec, null, 2);
  }

  handleResponseData(responseData) {
    // Find matching request by URL and method
    for (const [requestId, requestData] of this.responseData.entries()) {
      if (requestData.url === responseData.url && 
          requestData.method === responseData.method) {
        requestData.responseBody = responseData.body;
        this.processApiCall(requestData);
        this.responseData.delete(requestId);
        this.requestData.delete(requestId);
        break;
      }
    }
  }

  clearData() {
    this.apiCalls.clear();
    this.requestData.clear();
    this.responseData.clear();
  }
}

const apiSpecGenerator = new APISpecGenerator();

chrome.runtime.onInstalled.addListener(() => {
  apiSpecGenerator.init();
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  switch (request.action) {
    case 'toggle':
      apiSpecGenerator.toggleRecording().then(sendResponse);
      return true;
    case 'export':
      apiSpecGenerator.exportSpec(request.selectedServerUrl).then(sendResponse);
      return true;
    case 'getServers':
      sendResponse(apiSpecGenerator.getAvailableServers());
      break;
    case 'clear':
      apiSpecGenerator.clearData();
      sendResponse(true);
      break;
    case 'status':
      sendResponse({ 
        isRecording: apiSpecGenerator.isRecording,
        apiCount: apiSpecGenerator.apiCalls.size,
        requestCount: Array.from(apiSpecGenerator.apiCalls.values())
          .reduce((total, api) => total + api.examples.length, 0)
      });
      break;
    case 'responseData':
      apiSpecGenerator.handleResponseData(request.data);
      sendResponse(true);
      break;
  }
});