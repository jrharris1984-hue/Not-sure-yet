# Ultra Studio desktop packaging

`scripts/build-desktop.ps1` builds the React frontend, packages the FastAPI backend with PyInstaller, and creates a Windows NSIS installer with Electron Builder.

The installed app uses SQLite under `%APPDATA%\Ultra Studio\data`, starts a local Ollama server when Ollama is installed, and starts Comfy Desktop when it is installed. Existing Docker data is not modified. Model downloads remain a separate setup step because the correct ComfyUI models depend on the selected workflow and available GPU storage.
