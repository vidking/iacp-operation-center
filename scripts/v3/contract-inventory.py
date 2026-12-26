#!/usr/bin/env python3
"""Genera docs/v3/01-INVENTARIO_CONTRATO.md desde un OpenAPI de IACP (solo lectura)."""

import hashlib
import json
import re
import sys

METHODS = ('get', 'post', 'put', 'patch', 'delete')

# (módulo de IACoC 3.0, patrón de ruta). Gana la primera coincidencia.
MODULES = [
    ('Fuera del portal (interno o certificación)',
     r'health|guest-delegations|test-campaigns|router-reconciliation|workers|/observability|/operations|reconcile|/provision$|delegations|retained-addresses'),
    ('Docker Manager', r'/docker/'),
    ('Variables y credenciales', r'/environment|/credentials|access-link|root-password|/reauthenticate|/connections|device-login|subscription'),
    ('Terminal', r'console-sessions|tls-ca'),
    ('Dominios', r'/domains'),
    ('Seguridad y acceso', r'firewall|ssh-keys'),
    ('Snapshots', r'snapshot'),
    ('Monitorización y actividad', r'metrics|audit|/events|guest-operations/'),
    ('Sistema operativo y aplicación', r'reinstall|/releases|release-operations|guest-operations|application/removal|/management|/applications$|capabilities|/deliver'),
    ('Aprovisionamiento', r'provisioning|/plans|/images|network-profiles|/network$|environments|application-schemas|/applications|agent-providers|service-jobs'),
    ('Inventario y energía', r'/instances|/service-instances|/power|hostname|/network'),
]


def module(path):
    return next((name for name, pattern in MODULES if re.search(pattern, path)), 'Sin clasificar')


def typed(operation):
    for code, response in operation.get('responses', {}).items():
        if code.startswith('2'):
            for content in response.get('content', {}).values():
                schema = content.get('schema') or {}
                if '$ref' in schema or 'properties' in schema or 'items' in schema:
                    return True
            if code == '204':
                return True
    return False


def main(source, target):
    raw = open(source, 'rb').read()
    spec = json.loads(raw)
    groups = {}
    for path, item in spec['paths'].items():
        for method, operation in item.items():
            if method in METHODS:
                summary = (operation.get('summary') or '').replace('|', '/')
                groups.setdefault(module(path), []).append((path, method.upper(), summary, typed(operation)))
    total = sum(len(rows) for rows in groups.values())
    untyped = sum(not row[3] for rows in groups.values() for row in rows)
    out = [
        '# IACoC 3.0 — Inventario del contrato', '',
        f'Fuente: `{source.split("/")[-1]}` (SHA-256 `{hashlib.sha256(raw).hexdigest()[:16]}…`), candidata de IACP '
        '**todavía sin certificar**. Se regenera con `python3 -I scripts/v3/contract-inventory.py` al recibir el '
        'contrato certificado.', '',
        f'{len(spec["paths"])} rutas, {total} operaciones. {untyped} no declaran el esquema de su respuesta (∅).', '',
        '| Módulo | Operaciones | Sin esquema |', '| --- | ---: | ---: |',
    ]
    order = [name for name, _ in MODULES] + ['Sin clasificar']
    for name in order:
        if name in groups:
            out.append(f'| {name} | {len(groups[name])} | {sum(not r[3] for r in groups[name])} |')
    for name in order:
        if name not in groups:
            continue
        out += ['', f'## {name}', '', '| Método | Ruta | Resumen | Respuesta |', '| --- | --- | --- | --- |']
        out += [f'| {m} | `{p}` | {s} | {"tipada" if t else "∅"} |' for p, m, s, t in sorted(groups[name])]
    open(target, 'w').write('\n'.join(out) + '\n')
    print(total, untyped, {name: len(rows) for name, rows in groups.items()})


main(sys.argv[1], sys.argv[2])
