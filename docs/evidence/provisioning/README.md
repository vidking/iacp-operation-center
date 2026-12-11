# Provisioning visual evidence

Generated from Chromium by `tests/e2e/provisioning-catalog.spec.ts` using local Playwright route fixtures. The fixtures are visible in test source; they never run in the application runtime and do not make real Control Plane calls. No client credentials are present in the images.

## Captures

| View | Evidence |
| --- | --- |
| Marketplace · 1920 × 1080 · Graphite | [marketplace-desktop-1920-graphite.png](marketplace-desktop-1920-graphite.png) |
| Marketplace · 1440 × 900 · Graphite | [marketplace-desktop-1440-graphite.png](marketplace-desktop-1440-graphite.png) |
| Marketplace · 1440 × 900 · Light | [marketplace-desktop-1440-light.png](marketplace-desktop-1440-light.png) |
| Marketplace · 768 × 1024 | [marketplace-tablet-768.png](marketplace-tablet-768.png) |
| Marketplace · 390 × 844 | [marketplace-mobile-390.png](marketplace-mobile-390.png) |
| KVM plan comparison | [kvm-plan-selection-1440.png](kvm-plan-selection-1440.png) |
| KVM compatible image choices | [kvm-image-selection-1440.png](kvm-image-selection-1440.png) |
| KVM request review, secrets redacted | [kvm-review-redacted-1440.png](kvm-review-redacted-1440.png) |
| Confirmed DEV scope with unpublished optional tenant ID | [active-partial-scope-live-ready-fixture.png](active-partial-scope-live-ready-fixture.png) |
| Nextcloud application configuration | [nextcloud-application-configuration.png](nextcloud-application-configuration.png) |
| n8n application configuration | [n8n-application-configuration.png](n8n-application-configuration.png) |
| Hermes OAuth | [hermes-oauth-agent-configuration.png](hermes-oauth-agent-configuration.png) |
| Hermes BYOK field, empty | [hermes-byok-empty-secret.png](hermes-byok-empty-secret.png) |
| Managed custom subdomain and availability evidence | [hermes-managed-custom-domain.png](hermes-managed-custom-domain.png) |
| Bring Your Own Domain | [hermes-byod-domain.png](hermes-byod-domain.png) |
| OpenClaw agent configuration | [openclaw-agent-configuration.png](openclaw-agent-configuration.png) |
| Accepted operation timeline | [provisioning-timeline-running-fixture.png](provisioning-timeline-running-fixture.png) |
| Completed operation result | [deployment-result-ready-fixture.png](deployment-result-ready-fixture.png) |
| Hermes accepted request and completion | [hermes-provisioning-accepted-fixture.png](hermes-provisioning-accepted-fixture.png), [hermes-deployment-result-fixture.png](hermes-deployment-result-fixture.png) |
| CRM Simulator modes | [crm-customer-experience.png](crm-customer-experience.png), [crm-technical-integration.png](crm-technical-integration.png) |
| AI Agent fleet and detail | [ai-agent-management-inventory.png](ai-agent-management-inventory.png), [ai-agent-management-detail.png](ai-agent-management-detail.png) |

## Comparison with the supplied configurators

The Marketplace borrows the reference pattern of selecting a product first, then narrowing choices to compatible plans and operating systems. Its summary remains visible beside the work area on wide screens; mobile moves the summary above the stepper and keeps all controls reachable. Agent authentication and domain choices appear only when the IACP catalog schema exposes them. Deployment completion uses IACP status fields and event evidence instead of a synthetic percentage.

The images use IACoC's Graphite/light themes, Cyberfuel shell and locally attributed product marks. No Hostinger or Contabo marks, prices, copy or product promises are reproduced. `deployment-result-ready-fixture.png` and the running timeline are local fixture states, not evidence of a real provisioned VM or service.
