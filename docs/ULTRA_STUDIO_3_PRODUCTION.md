# Ultra Studio 3 production stack

This stack serves the React production build with Nginx, proxies same-origin `/api` requests to FastAPI, and keeps MongoDB private inside the Compose network. The frontend is published on port `3013` for the existing Tailscale access path; the backend health/API port is restricted to localhost on `8013`.

## Data promotion

By default, production reuses the tested Studio 3 Mongo and render volumes:

- `ultra-studio3-test_studio3_test_mongo`
- `ultra-studio3-test_studio3_test_renders`

The database name remains `ultra_studio3_test` so the app opens the tested settings, prompt catalog, characters, and queue history. These volumes are declared external, so Compose stops with an error if they do not exist instead of silently creating an empty database. The promotion script verifies both volumes, stops the test containers without deleting them, writes compressed volume backups under `backups/ultra-studio3-production/`, then starts production and checks Nginx, FastAPI, and MongoDB health. On a failed smoke check it stops the production stack and restarts the test stack. It never removes volumes.

The ComfyUI output directory is a bind mount, not a Docker volume. Set `COMFYUI_HOST_OUTPUT_DIR` to the actual Windows folder. The default expected on this PC is `G:\Comfy.ui\output`; the directory must already exist. This is required for Gallery file deletion to work.

## Promote on Windows

After updating the `Not-sure-yet` checkout to the validated `main` commit, run in PowerShell:

```powershell
cd C:\Users\jrhar\Not-sure-yet
git pull --ff-only origin main
.\scripts\Promote-UltraStudio3.ps1
```

The script checks Docker Desktop, verifies the two existing test volumes, creates local compressed backups, and performs the cutover. If the production health check fails, it restores the test stack automatically. Use `-RollbackToTest` to intentionally return to the test Compose stack:

```powershell
.\scripts\Promote-UltraStudio3.ps1 -RollbackToTest
```

After promotion, verify `http://localhost:3013`, then test the Tailscale mobile URL, ComfyUI image generation, and Gallery deletion. The script deliberately leaves the older Studio containers and all their data untouched until those manual checks pass. Do not use `docker compose down --volumes` during cleanup.

## Legacy cleanup

Once mobile and local smoke checks pass, stop each older Compose project using its own Compose file and project name. Keep the old Mongo bind directory and any Docker volumes until a restore from the Studio 3 backup has been confirmed. Delete only remote branches that are merged into `main` and have no open pull request; keep open PR heads until they are closed or their unique changes are accounted for.
