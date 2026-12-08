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
    /** AgentBootstrapConfiguration */
    AgentBootstrapConfiguration: {
      agent: components['schemas']['AgentIdentity'];
      /** Channels */
      channels?: components['schemas']['AgentChannelConfiguration'][];
      model: components['schemas']['AgentBootstrapModel'];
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
      /** Whatsapp Cloud Access Token */
      whatsapp_cloud_access_token?: string | null;
      /** Whatsapp Cloud App Secret */
      whatsapp_cloud_app_secret?: string | null;
      /** Whatsapp Cloud Verify Token */
      whatsapp_cloud_verify_token?: string | null;
    };
    /** CampaignCase */
    CampaignCase: {
      /**
       * Application
       * @enum {string}
       */
      application: 'kvm' | 'n8n' | 'nextcloud' | 'hermes' | 'openclaw';
      /** External Domain */
      external_domain?: string | null;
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
    /** ExternalDomainRequest */
    ExternalDomainRequest: {
      /** Domain */
      domain: string;
    };
    /** HTTPValidationError */
    HTTPValidationError: {
      /** Detail */
      detail?: components['schemas']['ValidationError'][];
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
    /** ServiceCreateRequest */
    ServiceCreateRequest: {
      /**
       * Application Id
       * @enum {string}
       */
      application_id: 'nextcloud' | 'n8n' | 'hermes' | 'openclaw';
      configuration?: components['schemas']['ApplicationConfiguration'];
      instance: components['schemas']['InstanceCreateRequest'];
      publication?: components['schemas']['PublicationRequest'] | null;
      /** Router Reference */
      router_reference?: string | null;
      secrets?: components['schemas']['ApplicationSecrets'];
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
      query?: never;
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
      query?: never;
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
