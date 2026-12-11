# Provisioning Studio and Cloud Marketplace

## Architecture

Infrastructure, applications, agents, the Marketplace and CRM Simulator use the same lazy-loaded React wizard at `/app/provisioning`. Callers select the initial product and presentation mode through route state; they do not own a second provisioning form.

```mermaid
flowchart LR
  M[Marketplace / Instances / Apps / Agents / CRM] --> W[Shared Provisioning Wizard]
  W --> C[Authenticated IACoC BFF client]
  C -->|GET catalog, plans, images, networks, environments| I[IACP connection]
  C -->|POST instance or service| I
  I -->|operation / service evidence| C
  C --> W
  W -->|non-secret operation identifiers| S[Connection-scoped browser history]
```

The initial data comes from the existing BFF connection client: application catalog, plans, images, network profiles and logical environments. KVM uses the instance request contract. Nextcloud, n8n, Hermes Agent and OpenClaw use the service request contract. Product and image compatibility is filtered from the current connection's published catalog. A catalog entry whose create contract is not supported remains visible with an explicit status and cannot advance to deployment.

Application and agent fields are rendered from each product's `ui_schema`, including nested conditional visibility, enumerations, provider/model options, channel configuration and secret fields. The wizard does not fabricate options, prices, resource limits, DNS records or progress percentages. The DEV `lab` environment and allowed network profiles remain governed by the connected catalog and existing server policy.

The right-hand summary updates with the selected product, plan, image, network, domain, authentication mode and environment. The left stepper unlocks a section only after earlier required choices validate. Domain presentation cards are shown only when the product schema publishes those modes; `managed_auto`, `managed_custom`, use-instance-name and `external` are not inferred capabilities. A domain availability response marked provisional is shown as provisional and is not treated as a reservation.

The LIVE submission gate accepts an active DEV connection in either `active` or
`active-partial` status only when its mode is LIVE and an Administrator has
confirmed the single remote scope. IACP does not always publish `tenant_id` or
dependency evidence; their absence is represented by the partial status and is
not a second, impossible provisioning prerequisite. PROD remains locked.

## Request and credential handling

- A new deployment intent receives a UUID `Idempotency-Key`; an uncertain response can reuse the intent key. Successful and definitive 4xx responses clear the temporary key. KVM requests pass the key to the BFF's validated header path.
- Technical JSON and cURL previews redact root passwords, API keys, tokens, SSH public keys and other fields matching the existing secret policy. The BFF retains the privileged Control Plane Bearer.
- Passwords and BYOK values stay in component memory and are cleared after submission. They are not written to browser storage, query cache, the operation history or URL state.
- Browser persistence contains up to 20 connection-scoped deployment tracking records with the product/name, request time, resource ID, operation ID and idempotency key. It excludes payloads and credentials. `Deploy another` clears the active view while retaining history; a saved record can reopen the published operation or service status after reload.
- Operation and service status queries stop polling on published terminal states, pause in background tabs, slow to 15 seconds after an error, and pass TanStack Query's `AbortSignal` to the API client. Mutations are not automatically retried.

## CRM Simulator

Customer Experience and Technical Integration share the same wizard, catalog, validation, endpoint and mutation handler. CRM mode only offers Control Plane DEV connections; it does not inherit an active PROD selection from another module. Customer Experience keeps the technical preview collapsed; Technical Integration exposes it. The Simulator creates no CRM orders, subscriptions, billing records or customer identifiers.

## Reference comparison

The references were reviewed for interaction patterns, not copied as screens. Hostinger separates base OS templates from control panels and preinstalled applications, groups OS versions, and documents a resource-focused server overview with areas for access, security, OS, backups, Docker and DNS. Contabo's order flow separates product choice, server configuration and OS, then review; its panel guide informs the post-deployment management pattern. IACoC maps those ideas to catalog products, IACP-compatible plan/image cards, conditional configuration, a persistent summary, and resource details only where the API exposes them. The third-party [Contabo VPS setup guide](https://webshanks.com/contabo-vps-setup/) remains a linked reference; it was not needed to define an IACP capability.

Sources: [Hostinger OS templates](https://www.hostinger.com/support/1583571-what-are-the-available-operating-systems-for-vps-at-hostinger/), [Hostinger VPS setup flow](https://www.hostinger.com/support/1583582-how-and-why-to-purchase-vps-hosting-at-hostinger/), [Hostinger VPS dashboard](https://www.hostinger.com/support/5726606-how-to-use-the-vps-dashboard-in-hostinger/), [Contabo product order guide](https://help.contabo.com/en/support/solutions/articles/103000394299-how-to-order-a-contabo-product), [Contabo Control Panel overview](https://contabo.com/blog/ccp/).

The screen design remains within the existing IACoC Graphite/light theme and Cyberfuel navigation. It does not reproduce either vendor's logo, pricing, copy, checkout, purchase language or proprietary assets. IACP-published resource facts and logos have separate provenance in [product asset attribution](../static/branding/products/README.md) (path relative to repository root: `static/branding/products/README.md`).

## Visual and functional evidence

Playwright captures are in [`docs/evidence/provisioning/`](evidence/provisioning/README.md). The screenshots show Marketplace, product and OS selection, KVM review, Nextcloud/n8n configuration, Hermes OAuth and BYOK states, managed/custom/BYOD domains, CRM modes, operation follow-up, completion and AI Agent management at desktop, tablet and mobile sizes. The capture suite checks that mobile does not horizontally overflow.

All screenshots and E2E request/response fixtures are local browser tests. They prove the UI wiring and rendering only; they are not evidence of an IACP operation, an OAuth authorization, a valid provider key, DNS propagation, a TLS certificate or an agent inference. The active-partial scope regression capture is a fixture-only screenshot. Physical provisioning and lifecycle remain `NOT TESTED` until a disposable laboratory resource has been created and cleaned up with an authorized DEV connection.

In the validation build (`NODE_ENV=test`), the wizard lazy chunk is 114.87 KB
minified and the shared initial application chunk is 1,005.18 KB. In the
production OCI build, these are 62.62 KB and 687.49 KB respectively. The
production entry chunk still exceeds Vite's 500 KB warning threshold; reducing
the shared console bundle remains performance debt.
