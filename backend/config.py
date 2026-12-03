"""Small, shared runtime configuration helpers for the Ultra Studio backend."""

import os


def cors_middleware_options() -> dict[str, object]:
    """Return normalized CORS options after dotenv and process env are loaded.

    A wildcard keeps the existing local-development behavior, but uses an origin
    regex so credentialed browser requests receive an explicit reflected origin.
    Prefer listing exact origins in CORS_ORIGINS for normal use.
    """
    raw_origins = os.environ.get("CORS_ORIGINS", "*")
    origins = [origin.strip().rstrip("/") for origin in raw_origins.split(",") if origin.strip()]
    if not origins:
        origins = ["*"]

    options: dict[str, object] = {
        "allow_credentials": True,
        "allow_methods": ["*"],
        "allow_headers": ["*"],
        "expose_headers": ["X-Ultra-Research-Result"],
    }
    if "*" in origins:
        options["allow_origin_regex"] = ".*"
    else:
        options["allow_origins"] = origins
    return options
