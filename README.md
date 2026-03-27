# API Spec Generator Chrome Extension

A Chrome extension that intercepts live API traffic and automatically generates OpenAPI 3.1 specifications.

## Features

- **Live API Traffic Interception**: Captures HTTP requests and responses in real-time
- **Smart JavaScript Filtering**: Automatically excludes JavaScript files and assets from capture
- **Server URL Selection**: Choose specific server URLs when multiple are detected
- **Dynamic Schema Inference**: Automatically infers data types, formats, and validation rules
- **OpenAPI 3.1 Generation**: Creates well-structured API specifications
- **Request/Response Examples**: Includes actual examples from captured traffic
- **Parameter Detection**: Identifies path parameters, query parameters, and request bodies
- **Response Analysis**: Captures status codes, headers, and response bodies

## Installation

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" in the top right
3. Click "Load unpacked" and select the `APIspec` folder
4. The extension icon will appear in your browser toolbar

## Usage

1. **Start Recording**: Click the extension icon and press "Start Recording"
2. **Browse APIs**: Navigate to websites and use applications that make API calls
3. **Stop Recording**: Click "Stop Recording" when you've captured enough traffic
4. **Export Specification**: Click "Export OpenAPI Spec"
   - If multiple server URLs are detected, you'll be prompted to select one
   - The generated specification will include only endpoints for the selected server
5. **Clear Data**: Use "Clear Data" to reset captured information

## How It Works

### Traffic Interception
- Uses Chrome's `webRequest` API to capture HTTP requests and responses
- Injects scripts to capture response bodies from fetch() and XMLHttpRequest calls
- Filters traffic to focus on API endpoints (URLs containing '/api/' or 'api.')
- **Smart Filtering**: Automatically excludes JavaScript endpoints:
  - Files ending with `.js`, `.mjs`, `.jsx`
  - Paths containing `/js/`, `/javascript/`, `/assets/js/`, `/static/js/`
  - Common JS libraries (jQuery, Bootstrap, Angular, React, Vue, Lodash)

### Schema Generation
- Analyzes JSON request/response bodies to infer data types
- Detects common formats (dates, emails, UUIDs, URIs)
- Generates enum values for fields with limited value sets
- Merges multiple examples to create comprehensive schemas

### OpenAPI Generation
- Creates OpenAPI 3.1 compliant specifications
- Organizes endpoints by HTTP method and path
- Includes parameter definitions, request bodies, and response schemas
- Adds examples from actual captured traffic

## Generated Specification Structure

```json
{
  "openapi": "3.1.0",
  "info": {
    "title": "Generated API Specification",
    "version": "1.0.0",
    "description": "Auto-generated from intercepted API traffic"
  },
  "servers": [...],
  "paths": {
    "/api/endpoint": {
      "get": {
        "summary": "GET /api/endpoint",
        "parameters": [...],
        "responses": {
          "200": {
            "description": "OK",
            "content": {
              "application/json": {
                "schema": {...},
                "examples": {...}
              }
            }
          }
        }
      }
    }
  },
  "components": {
    "schemas": {...}
  }
}
```

## Supported Features

### Request Analysis
- HTTP methods (GET, POST, PUT, DELETE, PATCH, etc.)
- Path parameters (automatically detected from URLs)
- Query parameters
- Request headers
- Request bodies (JSON, form data)

### Response Analysis
- Status codes
- Response headers
- Response bodies (JSON, text)
- Content types
- Timing information

### Schema Inference
- **Primitive Types**: string, number, integer, boolean, null
- **Formats**: date, date-time, email, uri, uuid, byte
- **Complex Types**: objects, arrays
- **Validation**: minLength, maxLength, pattern, minimum, maximum
- **Enums**: Automatically detected for fields with limited values

### Path Parameter Detection
- Numeric IDs (`/users/123` → `/users/{id}`)
- UUIDs (`/items/550e8400-e29b-41d4-a716-446655440000` → `/items/{uuid}`)
- Long alphanumeric strings (`/tokens/abc123def456` → `/tokens/{param}`)

## Privacy & Security

- All data processing happens locally in your browser
- No data is sent to external servers
- Captured API traffic is stored temporarily in Chrome's local storage
- Data is cleared when you use the "Clear Data" function or uninstall the extension

## Limitations

- Only captures traffic from the current browser session
- Cannot capture traffic from other applications or system-level requests
- Response body capture requires JavaScript-based requests (fetch, XMLHttpRequest)
- Some authenticated APIs may require manual header configuration
- JavaScript endpoints are automatically filtered out (by design)
- Server selection is required when multiple server URLs are detected

## Troubleshooting

### No API Calls Captured
- Ensure recording is active (green status)
- Check that the website uses JavaScript for API calls
- Verify URLs contain '/api/' or start with 'api.'
- Ensure the URLs are not JavaScript files (these are automatically filtered)
- Check that the API endpoints don't match JavaScript filtering patterns

### Missing Response Bodies
- Some APIs may use non-standard request methods
- CORS policies might block response access
- Try refreshing the page after starting recording

### Export Issues
- Ensure you have captured some API traffic before exporting
- Check browser download permissions
- Try clearing data and recapturing if export seems incomplete

## Development

The extension consists of:
- `manifest.json`: Extension configuration
- `background.js`: Main traffic interception logic
- `content.js`: Content script injection
- `injected.js`: Response body capture
- `popup.html/js`: User interface
- `schema-generator.js`: Dynamic schema inference

## Contributing

Feel free to submit issues and enhancement requests!