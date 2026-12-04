"""Install two Scout profiles alongside existing Hermes profiles."""
import argparse
import os
import shutil
import sys
import tempfile
from pathlib import Path

from ruamel.yaml import YAML
from scout_server import DEFAULT_SITE, TRUSTED_SITES

HERE = Path(__file__).resolve().parent


def install(root, origin):
    yaml = YAML(typ="safe")
    yaml.default_flow_style = False
    for role in ("editor", "writer"):
        directory = root / "profiles" / f"scout-{role}"
        directory.mkdir(parents=True, mode=0o700, exist_ok=True)
        config_file = directory / "config.yaml"
        source = (HERE / f"{role}.md").read_text()
        soul = directory / "SOUL.md"
        if soul.exists() and soul.read_text() != source:
            raise ValueError(f"{soul} has local edits. Reconcile this role before installing.")
        config = (yaml.load(config_file.read_text()) or {}) if config_file.exists() else {}
        servers = config.setdefault("mcp_servers", {})
        existing = servers.get("scout", {})
        if existing and str(HERE / "scout_server.py") not in existing.get("args", []):
            raise ValueError(f"{config_file} already has a different scout MCP server.")
        servers["scout"] = {"command": sys.executable,
                            "args": [str(HERE / "scout_server.py"), "--role", role,
                                     "--profile", str(directory), "--origin", origin]}
        network_env = {key: os.environ[key] for key in ("HTTPS_PROXY", "NO_PROXY", "SSL_CERT_FILE")
                       if os.environ.get(key)}
        if network_env:
            servers["scout"]["env"] = network_env
        for platform in ("cli", "cron"):
            config.setdefault("platform_toolsets", {})[platform] = ["web", "mcp-scout"]
        with tempfile.NamedTemporaryFile("w", dir=directory, delete=False) as handle:
            yaml.dump(config, handle)
        os.replace(handle.name, config_file)
        if not soul.exists():
            shutil.copyfile(HERE / f"{role}.md", soul)
        print(f"Configured {directory.name} in {directory}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path, help="Hermes root containing the profiles/ directory")
    parser.add_argument("--origin", choices=sorted(TRUSTED_SITES), default=DEFAULT_SITE)
    args = parser.parse_args()
    install(args.root.expanduser().resolve(), args.origin)
