// Generado desde el OpenAPI técnico actual de ControlPlaneV2. CRM/comercial no forma parte de V2.
export interface paths {
  '/health/live': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['live_health_live_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/health/ready': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['ready_health_ready_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/agent-providers/models': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['agent_provider_models_v1_agent_providers_models_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/application-schemas': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['application_schemas_v1_application_schemas_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/application-schemas/{application_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['application_schema_v1_application_schemas__application_id__get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/applications': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['applications_catalog_v1_applications_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/audit/requests': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listRequestAudit'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/domains/availability': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['domain_availability_v1_domains_availability_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/environments': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listEnvironments'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/events': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listEvents'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/events/feed': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listEventFeed'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/events/head': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getEventsHead'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/events/stream': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['streamEvents'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/guest-delegations/{grant_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['get_delegation_challenge_v1_guest_delegations__grant_id__get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/guest-delegations/{grant_id}/claim': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['claim_delegation_v1_guest_delegations__grant_id__claim_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/guest-delegations/{grant_id}/result': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['submit_delegation_result_v1_guest_delegations__grant_id__result_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/guest-delegations/{grant_id}/start': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['start_delegation_v1_guest_delegations__grant_id__start_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/guest-operations/{guest_operation_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['guest_operation_v1_guest_operations__guest_operation_id__get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/images': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listImages'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listInstances'];
    put?: never;
    post: operations['createInstance'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstance'];
    put?: never;
    post?: never;
    delete: operations['deleteInstance'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/applications': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['install_application_on_instance_v1_instances__instance_id__applications_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/capabilities': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstanceCapabilities'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/console-sessions': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listConsoleSessions'];
    put?: never;
    post: operations['createConsoleSession'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/console-sessions/{session_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getConsoleSession'];
    put?: never;
    post?: never;
    delete: operations['closeConsoleSession'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/dns/reconcile': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['reconcile_instance_dns_v1_instances__instance_id__dns_reconcile_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/operations': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['operateInstanceDocker'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/projects': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listInstanceDockerProjects'];
    put?: never;
    post: operations['createInstanceDockerProject'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/projects/{name}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstanceDockerProject'];
    put: operations['updateInstanceDockerProject'];
    post?: never;
    delete: operations['deleteInstanceDockerProject'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/projects/{name}/environment': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch: operations['updateInstanceDockerEnvironment'];
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/projects/{name}/environment/{variable}/reveal': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['revealInstanceDockerVariable'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/projects/{name}/revisions': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listInstanceDockerRevisions'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/projects/{name}/revisions/{revision}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstanceDockerRevision'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/projects/{name}/routes': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listInstanceDockerRoutes'];
    put?: never;
    post: operations['createInstanceDockerRoute'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/projects/{name}/routes/{route_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstanceDockerRoute'];
    put?: never;
    post?: never;
    delete: operations['deleteInstanceDockerRoute'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/projects/{name}/routes/{route_id}/publish': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['publishInstanceDockerRoute'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/docker/projects/validate': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['validateInstanceDockerProject'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/firewall': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstanceFirewall'];
    put: operations['setInstanceFirewall'];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/firewall/rules': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['addInstanceFirewallRule'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/firewall/rules/{rule_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put: operations['updateInstanceFirewallRule'];
    post?: never;
    delete: operations['removeInstanceFirewallRule'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/metrics': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstanceMetrics'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/network': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstanceNetwork'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/power': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstancePower'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/power/reboot': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['rebootInstance'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/power/shutdown': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['shutdownInstance'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/power/start': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['startInstance'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/provision': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['provisionInstance'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/reconcile': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['reconcileInstance'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/reinstall': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['reinstallInstance'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/reinstall-impact': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getReinstallImpact'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/reinstall/{operation_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getReinstall'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/root-password': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstanceRootPassword'];
    put: operations['setInstanceRootPassword'];
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/snapshot-operations/{operation_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getInstanceSnapshotOperation'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/snapshots': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listInstanceSnapshots'];
    put?: never;
    post: operations['createInstanceSnapshot'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/snapshots/{name}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations['deleteInstanceSnapshot'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/snapshots/{name}/restore': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['restoreInstanceSnapshot'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/ssh-keys': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listInstanceSshKeys'];
    put?: never;
    post: operations['addInstanceSshKey'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/instances/{instance_id}/ssh-keys/{key_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations['removeInstanceSshKey'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/network-profiles': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listNetworkProfiles'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/network/retained-addresses': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['retained_addresses_v1_network_retained_addresses_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/observability': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getObservability'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/operations': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listOperations'];
    put?: never;
    post: operations['enqueueOperation'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/operations/{operation_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getOperation'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/plans': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listPlans'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/provisioning-catalog': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['provisioning_catalog_v1_provisioning_catalog_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/router-reconciliation/{service_id}/{router_reference}/confirm': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['confirm_router_revocation_v1_router_reconciliation__service_id___router_reference__confirm_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/router-reconciliation/{service_id}/{router_reference}/verify': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['verify_router_binding_v1_router_reconciliation__service_id___router_reference__verify_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/router-reconciliation/pending': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['pending_router_revocations_v1_router_reconciliation_pending_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['list_service_instances_v1_service_instances_get'];
    put?: never;
    post: operations['create_service_instance_v1_service_instances_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['get_service_instance_v1_service_instances__service_id__get'];
    put?: never;
    post?: never;
    delete: operations['delete_service_instance_v1_service_instances__service_id__delete'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/access-link': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['create_access_link_v1_service_instances__service_id__access_link_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/access-link/{guest_operation_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['read_access_link_v1_service_instances__service_id__access_link__guest_operation_id__get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/application/removal': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['application_removal_impact_v1_service_instances__service_id__application_removal_get'];
    put?: never;
    post: operations['remove_application_v1_service_instances__service_id__application_removal_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/connections': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['configure_service_connections_v1_service_instances__service_id__connections_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/credentials': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['retrieve_service_credentials_v1_service_instances__service_id__credentials_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/delegations': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['service_delegations_v1_service_instances__service_id__delegations_get'];
    put?: never;
    post: operations['delegate_owner_action_v1_service_instances__service_id__delegations_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/delegations/{grant_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations['revoke_delegation_v1_service_instances__service_id__delegations__grant_id__delete'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/delegations/{grant_id}/reconcile': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['reconcile_delegation_v1_service_instances__service_id__delegations__grant_id__reconcile_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/deliver': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['deliver_service_v1_service_instances__service_id__deliver_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/operations': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['docker_operation_v1_service_instances__service_id__docker_operations_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/projects': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['docker_project_list_v1_service_instances__service_id__docker_projects_get'];
    put?: never;
    post: operations['docker_project_create_v1_service_instances__service_id__docker_projects_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/projects/{name}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['docker_project_read_v1_service_instances__service_id__docker_projects__name__get'];
    put: operations['docker_project_update_v1_service_instances__service_id__docker_projects__name__put'];
    post?: never;
    delete: operations['docker_project_delete_v1_service_instances__service_id__docker_projects__name__delete'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/projects/{name}/environment': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch: operations['docker_project_environment_v1_service_instances__service_id__docker_projects__name__environment_patch'];
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/projects/{name}/environment/{variable}/reveal': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['docker_project_reveal_v1_service_instances__service_id__docker_projects__name__environment__variable__reveal_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/projects/{name}/revisions': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['docker_project_revisions_v1_service_instances__service_id__docker_projects__name__revisions_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/projects/{name}/revisions/{revision}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['docker_project_revision_v1_service_instances__service_id__docker_projects__name__revisions__revision__get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/projects/{name}/routes': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listDockerRoutes'];
    put?: never;
    post: operations['createDockerRoute'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/projects/{name}/routes/{route_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getDockerRoute'];
    put?: never;
    post?: never;
    delete: operations['deleteDockerRoute'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/projects/{name}/routes/{route_id}/publish': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['publishDockerRoute'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/docker/projects/validate': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['docker_project_validate_v1_service_instances__service_id__docker_projects_validate_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/domains': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['service_domains_v1_service_instances__service_id__domains_get'];
    put?: never;
    post: operations['attach_external_domain_v1_service_instances__service_id__domains_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/domains/{domain_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post?: never;
    delete: operations['detach_external_domain_v1_service_instances__service_id__domains__domain_id__delete'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/domains/{domain_id}/apply': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['apply_external_domain_v1_service_instances__service_id__domains__domain_id__apply_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/domains/{domain_id}/challenge': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['renew_external_challenge_v1_service_instances__service_id__domains__domain_id__challenge_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/domains/{domain_id}/delegations': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['delegate_domain_v1_service_instances__service_id__domains__domain_id__delegations_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/domains/{domain_id}/verify': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['verify_external_domain_v1_service_instances__service_id__domains__domain_id__verify_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/domains/{domain_id}/verify-alias': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['verify_external_alias_v1_service_instances__service_id__domains__domain_id__verify_alias_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/domains/{domain_id}/verify-primary': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['verify_external_primary_v1_service_instances__service_id__domains__domain_id__verify_primary_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/domains/{domain_id}/verify-redirect': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['verify_external_redirect_v1_service_instances__service_id__domains__domain_id__verify_redirect_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/environment': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['service_environment_v1_service_instances__service_id__environment_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch: operations['change_service_environment_v1_service_instances__service_id__environment_patch'];
    trace?: never;
  };
  '/v1/service-instances/{service_id}/environment/{name}/reveal': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['reveal_service_environment_v1_service_instances__service_id__environment__name__reveal_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/environment/validate': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['validate_service_environment_v1_service_instances__service_id__environment_validate_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/guest-operations': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['create_guest_operation_v1_service_instances__service_id__guest_operations_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/management': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['service_management_v1_service_instances__service_id__management_get'];
    put?: never;
    post?: never;
    delete: operations['revoke_service_management_v1_service_instances__service_id__management_delete'];
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/provisioning': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getServiceProvisioning'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/reauthenticate': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['reauthenticateAgent'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/release-operations': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['createApplicationReleaseOperation'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/releases': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getApplicationReleases'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-instances/{service_id}/tls-ca': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['service_tls_ca_v1_service_instances__service_id__tls_ca_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-jobs/{job_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['get_service_job_v1_service_jobs__job_id__get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-jobs/{job_id}/cancel': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['cancel_service_job_v1_service_jobs__job_id__cancel_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-jobs/{job_id}/device-login': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['get_service_device_login_v1_service_jobs__job_id__device_login_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-jobs/{job_id}/retry': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['retry_service_job_v1_service_jobs__job_id__retry_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-jobs/{job_id}/subscription/restart': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['restartSubscription'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-jobs/{job_id}/trace': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['getServiceJobTrace'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/service-workers': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['service_workers_v1_service_workers_get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/test-campaigns': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['create_test_campaign_v1_test_campaigns_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/test-campaigns/{run_id}': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['get_test_campaign_v1_test_campaigns__run_id__get'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/test-campaigns/{run_id}/finish': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['finish_test_campaign_v1_test_campaigns__run_id__finish_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/test-campaigns/{run_id}/heartbeat': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get?: never;
    put?: never;
    post: operations['heartbeat_test_campaign_v1_test_campaigns__run_id__heartbeat_post'];
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/v1/workers': {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    get: operations['listWorkers'];
    put?: never;
    post?: never;
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
}
export type webhooks = Record<string, never>;
export interface components {
  schemas: {
    /** AccessRequest */
    AccessRequest: {
      /** Root Password */
      root_password?: string | null;
      /** Ssh Public Keys */
      ssh_public_keys?: string[];
    };
    /** ACMEAdmissionSchedule */
    ACMEAdmissionSchedule: {
      /** Action */
      action: string;
      /** Deferred Count */
      deferred_count: number;
      /** Issuer */
      issuer: string;
      /**
       * Next Attempt At
       * Format: date-time
       */
      next_attempt_at: string;
      /** Reason */
      reason: string;
      /** Retry After Seconds */
      retry_after_seconds: number;
    };
    /**
     * Action
     * @enum {string}
     */
    Action: 'provision' | 'destroy' | 'power' | 'reconcile';
    /** ActionCapability */
    ActionCapability: {
      /** Actions */
      actions: string[];
      /** Status */
      status: string;
    };
    /** AgentBootstrapConfiguration */
    AgentBootstrapConfiguration: {
      agent: components['schemas']['AgentIdentity'];
      /** Channels */
      channels?: components['schemas']['AgentChannelConfiguration'][];
      model: components['schemas']['AgentBootstrapModel'];
      /** Web Username */
      web_username?: string | null;
      wizard?: components['schemas']['AgentWizardContext'];
    };
    /** AgentBootstrapModel */
    AgentBootstrapModel: {
      /**
       * Auth Mode
       * @enum {string}
       */
      auth_mode: 'api_key' | 'oauth';
      /** Base Url */
      base_url?: string | null;
      /** Credentials Ref */
      credentials_ref?: 'secret:provider_api_key' | null;
      /** Model Id */
      model_id: string;
      /**
       * Provider
       * @enum {string}
       */
      provider:
        | 'anthropic'
        | 'cyberfuel-router'
        | 'deepseek'
        | 'google'
        | 'nous'
        | 'openai'
        | 'openai-codex'
        | 'openai-compatible'
        | 'openrouter'
        | 'xai';
    };
    /** AgentChannelConfiguration */
    AgentChannelConfiguration: {
      /** Allowed Users */
      allowed_users: string[];
      /** App Id */
      app_id?: string | null;
      /**
       * Id
       * @enum {string}
       */
      id: 'telegram' | 'whatsapp' | 'whatsapp_cloud' | 'discord' | 'slack';
      /** Phone Number Id */
      phone_number_id?: string | null;
      /** Waba Id */
      waba_id?: string | null;
    };
    /** AgentIdentity */
    AgentIdentity: {
      /** Display Name */
      display_name: string;
      /** Language */
      language: string;
      /** Timezone */
      timezone: string;
    };
    /** AgentModelCapability */
    AgentModelCapability: {
      /** Actions */
      actions: string[];
      /** Applications */
      applications: string[];
      /** Status */
      status: string;
      /** Verification */
      verification: string;
    };
    /** AgentModelsRequest */
    AgentModelsRequest: {
      /** Base Url */
      base_url?: string | null;
      /**
       * Provider
       * @enum {string}
       */
      provider:
        | 'anthropic'
        | 'cyberfuel-router'
        | 'deepseek'
        | 'google'
        | 'nous'
        | 'openai'
        | 'openai-compatible'
        | 'openrouter'
        | 'xai';
      /**
       * Provider Api Key
       * Format: password
       */
      provider_api_key: string;
    };
    /** AgentReauthenticationRequest */
    AgentReauthenticationRequest: {
      /** Base Url */
      base_url?: string | null;
      /**
       * Mode
       * @default subscription
       * @enum {string}
       */
      mode: 'subscription' | 'api_key';
      /** Model Id */
      model_id?: string | null;
      /**
       * Provider
       * @enum {unknown}
       */
      provider?:
        | null
        | 'anthropic'
        | 'cyberfuel-router'
        | 'deepseek'
        | 'google'
        | 'nous'
        | 'openai'
        | 'openai-compatible'
        | 'openrouter'
        | 'xai';
      /** Provider Api Key */
      provider_api_key?: string | null;
      /** Router Rotation Id */
      router_rotation_id?: string | null;
      secrets?: components['schemas']['ApplicationSecrets'] | null;
    };
    /** AgentWizardContext */
    AgentWizardContext: {
      /** Flow Id */
      flow_id?: string | null;
      /**
       * Locale
       * @default es-CR
       */
      locale: string;
      /** Metadata */
      metadata?: {
        [key: string]: string | number | boolean;
      };
      /**
       * Step
       * @default select_auth
       * @enum {string}
       */
      step: 'select_auth' | 'collect_credentials' | 'bootstrap' | 'verify' | 'complete';
    };
    /** ApplicationConfiguration */
    ApplicationConfiguration: {
      /**
       * Access Mode
       * @default domain
       * @enum {string}
       */
      access_mode: 'domain' | 'ip';
      /**
       * Admin User
       * @default admin
       */
      admin_user: string;
      agent_bootstrap?: components['schemas']['AgentBootstrapConfiguration'] | null;
      /**
       * Agent Mode
       * @default connected
       * @constant
       */
      agent_mode: 'connected';
      /** Domain */
      domain?: string | null;
      /**
       * Edge Mode
       * @default dedicated
       * @enum {string}
       */
      edge_mode: 'dedicated' | 'shared';
      /** Model */
      model?: string | null;
      /** Owner Email */
      owner_email?: string | null;
      /** Owner First Name */
      owner_first_name?: string | null;
      /** Owner Last Name */
      owner_last_name?: string | null;
      /** Telegram Allowed Users */
      telegram_allowed_users?: number[];
    };
    /** ApplicationConnectionRequest */
    ApplicationConnectionRequest: {
      /** Channels */
      channels?: components['schemas']['AgentChannelConfiguration'][] | null;
      /** Remove Channels */
      remove_channels?: ('telegram' | 'whatsapp' | 'whatsapp_cloud' | 'discord' | 'slack')[];
      secrets: components['schemas']['ApplicationSecrets'];
      /** Telegram Allowed Users */
      telegram_allowed_users?: number[] | null;
    };
    /** ApplicationDetails */
    ApplicationDetails: {
      /** Application Id */
      application_id: string;
      /** Auth Modes */
      auth_modes: {
        [key: string]: unknown;
      }[];
      /** Capabilities */
      capabilities: {
        [key: string]: unknown;
      };
      /** Category */
      category: string;
      /** Channels */
      channels: {
        [key: string]: unknown;
      }[];
      /** Delivery Schema */
      delivery_schema: {
        [key: string]: unknown;
      };
      /** Display Name */
      display_name: string;
      /** Enabled */
      enabled: boolean;
      /** Images */
      images: string[];
      /** Input Schema */
      input_schema: {
        [key: string]: unknown;
      };
      /** Lifecycle Actions */
      lifecycle_actions: string[];
      /** Managed Dns */
      managed_dns: boolean;
      /** Managed Tls */
      managed_tls: boolean;
      /** Models */
      models: string[];
      /** Network Profiles */
      network_profiles: string[];
      /** Plans */
      plans: string[];
      /** Providers */
      providers: {
        [key: string]: unknown;
      }[];
      /** Release Digest */
      release_digest: string | null;
      /** Status Requirements */
      status_requirements: {
        [key: string]: unknown;
      };
      /** Supported Recovery Actions */
      supported_recovery_actions: string[];
      /** Ui Schema */
      ui_schema: {
        [key: string]: unknown;
      };
      /** Version */
      version: string;
      /** Wan Only */
      wan_only: boolean;
    } & {
      [key: string]: unknown;
    };
    /** ApplicationInstallRequest */
    ApplicationInstallRequest: {
      /**
       * Application Id
       * @enum {string}
       */
      application_id: 'nextcloud' | 'n8n' | 'hermes' | 'openclaw';
      configuration?: components['schemas']['ApplicationConfiguration'];
      management?: components['schemas']['ManagementConfiguration'];
      publication?: components['schemas']['PublicationRequest'] | null;
      /** Router Reference */
      router_reference?: string | null;
      secrets?: components['schemas']['ApplicationSecrets'];
    };
    /** ApplicationReleaseRequest */
    ApplicationReleaseRequest: {
      /**
       * Action
       * @enum {string}
       */
      action: 'update' | 'rollback';
      /** Target Recipe */
      target_recipe: string;
    };
    /** ApplicationRemovalRequest */
    ApplicationRemovalRequest: {
      /** Confirm Service Id */
      confirm_service_id: string;
      /**
       * Delete Data
       * @default true
       */
      delete_data: boolean;
    };
    /** ApplicationSecrets */
    ApplicationSecrets: {
      /** Admin Password */
      admin_password?: string | null;
      /** Discord Bot Token */
      discord_bot_token?: string | null;
      /** Owner Password */
      owner_password?: string | null;
      /** Provider Api Key */
      provider_api_key?: string | null;
      /** Slack App Token */
      slack_app_token?: string | null;
      /** Slack Bot Token */
      slack_bot_token?: string | null;
      /** Telegram Bot Token */
      telegram_bot_token?: string | null;
      /** Web Password */
      web_password?: string | null;
      /** Whatsapp Cloud Access Token */
      whatsapp_cloud_access_token?: string | null;
      /** Whatsapp Cloud App Secret */
      whatsapp_cloud_app_secret?: string | null;
      /** Whatsapp Cloud Verify Token */
      whatsapp_cloud_verify_token?: string | null;
    };
    /** AuthenticationCapability */
    AuthenticationCapability: {
      /** Actions */
      actions: string[];
      /** Applications */
      applications: string[];
      /** Credential Handling */
      credential_handling: string;
      /** Status */
      status: string;
    };
    /** BackupCapability */
    BackupCapability: {
      /** Actions */
      actions: string[];
      /** Applications */
      applications: string[];
      /** Status */
      status: string;
      /** Storage */
      storage: string;
      /** Verification */
      verification: string;
    };
    /** CampaignCase */
    CampaignCase: {
      /** Acme Issuer */
      acme_issuer?: ('google-staging' | 'letsencrypt-staging') | null;
      /** Acme Outage Issuers */
      acme_outage_issuers?: ('google-staging' | 'letsencrypt-staging')[];
      /** Acme Outage Seconds */
      acme_outage_seconds?: number | null;
      /** Agent Recipe */
      agent_recipe?: string | null;
      /**
       * Application
       * @enum {string}
       */
      application: 'kvm' | 'n8n' | 'nextcloud' | 'hermes' | 'openclaw';
      /** External Domain */
      external_domain?: string | null;
      /**
       * Isolated Bootstrap
       * @default false
       */
      isolated_bootstrap: boolean;
      /** Name */
      name: string;
    };
    /** CampaignFinish */
    CampaignFinish: {
      /** Evidence Sha256 */
      evidence_sha256?: string | null;
      /**
       * Result
       * @enum {string}
       */
      result: 'PASS' | 'FAIL' | 'BLOCKED' | 'CANCELLED';
    };
    /** CampaignRequest */
    CampaignRequest: {
      /** Cases */
      cases: components['schemas']['CampaignCase'][];
      /**
       * Duration Seconds
       * @default 14400
       */
      duration_seconds: number;
      /** Run Id */
      run_id: string;
      /**
       * Tls Mode
       * @default staging
       * @enum {string}
       */
      tls_mode: 'staging' | 'public';
    };
    /** ChannelCapability */
    ChannelCapability: {
      /** Actions */
      actions: string[];
      /** Applications */
      applications: string[];
      /** Channels */
      channels: string[];
      /** Channels By Application */
      channels_by_application: {
        [key: string]: string[];
      };
      /** Credential Handling */
      credential_handling: string;
      /** Plugin Installation */
      plugin_installation: string;
      /** Required Owner Actions */
      required_owner_actions: {
        [key: string]: string[];
      };
      /** Setup */
      setup: string;
      /** Status */
      status: string;
      /** Unavailable Channels */
      unavailable_channels: string[];
    };
    /**
     * Command
     * @enum {string}
     */
    Command: 'plan' | 'provision' | 'apply' | 'destroy' | 'power' | 'reconcile';
    /** Consent */
    Consent: {
      /** Signature */
      signature: string;
    };
    /** ConsoleSessionRequest */
    ConsoleSessionRequest: {
      /** Container */
      container?: string | null;
      /**
       * Kind
       * @enum {string}
       */
      kind: 'vps' | 'container' | 'recovery';
      /**
       * Return To Host
       * @default false
       */
      return_to_host: boolean;
      /**
       * Ttl Seconds
       * @default 900
       */
      ttl_seconds: number;
    };
    /** CredentialCapability */
    CredentialCapability: {
      /** Actions */
      actions: string[];
      /** Applications */
      applications: string[];
      /** Certification */
      certification: string;
      /** Credential Handling */
      credential_handling: string;
      /** Status */
      status: string;
    };
    /** DelegationCapabilities */
    DelegationCapabilities: {
      agent_model: components['schemas']['AgentModelCapability'];
      application_release: components['schemas']['ReleaseCapability'];
      authentication: components['schemas']['AuthenticationCapability'];
      backup: components['schemas']['BackupCapability'];
      channels: components['schemas']['ChannelCapability'];
      credentials: components['schemas']['CredentialCapability'];
      domain: components['schemas']['ActionCapability'];
      restore: components['schemas']['BackupCapability'];
      /** Unavailable */
      unavailable: components['schemas']['UnavailableCapability'][];
    };
    /** DelegationChallenge */
    DelegationChallenge: {
      /** Manifest */
      manifest: string;
    };
    /** DelegationEvent */
    DelegationEvent: {
      /**
       * Event
       * @enum {string}
       */
      event:
        | 'offered'
        | 'claimed'
        | 'running'
        | 'applied'
        | 'verified'
        | 'failed'
        | 'unknown'
        | 'revoked'
        | 'expired';
      /**
       * Occurred At
       * Format: date-time
       */
      occurred_at: string;
    };
    /** DelegationExecution */
    DelegationExecution: {
      /**
       * Execution Deadline
       * Format: date-time
       */
      execution_deadline: string;
      /** Execution Seconds */
      execution_seconds: number;
      /**
       * State
       * @constant
       */
      state: 'running';
    };
    /** DelegationGrant */
    DelegationGrant: {
      /** Action */
      action: string;
      /** Application */
      application: string;
      /** Backup Id */
      backup_id?: string | null;
      /** Channel */
      channel?: string | null;
      /**
       * Created At
       * Format: date-time
       */
      created_at: string;
      /** Credential Store */
      credential_store?: string | null;
      /** Domain Generation */
      domain_generation?: number | null;
      /** Domain Id */
      domain_id: string | null;
      /** Events */
      events: components['schemas']['DelegationEvent'][];
      evidence: components['schemas']['OwnerEvidence'] | null;
      /** Execution Deadline */
      execution_deadline: string | null;
      /**
       * Expires At
       * Format: date-time
       */
      expires_at: string;
      /** Grant Id */
      grant_id: string;
      /** Identity Generation */
      identity_generation?: string | null;
      /** Instance Id */
      instance_id: string;
      /** Model Id */
      model_id?: string | null;
      /** Next Action */
      next_action: ('verify_publication' | 'inspect_guest_and_report') | null;
      /** Provider */
      provider?: string | null;
      /** Reconcile After */
      reconcile_after: string | null;
      /** Reconcile Attempts */
      reconcile_attempts: number;
      /** Reconciliation Error */
      reconciliation_error: string | null;
      /** Release Image */
      release_image?: string | null;
      /** Release Version */
      release_version?: string | null;
      /** Scope */
      scope?: string | null;
      /** Service Id */
      service_id: string;
      /** Source */
      source?: string | null;
      /** Source Image */
      source_image?: string | null;
      /** Source Recipe */
      source_recipe?: string | null;
      /** Source Validation Scope */
      source_validation_scope?: string | null;
      /** Source Version */
      source_version?: string | null;
      /**
       * State
       * @enum {string}
       */
      state:
        | 'offered'
        | 'claimed'
        | 'running'
        | 'applied'
        | 'verified'
        | 'failed'
        | 'unknown'
        | 'revoked'
        | 'expired';
      /** Target */
      target?: string | null;
      /** Target Image */
      target_image?: string | null;
      /** Target Recipe */
      target_recipe?: string | null;
      /** Target Validation Scope */
      target_validation_scope?: string | null;
      /** Target Version */
      target_version?: string | null;
      /**
       * Updated At
       * Format: date-time
       */
      updated_at: string;
    };
    /** DelegationState */
    DelegationState: {
      /**
       * State
       * @enum {string}
       */
      state:
        | 'offered'
        | 'claimed'
        | 'running'
        | 'applied'
        | 'verified'
        | 'failed'
        | 'unknown'
        | 'revoked'
        | 'expired';
    };
    /** DNSRecordInstruction */
    DNSRecordInstruction: {
      /** Name */
      name: string;
      /** Ttl */
      ttl: number;
      /**
       * Type
       * @enum {string}
       */
      type: 'A' | 'TXT';
      /** Value */
      value: string;
    };
    /** DockerOperationRequest */
    DockerOperationRequest: {
      /**
       * Action
       * @enum {string}
       */
      action:
        | 'install'
        | 'inventory'
        | 'compose'
        | 'inspect'
        | 'logs'
        | 'start'
        | 'stop'
        | 'restart'
        | 'recreate'
        | 'redeploy'
        | 'pull';
      /** Container */
      container?: string | null;
      /** Project */
      project?: string | null;
      /** Tail */
      tail?: number | null;
    };
    /** DockerProjectRequest */
    DockerProjectRequest: {
      /** Compose */
      compose?: string | null;
      /** Environment */
      environment?: components['schemas']['EnvironmentVariableChange'][];
      /** Expected Revision */
      expected_revision?: number | null;
      /** Name */
      name?: string | null;
      /** Source Url */
      source_url?: string | null;
    };
    /** DockerRouteRequest */
    DockerRouteRequest: {
      /** Domain */
      domain?: string | null;
      /**
       * Https
       * @default true
       */
      https: boolean;
      /** Port */
      port: number;
      /** Service */
      service: string;
      /** Subdomain */
      subdomain?: string | null;
    };
    /** DomainAvailability */
    DomainAvailability: {
      /** Available */
      available: boolean;
      /** Fqdn */
      fqdn: string;
      /** Provisional */
      provisional: boolean;
    };
    /** DomainChallengeRenewal */
    DomainChallengeRenewal: {
      /** Domain Id */
      domain_id: string;
      /**
       * Status
       * @constant
       */
      status: 'pending_verification';
    };
    /** DomainChangeQueued */
    DomainChangeQueued: {
      /** Guest Operation Id */
      guest_operation_id: string;
      /** Idempotency Key */
      idempotency_key?: string | null;
      /** Status */
      status: string;
    };
    /** DomainChangeRequest */
    DomainChangeRequest: {
      /**
       * Change
       * @enum {string}
       */
      change: 'activate' | 'activate-alias' | 'promote' | 'rollback' | 'remove' | 'remove-alias';
    };
    /** DomainDelegationOffer */
    DomainDelegationOffer: {
      /** Action */
      action: string;
      /** Application */
      application: string;
      /** Domain Generation */
      domain_generation: number;
      /** Domain Id */
      domain_id: string | null;
      /**
       * Expires At
       * Format: date-time
       */
      expires_at: string;
      /** Grant Id */
      grant_id: string;
      /** Instance Id */
      instance_id: string;
      /** Pairing Code */
      pairing_code: string;
      /** Service Id */
      service_id: string;
      /** Source */
      source: string;
      /**
       * State
       * @constant
       */
      state: 'offered';
      /** Target */
      target: string;
    };
    /** DomainDetachment */
    DomainDetachment: {
      /** Domain Id */
      domain_id: string;
      /** Remove External Records */
      remove_external_records: boolean;
      /**
       * Status
       * @constant
       */
      status: 'retired';
    };
    /** DomainOwnershipVerification */
    DomainOwnershipVerification: {
      /** Domain Id */
      domain_id: string;
      /**
       * Status
       * @constant
       */
      status: 'public_dns_verified';
      /**
       * Tls Status
       * @enum {string}
       */
      tls_status: 'verified' | 'not_configured';
    };
    /** DomainPublicationVerification */
    DomainPublicationVerification: {
      /** Access Url */
      access_url: string;
      /** Domain Id */
      domain_id: string;
      /** Redirect Target */
      redirect_target: string | null;
      /**
       * Status
       * @enum {string}
       */
      status: 'redirect_verified' | 'alias_verified' | 'primary_verified';
      /**
       * Tls Status
       * @constant
       */
      tls_status: 'verified';
    };
    /** DomainReservation */
    DomainReservation: {
      /** Domain */
      domain: string;
      /** Domain Id */
      domain_id: string;
    };
    /** EnvironmentChangeRequest */
    EnvironmentChangeRequest: {
      /** Expected Revision */
      expected_revision?: number | null;
      /** Set */
      set?: components['schemas']['EnvironmentVariableChange'][];
      /** Unset */
      unset?: string[];
    };
    /** EnvironmentVariableChange */
    EnvironmentVariableChange: {
      /**
       * Generate
       * @default false
       */
      generate: boolean;
      /** Name */
      name: string;
      /** Sensitive */
      sensitive?: boolean | null;
      /** Value */
      value?: string | null;
    };
    /** ExternalDomain */
    ExternalDomain: {
      /** Access Url */
      access_url: string | null;
      /** Challenge */
      challenge: string;
      /** Domain Id */
      domain_id: string;
      /**
       * Expires At
       * Format: date-time
       */
      expires_at: string;
      /** Fqdn */
      fqdn: string;
      /** Generation */
      generation: number;
      guest_action: components['schemas']['GuestDomainAction'] | null;
      /** Is Primary */
      is_primary: boolean;
      /**
       * Mode
       * @constant
       */
      mode: 'external';
      /** Primary */
      primary: boolean;
      /** Publication Verification */
      publication_verification: string | null;
      /** Records */
      records: components['schemas']['DNSRecordInstruction'][];
      /** Redirect Target */
      redirect_target: string | null;
      /** Redirect Verified At */
      redirect_verified_at: string | null;
      /**
       * Status
       * @enum {string}
       */
      status: 'pending_verification' | 'public_dns_verified' | 'retired';
      /**
       * Tls Status
       * @enum {string}
       */
      tls_status: 'verified' | 'not_configured';
      /** Verified At */
      verified_at: string | null;
      /** Web Mode */
      web_mode: ('redirect' | 'alias') | null;
    };
    /** ExternalDomainRequest */
    ExternalDomainRequest: {
      /** Domain */
      domain: string;
    };
    /** FirewallRule */
    FirewallRule: {
      /**
       * Action
       * @enum {string}
       */
      action: 'accept' | 'drop';
      /**
       * Comment
       * @default
       */
      comment: string;
      /** Port */
      port: number;
      /** Port End */
      port_end?: number | null;
      /**
       * Protocol
       * @enum {string}
       */
      protocol: 'tcp' | 'udp';
      /** Rule Id */
      rule_id: string;
      /** Source */
      source?: string | null;
    };
    /** FirewallRuleRequest */
    FirewallRuleRequest: {
      /**
       * Action
       * @enum {string}
       */
      action: 'accept' | 'drop';
      /**
       * Comment
       * @default
       */
      comment: string;
      /** Port */
      port: number;
      /** Port End */
      port_end?: number | null;
      /**
       * Protocol
       * @enum {string}
       */
      protocol: 'tcp' | 'udp';
      /** Source */
      source?: string | null;
    };
    /** FirewallSettingsRequest */
    FirewallSettingsRequest: {
      /** Default Inbound */
      default_inbound?: ('accept' | 'drop') | null;
      /** Enabled */
      enabled?: boolean | null;
    };
    /** FirewallState */
    FirewallState: {
      /** Active */
      active: boolean;
      /**
       * Default Inbound
       * @enum {string}
       */
      default_inbound: 'accept' | 'drop';
      /** Enabled */
      enabled: boolean;
      /** Instance Id */
      instance_id: string;
      /** Protected Ports */
      protected_ports: number[];
      /** Rules */
      rules: components['schemas']['FirewallRule'][];
      /**
       * Scope
       * @constant
       */
      scope: 'guest';
    };
    /** GuestDomainAction */
    GuestDomainAction: {
      /** Application */
      application: string;
      /** Authorization After Handoff */
      authorization_after_handoff: string;
      /** Direct Alias */
      direct_alias: boolean;
      /** Executable */
      executable: string;
      /** Managed Redirect On Promote */
      managed_redirect_on_promote: boolean;
      /** Operations */
      operations: components['schemas']['GuestDomainOperation'][];
      /** Primary Change */
      primary_change: boolean;
      /** Rollback Verification */
      rollback_verification: string;
      /** Service Id */
      service_id: string;
      /** Sole Origin */
      sole_origin: boolean;
      /** Source */
      source: string;
      /** Target */
      target: string;
    };
    /** GuestDomainOperation */
    GuestDomainOperation: {
      /** Action */
      action: string;
      /** Label */
      label: string;
      /** Verification Path */
      verification_path: string | null;
    };
    /** GuestOperationRequest */
    GuestOperationRequest: {
      /**
       * Action
       * @enum {string}
       */
      action: 'status' | 'logs' | 'restart' | 'stop' | 'start' | 'recreate';
      /** Service */
      service?: string | null;
      /** Tail */
      tail?: number | null;
    };
    /** HTTPValidationError */
    HTTPValidationError: {
      /** Detail */
      detail?: components['schemas']['ValidationError'][];
    };
    /** InstanceCapabilities */
    InstanceCapabilities: {
      /** Applications */
      applications: components['schemas']['InstanceManagementGrant'][];
      /** Guest Agent Checked At */
      guest_agent_checked_at: string | null;
      /** Guest Agent Seen At */
      guest_agent_seen_at: string | null;
      /** Guest Restrictions */
      guest_restrictions: string[];
      /** Instance Id */
      instance_id: string;
      /** Power State */
      power_state: string;
      /** Provisioning Status */
      provisioning_status: string;
      /** Reinstall Restrictions */
      reinstall_restrictions: string[];
    };
    /** InstanceCreateRequest */
    InstanceCreateRequest: {
      access?: components['schemas']['AccessRequest'];
      /**
       * Environment
       * @default lab
       * @constant
       */
      environment: 'lab';
      /** Image Id */
      image_id: string;
      /** Name */
      name: string;
      /** Network Profile */
      network_profile?: ('lab_dhcp' | 'prod_static') | null;
      /** Plan Id */
      plan_id: string;
      publication?: components['schemas']['InstancePublicationRequest'] | null;
      /**
       * Start On Create
       * @default true
       */
      start_on_create: boolean;
      /** Tags */
      tags?: string[];
    };
    /** InstanceManagementGrant */
    InstanceManagementGrant: {
      /** Application Id */
      application_id: string;
      /** Application Status */
      application_status: string;
      /**
       * Mode
       * @enum {string}
       */
      mode: 'managed' | 'self_managed';
      /** Revoked At */
      revoked_at: string | null;
      /** Service Id */
      service_id: string;
    };
    /** InstancePublicationRequest */
    InstancePublicationRequest: {
      /**
       * Mode
       * @default managed_auto
       * @enum {string}
       */
      mode: 'managed_auto' | 'managed_custom';
      /** Subdomain */
      subdomain?: string | null;
      /**
       * Use Instance Name
       * @default false
       */
      use_instance_name: boolean;
    };
    /** InstanceSpec */
    InstanceSpec: {
      /**
       * Disk Gb
       * @default 20
       */
      disk_gb: number;
      /** Dns Servers */
      dns_servers?: ('1.1.1.1' | '8.8.8.8')[];
      /**
       * Image
       * @default ubuntu-2404
       */
      image: string;
      /** Ipv4 Cidr */
      ipv4_cidr?: string | null;
      /** Ipv4 Gateway */
      ipv4_gateway?: string | null;
      /**
       * Memory Mb
       * @default 2048
       */
      memory_mb: number;
      /** Name */
      name: string;
      /**
       * Network Mode
       * @default dhcp
       * @enum {string}
       */
      network_mode: 'dhcp' | 'static';
      /**
       * Network Profile
       * @default lab_dhcp
       * @enum {string}
       */
      network_profile: 'lab_dhcp' | 'prod_static';
      /** Ssh Public Keys */
      ssh_public_keys?: string[];
      /**
       * Started
       * @default true
       */
      started: boolean;
      /** Tags */
      tags?: string[];
      /**
       * Vcpus
       * @default 2
       */
      vcpus: number;
    };
    /** MaintenanceError */
    MaintenanceError: {
      /** Detail */
      detail: string;
    };
    /** ManagedDomain */
    ManagedDomain: {
      /** Address */
      address: string | null;
      /** Fqdn */
      fqdn: string;
      /** Record Id */
      record_id: string | null;
      /** Release After */
      release_after: string | null;
      /** Staging Tls Verified At */
      staging_tls_verified_at: string | null;
      /** Status */
      status: string;
      /** Tls Verified At */
      tls_verified_at: string | null;
      /** Verified At */
      verified_at: string | null;
    };
    /** ManagementConfiguration */
    ManagementConfiguration: {
      /**
       * Mode
       * @default managed
       * @enum {string}
       */
      mode: 'managed' | 'self_managed';
      /** Scope */
      scope?: (
        | 'update-application'
        | 'rollback'
        | 'restart'
        | 'recreate'
        | 'credential-rotation'
        | 'application-configuration'
        | 'environment-management'
        | 'docker-management'
        | 'domain-management'
        | 'logs'
        | 'monitoring'
        | 'environment-secret-reveal'
        | 'application-lifecycle'
        | 'console-vps'
        | 'console-container'
      )[];
    };
    /** Offer */
    Offer: {
      /**
       * Action
       * @enum {string}
       */
      action: 'activate' | 'activate-alias' | 'promote' | 'rollback' | 'remove' | 'remove-alias';
      /**
       * Ttl Seconds
       * @default 900
       */
      ttl_seconds: number;
    };
    /** OperationRequest */
    OperationRequest: {
      /** @default provision */
      action: components['schemas']['Action'];
      command: components['schemas']['Command'];
      /**
       * Environment
       * @default lab
       * @constant
       */
      environment: 'lab';
      /** Instance Id */
      instance_id?: string | null;
      /** Plan Id */
      plan_id?: string | null;
      /** Plan Operation Id */
      plan_operation_id?: string | null;
      power_action?: components['schemas']['PowerAction'] | null;
      /** Source Operation Id */
      source_operation_id?: string | null;
      spec?: components['schemas']['InstanceSpec'] | null;
    };
    /** OwnerDelegationOffer */
    OwnerDelegationOffer: {
      /** Action */
      action: string;
      /** Application */
      application: string;
      /** Backup Id */
      backup_id?: string | null;
      /** Channel */
      channel?: string | null;
      /** Credential Store */
      credential_store?: string | null;
      /** Domain Id */
      domain_id: string | null;
      /**
       * Expires At
       * Format: date-time
       */
      expires_at: string;
      /** Grant Id */
      grant_id: string;
      /** Identity Generation */
      identity_generation: string;
      /** Instance Id */
      instance_id: string;
      /** Model Id */
      model_id?: string | null;
      /** Pairing Code */
      pairing_code: string;
      /** Provider */
      provider?: string | null;
      /** Release Image */
      release_image?: string | null;
      /** Release Version */
      release_version?: string | null;
      /** Scope */
      scope: string;
      /** Service Id */
      service_id: string;
      /** Source Image */
      source_image?: string | null;
      /** Source Recipe */
      source_recipe?: string | null;
      /** Source Validation Scope */
      source_validation_scope?: string | null;
      /** Source Version */
      source_version?: string | null;
      /**
       * State
       * @constant
       */
      state: 'offered';
      /** Target Image */
      target_image?: string | null;
      /** Target Recipe */
      target_recipe?: string | null;
      /** Target Validation Scope */
      target_validation_scope?: string | null;
      /** Target Version */
      target_version?: string | null;
    };
    /** OwnerEvidence */
    OwnerEvidence: {
      /**
       * Adapter
       * @enum {string}
       */
      adapter: 'hermes-cli' | 'openclaw-cli' | 'application-compose';
      /** Artifact Bytes */
      artifact_bytes?: number | null;
      /** Artifact Sha256 */
      artifact_sha256?: string | null;
      /** Backup Id */
      backup_id?: string | null;
      /** Compensation Restore Backup Id */
      compensation_restore_backup_id?: string | null;
      /** Image Digest */
      image_digest?: string | null;
      /** Release Recipe */
      release_recipe?: string | null;
      /** Release Version */
      release_version?: string | null;
      /** Restore Backup Id */
      restore_backup_id?: string | null;
      /** Rollback Backup Id */
      rollback_backup_id?: string | null;
      /**
       * Verification
       * @enum {string}
       */
      verification:
        | 'inference'
        | 'channel-probe'
        | 'oauth-status'
        | 'auth-profile'
        | 'backup-archive'
        | 'restore'
        | 'application-release'
        | 'owner-confirmed-rollback'
        | 'no-effect-confirmed'
        | 'execution-unknown';
    };
    /** OwnerOffer */
    OwnerOffer: {
      /**
       * Action
       * @enum {string}
       */
      action:
        | 'set-model'
        | 'configure-telegram'
        | 'remove-telegram'
        | 'reauthenticate-openai-codex'
        | 'rotate-provider-credential'
        | 'configure-channel'
        | 'remove-channel'
        | 'create-backup'
        | 'restore-backup'
        | 'update-application'
        | 'rollback-application';
      /** Backup Id */
      backup_id?: string | null;
      /** Channel */
      channel?: string | null;
      /** Model Id */
      model_id?: string | null;
      /** Provider */
      provider?: string | null;
      /** Target Recipe */
      target_recipe?: string | null;
      /**
       * Ttl Seconds
       * @default 900
       */
      ttl_seconds: number;
    };
    /**
     * PowerAction
     * @enum {string}
     */
    PowerAction: 'start' | 'shutdown' | 'reboot';
    /** ProvisioningCatalog */
    ProvisioningCatalog: {
      /** Applications */
      applications: components['schemas']['ApplicationDetails'][];
      /** Version */
      version: number;
    };
    /** ProvisionRequest */
    ProvisionRequest: {
      /** Plan Operation Id */
      plan_operation_id?: string | null;
    };
    /** PublicationRequest */
    PublicationRequest: {
      /** Domain */
      domain?: string | null;
      /**
       * Fallback Managed Domain
       * @default true
       * @constant
       */
      fallback_managed_domain: true;
      /**
       * Mode
       * @default managed_auto
       * @enum {string}
       */
      mode: 'managed_auto' | 'managed_custom' | 'external';
      /** Subdomain */
      subdomain?: string | null;
      /**
       * Use Instance Name
       * @default false
       */
      use_instance_name: boolean;
    };
    /** PublicationStatus */
    PublicationStatus: {
      acme_schedule?: components['schemas']['ACMEAdmissionSchedule'] | null;
      /** Application Status */
      application_status: string;
      /** Authentication Status */
      authentication_status: string;
      /** Available Actions */
      available_actions: {
        [key: string]: unknown;
      }[];
      /** Delivery Status */
      delivery_status: string;
      /** Delivery Summary */
      delivery_summary: {
        [key: string]: unknown;
      };
      /** Dns Record Id */
      dns_record_id?: string | null;
      /** Dns Status */
      dns_status: string;
      /** Fqdn */
      fqdn?: string | null;
      /** Inference Status */
      inference_status: string;
      /** Infrastructure Status */
      infrastructure_status: string;
      /**
       * Mode
       * @default managed
       */
      mode: string;
      /** Model Summary */
      model_summary?: string | null;
      /** Oauth Action */
      oauth_action?: {
        [key: string]: unknown;
      } | null;
      /** Provider Summary */
      provider_summary?: string | null;
      /** Public Ip */
      public_ip?: string | null;
      /** Public Url */
      public_url?: string | null;
      /** Required Record */
      required_record?: string | null;
      /** Staging Verified At */
      staging_verified_at?: string | null;
      tls_observation?: components['schemas']['TLSObservation'] | null;
      /** Tls Status */
      tls_status: string;
      /** Tls Verified At */
      tls_verified_at?: string | null;
      /** Web Access Status */
      web_access_status: string;
    };
    /** RebuildRequest */
    RebuildRequest: {
      access: components['schemas']['AccessRequest'];
      application?: components['schemas']['ApplicationInstallRequest'] | null;
      /** Confirm Name */
      confirm_name: string;
      /** Image Id */
      image_id?: string | null;
      /**
       * Retire Application
       * @default false
       */
      retire_application: boolean;
    };
    /** Receipt */
    Receipt: {
      /** Evidence */
      evidence?: {
        [key: string]: unknown;
      } | null;
      /**
       * Outcome
       * @enum {string}
       */
      outcome: 'applied' | 'verified' | 'failed' | 'unknown';
      /** Signature */
      signature: string;
    };
    /** RecoveryRequest */
    RecoveryRequest: {
      /**
       * Previous Execution Stopped
       * @default false
       */
      previous_execution_stopped: boolean;
    };
    /** ReinstallOperation */
    ReinstallOperation: {
      /**
       * Action
       * @constant
       */
      action: 'reinstall';
      /** Application Error */
      application_error?: string | null;
      /** Application Service Id */
      application_service_id?: string | null;
      /** Created At */
      created_at: string;
      /** Error */
      error: string;
      /** Finished At */
      finished_at: string | null;
      /** Retired Service Ids */
      retired_service_ids?: string[];
      /** Snapshot Name */
      snapshot_name: string;
      /** Snapshot Operation Id */
      snapshot_operation_id: string;
      /**
       * Status
       * @enum {string}
       */
      status: 'queued' | 'running' | 'succeeded' | 'failed';
    };
    /** ReleaseCapability */
    ReleaseCapability: {
      /** Actions */
      actions: string[];
      /** Applications */
      applications: string[];
      /** Consent */
      consent: string;
      /** Migration Rules */
      migration_rules: {
        [key: string]: string;
      };
      /** Safety */
      safety: string;
      /** Status */
      status: string;
      /** Transitions */
      transitions: {
        [key: string]: components['schemas']['ReleaseTransition'][];
      };
      /** Unavailable */
      unavailable: components['schemas']['UnavailableCapability'][];
    };
    /** ReleaseTransition */
    ReleaseTransition: {
      /**
       * Action
       * @enum {string}
       */
      action: 'update-application' | 'rollback-application';
      /** Source Image */
      source_image: string;
      /** Source Recipe */
      source_recipe: string;
      /** Source Validation Scope */
      source_validation_scope: string;
      /** Source Version */
      source_version: string;
      /** Target Image */
      target_image: string;
      /** Target Recipe */
      target_recipe: string;
      /** Target Validation Scope */
      target_validation_scope: string;
      /** Target Version */
      target_version: string;
    };
    /** RootPasswordRequest */
    RootPasswordRequest: {
      /**
       * Root Password
       * Format: password
       */
      root_password: string;
    };
    /** ServiceCreateRequest */
    ServiceCreateRequest: {
      /**
       * Application Id
       * @enum {string}
       */
      application_id: 'nextcloud' | 'n8n' | 'hermes' | 'openclaw';
      configuration?: components['schemas']['ApplicationConfiguration'];
      instance: components['schemas']['InstanceCreateRequest'];
      management?: components['schemas']['ManagementConfiguration'];
      publication?: components['schemas']['PublicationRequest'] | null;
      /** Router Reference */
      router_reference?: string | null;
      secrets?: components['schemas']['ApplicationSecrets'];
    };
    /** ServiceDelegations */
    ServiceDelegations: {
      capabilities: components['schemas']['DelegationCapabilities'];
      /** Delegations */
      delegations: components['schemas']['DelegationGrant'][];
    };
    /** ServiceDomains */
    ServiceDomains: {
      /** Active Primary */
      active_primary:
        components['schemas']['ExternalDomain'] | components['schemas']['ManagedDomain'] | null;
      /** Domains */
      domains: components['schemas']['ExternalDomain'][];
      primary: components['schemas']['ManagedDomain'] | null;
    };
    /** ServiceEnvelope */
    ServiceEnvelope: {
      /** Domains */
      domains: {
        [key: string]: unknown;
      }[];
      publication: components['schemas']['PublicationStatus'];
      /** Service Id */
      service_id: string;
    } & {
      [key: string]: unknown;
    };
    /** SnapshotRequest */
    SnapshotRequest: Record<string, never>;
    /** SshKeyRequest */
    SshKeyRequest: {
      /** Public Key */
      public_key: string;
    };
    /** TLSObservation */
    TLSObservation: {
      /** Failures */
      failures: number;
      /** Fingerprint */
      fingerprint?: string | null;
      /** Last Probe Ok */
      last_probe_ok: boolean;
      /**
       * Next Probe At
       * Format: date-time
       */
      next_probe_at: string;
      /**
       * Observed At
       * Format: date-time
       */
      observed_at: string;
      /** Renewed At */
      renewed_at?: string | null;
      /** Valid Until */
      valid_until?: string | null;
    };
    /** UnavailableCapability */
    UnavailableCapability: {
      /** Channels */
      channels?: string[] | null;
      /** Code */
      code: string;
      /** Reason */
      reason?: string | null;
      /** Scope */
      scope: string;
    };
    /** ValidationError */
    ValidationError: {
      /** Context */
      ctx?: Record<string, never>;
      /** Input */
      input?: unknown;
      /** Location */
      loc: (string | number)[];
      /** Message */
      msg: string;
      /** Error Type */
      type: string;
    };
  };
  responses: never;
  parameters: never;
  requestBodies: never;
  headers: never;
  pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
  live_health_live_get: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  ready_health_ready_get: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  agent_provider_models_v1_agent_providers_models_post: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['AgentModelsRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  application_schemas_v1_application_schemas_get: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  application_schema_v1_application_schemas__application_id__get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        application_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  applications_catalog_v1_applications_get: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['ApplicationDetails'][];
        };
      };
    };
  };
  listRequestAudit: {
    parameters: {
      query?: {
        after?: number;
        category?: string | null;
        limit?: number;
        resource_id?: string | null;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  domain_availability_v1_domains_availability_get: {
    parameters: {
      query: {
        subdomain: string;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DomainAvailability'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listEnvironments: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  listEvents: {
    parameters: {
      query?: {
        after?: number;
        limit?: number;
        offset?: number;
        operation_id?: string | null;
        sort?: 'asc' | 'desc';
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listEventFeed: {
    parameters: {
      query?: {
        after?: string | null;
        limit?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getEventsHead: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  streamEvents: {
    parameters: {
      query?: {
        after?: string | null;
        seconds?: number;
      };
      header?: {
        'Last-Event-ID'?: string | null;
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  get_delegation_challenge_v1_guest_delegations__grant_id__get: {
    parameters: {
      query?: never;
      header?: {
        'x-iacp-pairing'?: string | null;
      };
      path: {
        grant_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DelegationChallenge'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  claim_delegation_v1_guest_delegations__grant_id__claim_post: {
    parameters: {
      query?: never;
      header?: {
        'x-iacp-pairing'?: string | null;
      };
      path: {
        grant_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['Consent'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DelegationState'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  submit_delegation_result_v1_guest_delegations__grant_id__result_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        grant_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['Receipt'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DelegationState'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  start_delegation_v1_guest_delegations__grant_id__start_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        grant_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['Consent'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DelegationExecution'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  guest_operation_v1_guest_operations__guest_operation_id__get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        guest_operation_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listImages: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  listInstances: {
    parameters: {
      query?: {
        include_deleted?: boolean;
        limit?: number;
        name?: string | null;
        offset?: number;
        status?: string | null;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  createInstance: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
        'X-IACP-Test-Campaign'?: string | null;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['InstanceCreateRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getInstance: {
    parameters: {
      query?: {
        include_deleted?: boolean;
      };
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  deleteInstance: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  install_application_on_instance_v1_instances__instance_id__applications_post: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['ApplicationInstallRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getInstanceCapabilities: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['InstanceCapabilities'];
        };
      };
      404: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listConsoleSessions: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  createConsoleSession: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['ConsoleSessionRequest'];
      };
    };
    responses: {
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getConsoleSession: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        session_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  closeConsoleSession: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        session_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  reconcile_instance_dns_v1_instances__instance_id__dns_reconcile_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  operateInstanceDocker: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DockerOperationRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listInstanceDockerProjects: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  createInstanceDockerProject: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DockerProjectRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getInstanceDockerProject: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        name: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  updateInstanceDockerProject: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
        name: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DockerProjectRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  deleteInstanceDockerProject: {
    parameters: {
      query?: {
        remove_volumes?: boolean;
      };
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
        name: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  updateInstanceDockerEnvironment: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
        name: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['EnvironmentChangeRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  revealInstanceDockerVariable: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        name: string;
        variable: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listInstanceDockerRevisions: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        name: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getInstanceDockerRevision: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        name: string;
        revision: number;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listInstanceDockerRoutes: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        name: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  createInstanceDockerRoute: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
        name: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DockerRouteRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getInstanceDockerRoute: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        name: string;
        route_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  deleteInstanceDockerRoute: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
        name: string;
        route_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  publishInstanceDockerRoute: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
        name: string;
        route_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  validateInstanceDockerProject: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DockerProjectRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getInstanceFirewall: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['FirewallState'];
        };
      };
      404: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
    };
  };
  setInstanceFirewall: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['FirewallSettingsRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['FirewallState'];
        };
      };
      404: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
    };
  };
  addInstanceFirewallRule: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['FirewallRuleRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['FirewallState'];
        };
      };
      404: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
    };
  };
  updateInstanceFirewallRule: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        rule_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['FirewallRuleRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['FirewallState'];
        };
      };
      404: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
    };
  };
  removeInstanceFirewallRule: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        rule_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['FirewallState'];
        };
      };
      404: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
    };
  };
  getInstanceMetrics: {
    parameters: {
      query?: {
        timeframe?: string;
      };
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getInstanceNetwork: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getInstancePower: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  rebootInstance: {
    parameters: {
      query?: never;
      header: {
        'Idempotency-Key': string;
      };
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  shutdownInstance: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  startInstance: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  provisionInstance: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': components['schemas']['ProvisionRequest'] | null;
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  reconcileInstance: {
    parameters: {
      query?: {
        source_operation_id?: string | null;
      };
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  reinstallInstance: {
    parameters: {
      query?: never;
      header: {
        'Idempotency-Key': string;
      };
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['RebuildRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['ReinstallOperation'];
        };
      };
      404: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      409: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
      503: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
    };
  };
  getReinstallImpact: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getReinstall: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        operation_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['ReinstallOperation'];
        };
      };
      404: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['MaintenanceError'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getInstanceRootPassword: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  setInstanceRootPassword: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['RootPasswordRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getInstanceSnapshotOperation: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        operation_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listInstanceSnapshots: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  createInstanceSnapshot: {
    parameters: {
      query?: never;
      header: {
        'Idempotency-Key': string;
      };
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['SnapshotRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  deleteInstanceSnapshot: {
    parameters: {
      query?: never;
      header: {
        'Idempotency-Key': string;
      };
      path: {
        instance_id: string;
        name: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  restoreInstanceSnapshot: {
    parameters: {
      query?: never;
      header: {
        'Idempotency-Key': string;
      };
      path: {
        instance_id: string;
        name: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listInstanceSshKeys: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  addInstanceSshKey: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['SshKeyRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  removeInstanceSshKey: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        instance_id: string;
        key_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listNetworkProfiles: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  retained_addresses_v1_network_retained_addresses_get: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  getObservability: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  listOperations: {
    parameters: {
      query?: {
        instance_id?: string | null;
        limit?: number;
        offset?: number;
        status?: string | null;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  enqueueOperation: {
    parameters: {
      query?: never;
      header: {
        'Idempotency-Key': string;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['OperationRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getOperation: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        operation_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listPlans: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  provisioning_catalog_v1_provisioning_catalog_get: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['ProvisioningCatalog'];
        };
      };
    };
  };
  confirm_router_revocation_v1_router_reconciliation__service_id___router_reference__confirm_post: {
    parameters: {
      query?: {
        rotation_id?: string | null;
      };
      header?: {
        authorization?: string | null;
      };
      path: {
        router_reference: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  verify_router_binding_v1_router_reconciliation__service_id___router_reference__verify_post: {
    parameters: {
      query?: {
        rotation_id?: string | null;
      };
      header?: {
        authorization?: string | null;
      };
      path: {
        router_reference: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  pending_router_revocations_v1_router_reconciliation_pending_get: {
    parameters: {
      query?: never;
      header?: {
        authorization?: string | null;
      };
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  list_service_instances_v1_service_instances_get: {
    parameters: {
      query?: {
        limit?: number;
        offset?: number;
      };
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  create_service_instance_v1_service_instances_post: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
        'X-IACP-Test-Campaign'?: string | null;
      };
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['ServiceCreateRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  get_service_instance_v1_service_instances__service_id__get: {
    parameters: {
      query?: {
        include_deleted?: boolean;
      };
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['ServiceEnvelope'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  delete_service_instance_v1_service_instances__service_id__delete: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  create_access_link_v1_service_instances__service_id__access_link_post: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  read_access_link_v1_service_instances__service_id__access_link__guest_operation_id__get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        guest_operation_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  application_removal_impact_v1_service_instances__service_id__application_removal_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  remove_application_v1_service_instances__service_id__application_removal_post: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['ApplicationRemovalRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  configure_service_connections_v1_service_instances__service_id__connections_post: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['ApplicationConnectionRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  retrieve_service_credentials_v1_service_instances__service_id__credentials_post: {
    parameters: {
      query?: never;
      header: {
        'Idempotency-Key': string;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  service_delegations_v1_service_instances__service_id__delegations_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['ServiceDelegations'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  delegate_owner_action_v1_service_instances__service_id__delegations_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['OwnerOffer'];
      };
    };
    responses: {
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['OwnerDelegationOffer'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  revoke_delegation_v1_service_instances__service_id__delegations__grant_id__delete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        grant_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DelegationState'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  reconcile_delegation_v1_service_instances__service_id__delegations__grant_id__reconcile_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        grant_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DelegationState'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  deliver_service_v1_service_instances__service_id__deliver_post: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
        'X-IACP-Credential-Receipt'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_operation_v1_service_instances__service_id__docker_operations_post: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DockerOperationRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_project_list_v1_service_instances__service_id__docker_projects_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_project_create_v1_service_instances__service_id__docker_projects_post: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DockerProjectRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_project_read_v1_service_instances__service_id__docker_projects__name__get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        name: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_project_update_v1_service_instances__service_id__docker_projects__name__put: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        name: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DockerProjectRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_project_delete_v1_service_instances__service_id__docker_projects__name__delete: {
    parameters: {
      query?: {
        remove_volumes?: boolean;
      };
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        name: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_project_environment_v1_service_instances__service_id__docker_projects__name__environment_patch: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        name: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['EnvironmentChangeRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_project_reveal_v1_service_instances__service_id__docker_projects__name__environment__variable__reveal_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        name: string;
        service_id: string;
        variable: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_project_revisions_v1_service_instances__service_id__docker_projects__name__revisions_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        name: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_project_revision_v1_service_instances__service_id__docker_projects__name__revisions__revision__get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        name: string;
        revision: number;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listDockerRoutes: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        name: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  createDockerRoute: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        name: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DockerRouteRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getDockerRoute: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        name: string;
        route_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  deleteDockerRoute: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        name: string;
        route_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  publishDockerRoute: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        name: string;
        route_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  docker_project_validate_v1_service_instances__service_id__docker_projects_validate_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DockerProjectRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  service_domains_v1_service_instances__service_id__domains_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['ServiceDomains'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  attach_external_domain_v1_service_instances__service_id__domains_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['ExternalDomainRequest'];
      };
    };
    responses: {
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DomainReservation'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  detach_external_domain_v1_service_instances__service_id__domains__domain_id__delete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        domain_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DomainDetachment'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  apply_external_domain_v1_service_instances__service_id__domains__domain_id__apply_post: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        domain_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['DomainChangeRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DomainChangeQueued'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  renew_external_challenge_v1_service_instances__service_id__domains__domain_id__challenge_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        domain_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DomainChallengeRenewal'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  delegate_domain_v1_service_instances__service_id__domains__domain_id__delegations_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        domain_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['Offer'];
      };
    };
    responses: {
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DomainDelegationOffer'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  verify_external_domain_v1_service_instances__service_id__domains__domain_id__verify_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        domain_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DomainOwnershipVerification'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  verify_external_alias_v1_service_instances__service_id__domains__domain_id__verify_alias_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        domain_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DomainPublicationVerification'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  verify_external_primary_v1_service_instances__service_id__domains__domain_id__verify_primary_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        domain_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DomainPublicationVerification'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  verify_external_redirect_v1_service_instances__service_id__domains__domain_id__verify_redirect_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        domain_id: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['DomainPublicationVerification'];
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  service_environment_v1_service_instances__service_id__environment_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  change_service_environment_v1_service_instances__service_id__environment_patch: {
    parameters: {
      query?: never;
      header?: {
        'Idempotency-Key'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['EnvironmentChangeRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  reveal_service_environment_v1_service_instances__service_id__environment__name__reveal_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        name: string;
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  validate_service_environment_v1_service_instances__service_id__environment_validate_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['EnvironmentChangeRequest'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  create_guest_operation_v1_service_instances__service_id__guest_operations_post: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['GuestOperationRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  service_management_v1_service_instances__service_id__management_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  revoke_service_management_v1_service_instances__service_id__management_delete: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getServiceProvisioning: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  reauthenticateAgent: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['AgentReauthenticationRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  createApplicationReleaseOperation: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['ApplicationReleaseRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getApplicationReleases: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  service_tls_ca_v1_service_instances__service_id__tls_ca_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        service_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  get_service_job_v1_service_jobs__job_id__get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        job_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  cancel_service_job_v1_service_jobs__job_id__cancel_post: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        job_id: string;
      };
      cookie?: never;
    };
    requestBody?: {
      content: {
        'application/json': components['schemas']['RecoveryRequest'] | null;
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  get_service_device_login_v1_service_jobs__job_id__device_login_get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        job_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  retry_service_job_v1_service_jobs__job_id__retry_post: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        job_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['RecoveryRequest'];
      };
    };
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  restartSubscription: {
    parameters: {
      query?: never;
      header?: {
        'idempotency-key'?: string | null;
      };
      path: {
        job_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      202: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  getServiceJobTrace: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        job_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  service_workers_v1_service_workers_get: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
  create_test_campaign_v1_test_campaigns_post: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['CampaignRequest'];
      };
    };
    responses: {
      201: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  get_test_campaign_v1_test_campaigns__run_id__get: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        run_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  finish_test_campaign_v1_test_campaigns__run_id__finish_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        run_id: string;
      };
      cookie?: never;
    };
    requestBody: {
      content: {
        'application/json': components['schemas']['CampaignFinish'];
      };
    };
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  heartbeat_test_campaign_v1_test_campaigns__run_id__heartbeat_post: {
    parameters: {
      query?: never;
      header?: never;
      path: {
        run_id: string;
      };
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
      422: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': components['schemas']['HTTPValidationError'];
        };
      };
    };
  };
  listWorkers: {
    parameters: {
      query?: never;
      header?: never;
      path?: never;
      cookie?: never;
    };
    requestBody?: never;
    responses: {
      200: {
        headers: {
          [name: string]: unknown;
        };
        content: {
          'application/json': unknown;
        };
      };
    };
  };
}
