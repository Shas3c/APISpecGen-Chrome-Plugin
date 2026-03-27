// Content script to inject response body capture
(function() {
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('injected.js');
  script.onload = function() {
    this.remove();
  };
  (document.head || document.documentElement).appendChild(script);

  // Listen for response data from injected script
  window.addEventListener('apiResponse', function(event) {
    chrome.runtime.sendMessage({
      action: 'responseData',
      data: event.detail
    });
  });
})();