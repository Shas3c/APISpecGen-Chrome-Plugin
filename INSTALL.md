# Installation Guide

## Quick Start

1. **Open Chrome Extensions**
   - Navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right)

2. **Load Extension**
   - Click "Load unpacked"
   - Select the `APIspec` folder
   - Extension will appear in toolbar

3. **Start Capturing**
   - Click extension icon
   - Press "Start Recording"
   - Browse websites with API calls
   - Press "Stop Recording" when done
   - Click "Export OpenAPI Spec" to download

## Features Included

✅ **Live API Traffic Interception**
- Captures HTTP requests/responses in real-time
- Works with fetch() and XMLHttpRequest calls
- Automatic API endpoint detection

✅ **Dynamic Schema Generation**
- Infers data types from actual responses
- Detects formats (date, email, UUID, URI)
- Generates enum values for limited sets
- Creates comprehensive object schemas

✅ **OpenAPI 3.1 Specification**
- Full OpenAPI 3.1 compliant output
- Request/response examples from real traffic
- Parameter detection (path, query, body)
- Multiple response status codes

✅ **Smart Parameter Detection**
- Path parameters: `/users/123` → `/users/{id}`
- UUIDs: `/items/{uuid}`
- Query parameters with examples
- Request body schemas

## Example Output

The extension generates specifications like:

```json
{
  "openapi": "3.1.0",
  "info": {
    "title": "Generated API Specification",
    "version": "1.0.0"
  },
  "paths": {
    "/api/users/{id}": {
      "get": {
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": { "type": "integer" },
            "example": 123
          }
        ],
        "responses": {
          "200": {
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "id": { "type": "integer" },
                    "name": { "type": "string" },
                    "email": { "type": "string", "format": "email" }
                  }
                },
                "examples": {
                  "example1": {
                    "value": {
                      "id": 123,
                      "name": "John Doe",
                      "email": "john@example.com"
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}
```

## Troubleshooting

**No APIs captured?**
- Ensure recording is active (green status)
- Check URLs contain '/api/' or start with 'api.'
- Try refreshing page after starting recording

**Missing response data?**
- Some APIs may use non-standard methods
- CORS policies might block access
- Extension works best with JavaScript-based requests

**Export not working?**
- Ensure some API traffic was captured
- Check browser download permissions
- Try clearing data and recapturing

## Privacy

- All processing happens locally in browser
- No data sent to external servers
- Data cleared when extension is uninstalled