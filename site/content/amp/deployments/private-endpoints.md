---
title: Private endpoint deployments in AMP
menuTitle: Private endpoints
weight: 5
description: >-
  Use the private endpoint feature to isolate your deployments and increase
  security
keywords:
  - private link
  - AWS PrivateLink
  - Azure Private Link
  - VPC
  - VPC peering
  - private network
---
This topic describes how to create a private endpoint deployment and
securely deploy to various cloud providers such as Google Cloud Platform (GCP)
and Amazon Web Services (AWS). Follow the steps outlined below to get started.

{{< tip >}}
In AWS, private endpoints should be located in the same region.
{{< /tip >}}

{{< info >}}
For more information about the certificates used for private endpoints, please
refer to the [How to manage certificates](../security-and-access-control/x-509-certificates.md)
section.
{{< /info >}}

## Google Cloud Platform (GCP)

Google Cloud Platform (GCP) offers a feature called
[Private Service Connect](https://cloud.google.com/vpc/docs/private-service-connect)
that allows private consumption of services across VPC networks that belong to
different groups, teams, projects, or organizations. You can publish and consume
services using the defined IP addresses which are internal to your VPC network.

In the Arango Managed Platform (AMP), you can
[create a regular deployment](_index.md#how-to-create-a-new-deployment)
and change it to a private endpoint deployment afterwards.

Such a deployment is not reachable from the internet anymore, other than via
the AMP dashboard to administrate it. To revert to a public deployment,
please contact support via **Request help** in the help menu.

To configure a private endpoint for GCP, you need to provide your Google project
names. AMP then configures a **Private Endpoint Service** that automatically
connect to private endpoints that are created for those projects.

After the creation of the **Private Endpoint Service**, you should receive a
service attachment that you need during the creation of your private endpoint(s).

1. Open the deployment you want to change.
2. In the **Quick start** section, click the **Edit** button with an ellipsis (`…`)
   icon. 
3. Click **Change to private endpoint** in the menu.
   ![Arango Managed Platform GCP Deployment Private Endpoint Menu](../../images/amp-gcp-change-to-private-endpoint.png)
4. In the configuration wizard, click **Next** to enter your configuration details.
5. Enter one or more Google project names. You can also add them later in the summary view.
   Click **Next**.
   ![Arango Managed Platform GCP Deployment Private Endpoint Setup 2](../../images/amp-gcp-private-endpoint-configure.png)
6. Configure custom DNS names. This step is optional and disabled by default.
   Note that, once enabled, this setting is immutable and cannot be reverted.
   Click **Next** to continue.
   {{< info >}}
   By default, your private endpoint is available to all VPCs that connect to it
   at `https://<endpoint_id>-pe.arangodb.cloud` with the
   [well-known certificate](../security-and-access-control/x-509-certificates.md#well-known-x509-certificates).
   If the custom DNS is enabled, you will be responsible for the DNS of your
   private endpoints.
   {{< /info >}}
   ![ArangoGraph Private Endpoint Custom DNS](../../images/amp-gcp-private-endpoint-custom-dns.png)
7. Click **Confirm Settings** to change the deployment.
8. Back in the **Overview** page, scroll down to the **Private Endpoint** section
   that is now displayed to see the connection status and to change the
   configuration.
9. AMP configures a **Private Endpoint Service**. As soon as the
   **Service Attachment** is ready, you can use it to configure the Private
   Service Connect in your VPC.

{{< tip >}}
When you create a private endpoint in AMP, both endpoints (the regular
one and the new private one) are available for two hours. During this time period,
you can switch your application to the new private endpoint. After this period,
the old endpoint is not available anymore.
{{< /tip >}}

## Amazon Web Services (AWS)

AWS offers a feature called [AWS PrivateLink](https://aws.amazon.com/privatelink)
that enables you to privately connect your Virtual Private Cloud (VPC) to
services, without exposure to the internet. You can control the specific API
endpoints, sites, and services that are reachable from your VPC.

Amazon VPC allows you to launch AWS resources into a
virtual network that you have defined. It closely resembles a traditional
network that you would normally operate, with the benefits of using the AWS
scalable infrastructure. 

In the Arango Managed Platform (AMP), you can
[create a regular deployment](_index.md#how-to-create-a-new-deployment) and change it
to a private endpoint deployment afterwards.

The ArangoDB private endpoint deployment is not exposed to public internet
anymore, other than via the AMP dashboard to administrate it. To revert
it to a public deployment, please contact the support team via **Request help**
in the help menu.

To configure a private endpoint for AWS, you need to provide the AWS principals related
to your VPC. The Arango Managed Platform (AMP) configures a **Private Endpoint Service**
that automatically connects to private endpoints that are created in those principals. 

1. Open the deployment you want to change.
2. In the **Quick start** section, click the **Edit** button with an ellipsis (`…`)
   icon.
3. Click **Change to private endpoint** in the menu.
   ![Arango Managed Platform Deployment AWS Change to Private Endpoint](../../images/amp-aws-change-to-private-endpoint.png)
4. In the configuration wizard, click **Next** to enter your configuration details.
5. Click **Add Principal** to start configuring the AWS principal(s). 
   You need to enter a valid account, which is your 12 digit AWS account ID.
   Adding usernames or role names is optional. You can also
   skip this step and add them later from the summary view.
   {{< info >}}
   Principals cannot be changed anymore once a connection has been established.
   {{< /info >}}
   {{< warning >}}
   To verify your endpoint service in AWS, you must use the same principal as
   configured in AMP. Otherwise, the service name cannot be verified.
   {{< /warning >}}
   ![Arango Managed Platform AWS Private Endpoint Configure Principals](../../images/amp-aws-endpoint-configure-principals.png)
6. Configure custom DNS names. This step is optional and disabled by default,
   you can also add or change them later from the summary view.
   Click **Next** to continue.
   {{< info >}}
   By default, your private endpoint is available to all VPCs that connect to it
   at `https://<endpoint_id>-pe.arangodb.cloud` with the well-known certificate.
   If the custom DNS is enabled, you will be responsible for the DNS of your
   private endpoints. 
   {{< /info >}}
   ![Arango Managed Platform AWS Private Endpoint Alternate DNS](../../images/amp-aws-private-endpoint-dns.png)
7. Confirm that you want to use a private endpoint for your deployment by
   clicking **Confirm Settings**.
8. Back in the **Overview** page, scroll down to the **Private Endpoint** section
   that is now displayed to see the connection status and change the
   configuration, if needed.
   ![Arango Managed Platform AWS Private Endpoint Overview](../../images/amp-aws-private-endpoint-overview.png)
   {{< info >}}
   Note that
   [Availability Zones](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-regions-availability-zones.html#concepts-availability-zones)
   are independently mapped for each AWS account. The physical location of a
   zone may differ from one account to another account. To coordinate
   Availability Zones across AWS accounts, you must use the
   [Availability Zone ID](https://docs.aws.amazon.com/ram/latest/userguide/working-with-az-ids.html).
   {{< /info >}}
   
   {{< tip >}}
   To learn more or request help from the AMP support team, click **Help**
   in the top right corner of the **Private Endpoint** section.
   {{< /tip >}}
9. AMP configures a **Private Endpoint Service**. As soon as this is available,
   you can use it in the AWS portal to create an interface endpoint to connect
   to your endpoint service. For more details, see
   [How to connect to an endpoint](https://docs.aws.amazon.com/vpc/latest/privatelink/create-endpoint-service.html#share-endpoint-service).

{{< tip >}}
To establish connectivity and enable traffic flow, make sure you add a route
from the originating machine to the interface endpoint. 
{{< /tip >}}

{{< tip >}}
When you create a private endpoint in AMP, both endpoints (the regular
one and the new private one) are available for two hours. During this time period,
you can switch your application to the new private endpoint. After this period,
the old endpoint is not available anymore.
{{< /tip >}}
