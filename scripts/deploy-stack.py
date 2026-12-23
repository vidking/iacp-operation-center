"""Cambia solo la imagen de la Stack de laboratorio `iac-oc` y vuelve atrás si no queda sana.

El token se lee de `.secrets.txt` y solo viaja en una cabecera; nunca se imprime.
"""

import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

PORTAINER = "https://portainer.cyberfuel.com"
STACK_NAME = "iac-oc"
HEALTH = "https://iacoc.cyberfuel.com/health/ready"
IMAGE = re.compile(r"^scm\.cyberfuel\.com/cyberfuel/iacoc@(sha256:[0-9a-f]{64})$")


def token():
    for line in Path(__file__).resolve().parent.parent.joinpath(".secrets.txt").read_text().splitlines():
        if line.strip().startswith("ptr_"):
            return line.strip()
    sys.exit("No hay token de Portainer en .secrets.txt")


def call(key, path, method="GET", body=None):
    request = urllib.request.Request(
        PORTAINER + path,
        data=None if body is None else json.dumps(body).encode(),
        method=method,
        headers={"X-API-Key": key, "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=480) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        # El cuerpo puede repetir variables de la Stack: solo se informa el código.
        raise RuntimeError(f"Portainer respondió HTTP {error.code} en {method} {path}") from None


def healthy(key, endpoint, digest, attempts=36):
    query = "%7B%22label%22%3A%5B%22com.docker.compose.project%3D" + STACK_NAME + "%22%5D%7D"
    for _ in range(attempts):
        time.sleep(5)
        try:
            containers = call(key, f"/api/endpoints/{endpoint}/docker/containers/json?all=1&filters={query}")
            running = containers and all(
                c["State"] == "running" and "(healthy)" in c["Status"] and c["Image"].endswith(digest)
                for c in containers
            )
            if running and urllib.request.urlopen(HEALTH, timeout=15).status == 200:
                return True
        except (RuntimeError, OSError):
            continue
    return False


def mounts(key, endpoint):
    volumes = call(key, f"/api/endpoints/{endpoint}/docker/volumes")["Volumes"] or []
    return {v["Name"] for v in volumes if v["Name"].startswith(STACK_NAME + "_")}


def main():
    match = IMAGE.match(sys.argv[1] if len(sys.argv) > 1 else "")
    if not match:
        sys.exit("Indique la imagen por digest: scm.cyberfuel.com/cyberfuel/iacoc@sha256:…")
    image, digest = sys.argv[1], match.group(1)
    key = token()
    stack = next(s for s in call(key, "/api/stacks") if s["Name"] == STACK_NAME)
    path, endpoint = f"/api/stacks/{stack['Id']}", stack["EndpointId"]
    compose = call(key, path + "/file")["StackFileContent"]
    before = stack["Env"]
    previous = {e["name"]: e["value"] for e in before}
    volumes = mounts(key, endpoint)
    if not volumes:
        sys.exit("No se encontraron los volúmenes de la Stack; no se cambia nada.")

    def apply(env):
        call(key, f"{path}?endpointId={endpoint}", "PUT",
             {"stackFileContent": compose, "env": env, "prune": False, "pullImage": True})

    values = {"IACOC_IMAGE": image, "IACOC_IMAGE_DIGEST": digest}
    print("Anterior:", previous.get("IACOC_IMAGE"))
    try:
        apply([{"name": e["name"], "value": values.get(e["name"], e["value"])} for e in before])
        ok = healthy(key, endpoint, digest)
    except RuntimeError as error:
        print(error)
        ok = False
    if ok and volumes <= mounts(key, endpoint):
        print("Desplegada y sana:", image)
        print("Volúmenes conservados:", ", ".join(sorted(volumes)))
        return
    print("No quedó sana: se restaura la imagen anterior.")
    apply(before)
    restored = healthy(key, endpoint, previous.get("IACOC_IMAGE_DIGEST", ""))
    sys.exit("Rollback " + ("completado." if restored else "SIN CONFIRMAR: revise la Stack."))


if __name__ == "__main__":
    main()
