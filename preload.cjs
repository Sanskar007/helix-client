const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  isMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  applyTheme: (theme) => ipcRenderer.send('apply-theme', theme),
  onMaximizedChange: (callback) => {
    const subscription = (event, isMaximized) => callback(isMaximized);
    ipcRenderer.on('window-maximized-change', subscription);
    return () => {
      ipcRenderer.removeListener('window-maximized-change', subscription);
    };
  },
  fetchGemini: (url, options) => ipcRenderer.invoke('fetch-gemini', { url, options }),
  streamGemini: (id, url, options, callbacks) => {
    const chunkHandler = (event, chunk) => callbacks.onChunk(chunk);
    const endHandler = () => { cleanup(); callbacks.onEnd(); };
    const errorHandler = (event, error) => { cleanup(); callbacks.onError(error); };

    const cleanup = () => {
      ipcRenderer.removeListener(`gemini-stream-chunk-${id}`, chunkHandler);
      ipcRenderer.removeListener(`gemini-stream-end-${id}`, endHandler);
      ipcRenderer.removeListener(`gemini-stream-error-${id}`, errorHandler);
    };

    ipcRenderer.on(`gemini-stream-chunk-${id}`, chunkHandler);
    ipcRenderer.on(`gemini-stream-end-${id}`, endHandler);
    ipcRenderer.on(`gemini-stream-error-${id}`, errorHandler);

    ipcRenderer.send('gemini-stream-request', { id, url, options });
    return cleanup;
  }
});
