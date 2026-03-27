// Injected script to capture response bodies
(function() {
  const originalFetch = window.fetch;
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;

  // Helper function to check if URL is a JavaScript endpoint
  function isJavaScriptEndpoint(url) {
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

  // Intercept fetch requests
  window.fetch = async function(...args) {
    const response = await originalFetch.apply(this, args);
    
    if ((response.url.includes('/api/') || response.url.includes('api.')) && !isJavaScriptEndpoint(response.url)) {
      try {
        const clonedResponse = response.clone();
        const responseBody = await clonedResponse.text();
        
        window.dispatchEvent(new CustomEvent('apiResponse', {
          detail: {
            url: response.url,
            method: args[1]?.method || 'GET',
            status: response.status,
            headers: Object.fromEntries(response.headers.entries()),
            body: responseBody,
            timestamp: Date.now()
          }
        }));
      } catch (error) {
        console.warn('Failed to capture fetch response:', error);
      }
    }
    
    return response;
  };

  // Intercept XMLHttpRequest
  XMLHttpRequest.prototype.open = function(method, url, ...args) {
    this._method = method;
    this._url = url;
    return originalXHROpen.apply(this, [method, url, ...args]);
  };

  XMLHttpRequest.prototype.send = function(body) {
    const xhr = this;
    
    if (xhr._url && (xhr._url.includes('/api/') || xhr._url.includes('api.')) && !isJavaScriptEndpoint(xhr._url)) {
      const originalOnReadyStateChange = xhr.onreadystatechange;
      
      xhr.onreadystatechange = function() {
        if (xhr.readyState === 4) {
          try {
            const responseHeaders = {};
            const headerString = xhr.getAllResponseHeaders();
            if (headerString) {
              headerString.split('\r\n').forEach(line => {
                const [key, value] = line.split(': ');
                if (key && value) {
                  responseHeaders[key.toLowerCase()] = value;
                }
              });
            }

            window.dispatchEvent(new CustomEvent('apiResponse', {
              detail: {
                url: xhr._url,
                method: xhr._method,
                status: xhr.status,
                headers: responseHeaders,
                body: xhr.responseText,
                timestamp: Date.now()
              }
            }));
          } catch (error) {
            console.warn('Failed to capture XHR response:', error);
          }
        }
        
        if (originalOnReadyStateChange) {
          originalOnReadyStateChange.apply(this, arguments);
        }
      };
    }
    
    return originalXHRSend.apply(this, [body]);
  };
})();