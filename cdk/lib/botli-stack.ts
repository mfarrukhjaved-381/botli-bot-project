import { Duration, Stack, StackProps } from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as ecs_patterns from "aws-cdk-lib/aws-ecs-patterns";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as certificatemanager from "aws-cdk-lib/aws-certificatemanager";
import * as iam from "aws-cdk-lib/aws-iam";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as r53targets from "aws-cdk-lib/aws-route53-targets";
import { Construct } from "constructs";

export class BotliStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // VPC
    // const vpc = new ec2.Vpc(this, "BotliVPC", {
    //   maxAzs: 2,
    // });
    const vpc = ec2.Vpc.fromLookup(this, "Vpc", {
      isDefault: true,
    });

    // ECS Cluster
    const cluster = new ecs.Cluster(this, "BotliCluster", {
      vpc,
      clusterName: "botli-production",
    });

    const stripeSecret = secretsmanager.Secret.fromSecretNameV2(
      this,
      "stripeSecret",
      "bingbot/stripe-credentials"
    );

    const productionConfig = secretsmanager.Secret.fromSecretNameV2(
      this,
      "productionConfig",
      "bingbot-production-config-fhYqHk" // This one needs the full string, otherwise access error (no / in secret name and cannot find secret)
    );

    const coinbaseCredentials = secretsmanager.Secret.fromSecretNameV2(
      this,
      "coinbaseCredentials",
      "bingbot/coinbase-credentials"
    );

    // Route 53 hosted zone
    const zone = route53.HostedZone.fromHostedZoneAttributes(
      this,
      "BotliZone",
      {
        hostedZoneId: "Z07134642IZJP39KBE6LZ",
        zoneName: "botli.io",
      }
    );

    // Generate certificate with DNS validation
    const certificate = new certificatemanager.Certificate(this, "BotliCert", {
      domainName: "botli.io",
      subjectAlternativeNames: ["*.botli.io"],
      validation: certificatemanager.CertificateValidation.fromDns(zone),
    });

    const fargateService =
      new ecs_patterns.ApplicationLoadBalancedFargateService(
        this,
        "BotliService",
        {
          cluster,
          serviceName: "botli-production",
          desiredCount: 1,
          assignPublicIp: true,
          memoryLimitMiB: 1024,
          cpu: 512,
          enableExecuteCommand: true,
          taskImageOptions: {
            image: ecs.ContainerImage.fromRegistry(
              `${this.account}.dkr.ecr.${this.region}.amazonaws.com/botli`
            ),
            containerName: "botli-app",
            containerPort: 3000,
            environment: {
              NODE_ENV: "production",
              AWS_SQS_QUEUE_URL:
                "https://sqs.us-east-2.amazonaws.com/226727481316/BingBotsqsQue",
              AWS_REGION: `${this.region}`,
              ADMIN_EMAIL: "justin@bingbot.io",
            },
            secrets: {
              STRIPE_SECRET_KEY: ecs.Secret.fromSecretsManager(
                stripeSecret,
                "STRIPE_SECRET_KEY"
              ),
              VITE_STRIPE_PUBLIC_KEY: ecs.Secret.fromSecretsManager(
                stripeSecret,
                "VITE_STRIPE_PUBLIC_KEY"
              ),
              DATABASE_URL: ecs.Secret.fromSecretsManager(
                productionConfig,
                "DATABASE_URL"
              ),
              COINBASE_API_KEY: ecs.Secret.fromSecretsManager(
                coinbaseCredentials,
                "COINBASE_API_KEY"
              ),
              COINBASE_API_SECRET: ecs.Secret.fromSecretsManager(
                coinbaseCredentials,
                "COINBASE_API_SECRET"
              ),
            },
            logDriver: ecs.LogDrivers.awsLogs({ streamPrefix: "botli" }),
          },
          certificate,
          protocol: elbv2.ApplicationProtocol.HTTPS,
          redirectHTTP: true,
        }
      );

    // When you need to force a fresh revision from CDK, add a harmless env var so CDK re-registers the task definition:
    const c = fargateService.taskDefinition.defaultContainer!;
    c.addEnvironment("DEPLOY_VERSION", new Date().toISOString());

    // For WebSocket
    fargateService.loadBalancer.setAttribute(
      "idle_timeout.timeout_seconds",
      "900"
    );
    // A small deregistration delay (e.g., 120s) helps drain connections:
    fargateService.targetGroup.setAttribute(
      "deregistration_delay.timeout_seconds",
      "120"
    );
    // Session stickiness
    fargateService.targetGroup.enableCookieStickiness(
      Duration.hours(8),
      "botli.sid"
    );
    // Configure Health Check
    fargateService.targetGroup.configureHealthCheck({
      path: "/health",
      healthyHttpCodes: "200-499",
      interval: Duration.seconds(30),
      timeout: Duration.seconds(5),
      unhealthyThresholdCount: 2,
      healthyThresholdCount: 2,
    });

    // Seems like defaults don't include this necessary policy
    fargateService.taskDefinition
      .obtainExecutionRole()
      .addManagedPolicy(
        iam.ManagedPolicy.fromAwsManagedPolicyName(
          "AmazonEC2ContainerRegistryReadOnly"
        )
      );
    fargateService.taskDefinition
      .obtainExecutionRole()
      .addManagedPolicy(
        iam.ManagedPolicy.fromAwsManagedPolicyName("SecretsManagerReadWrite")
      );

    // Add SecretsManager read access to the task role
    fargateService.taskDefinition.taskRole.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName("SecretsManagerReadWrite")
    );

    // Add SQS permissions to the task role
    fargateService.taskDefinition.taskRole.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName("AmazonSQSFullAccess")
    );

    // Allow the TASK ROLE to talk to SSM Messages (required for Exec)
    fargateService.taskDefinition.taskRole.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName("AmazonSSMManagedInstanceCore")
    );

    // Create A record pointing to load balancer
    new route53.ARecord(this, "BotliAliasRecord", {
      zone,
      recordName: "",
      target: route53.RecordTarget.fromAlias(
        new r53targets.LoadBalancerTarget(fargateService.loadBalancer)
      ),
    });
  }
}
