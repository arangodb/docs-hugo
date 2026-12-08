---
title: Create Deployment with _oasisctl_
menuTitle: Create Deployment
weight: 6
# This is a generated file, DO NOT MODIFY directly!
---

Create a new deployment

```
oasisctl create deployment [flags]
```

## Options
```
      --accept                               Accept the current terms and conditions.
  -c, --cacertificate-id string              Identifier of the CA certificate to use for the deployment
      --coordinator-memory-size int32        Set memory size of Coordinators for flexible deployments (GiB) (default 4)
      --coordinators int32                   Set number of Coordinators for flexible deployments (default 3)
      --custom-image string                  Set a custom image to use for the deployment. Only available for selected customers.
      --dbserver-disk-size int32             Set disk size of DB-Servers for flexible deployments (GiB) (default 32)
      --dbserver-memory-size int32           Set memory size of DB-Servers for flexible deployments (GiB) (default 4)
      --dbservers int32                      Set number of DB-Servers for flexible deployments (default 3)
      --deployment-profile-id string         Set the Deployment Profile to use for this deployment.
      --description string                   Description of the deployment
      --disable-foxx-authentication          Disable authentication of requests to Foxx application.
      --disk-performance-id string           Set the disk performance to use for this deployment.
      --drop-vst-support                     Drop VST protocol support to improve resilience.
      --flavor string                        Set the flavor of the deployment (coredb, aisuite = Contextual Data Platform). Use 'oasisctl list flavors' to see the available flavors. (default "coredb")
  -h, --help                                 help for deployment
  -i, --ipallowlist-id string                Identifier of the IP allowlist to use for the deployment
      --is-platform-authentication-enabled   Enable platform authentication for deployment.
      --max-node-disk-size int32             Set maximum disk size for nodes for autoscaler (GiB)
      --model string                         Set model of the deployment (default "oneshard")
      --name string                          Name of the deployment
      --node-count int32                     Set the number of desired nodes (default 3)
      --node-disk-size int32                 Set disk size for nodes (GiB)
      --node-size-id string                  Set the node size to use for this deployment
      --notification-email-address strings   Set email address(-es) that will be used for notifications related to this deployment.
  -o, --organization-id string               Identifier of the organization to create the deployment in
  -p, --project-id string                    Identifier of the project to create the deployment in
  -r, --region-id string                     Identifier of the region to create the deployment in
      --version string                       Version of ArangoDB to use for the deployment (default "default")
```

## Options Inherited From Parent Commands
```
      --endpoint string   API endpoint of the Arango Managed Platform (AMP) (default "api.cloud.arangodb.com")
      --format string     Output format (table|json) (default "table")
      --token string      Token used to authenticate at the Arango Managed Platform (AMP)
```

## See also
* [oasisctl create](_index.md)	 - Create resources

