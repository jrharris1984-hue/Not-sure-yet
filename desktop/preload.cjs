const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('ultraStudioDesktop', { version: '1.0.0' });
