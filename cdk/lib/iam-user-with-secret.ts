import * as cdk from "aws-cdk-lib";
import { Stack, StackProps, CfnOutput } from "aws-cdk-lib";
import * as iam from "aws-cdk-lib/aws-iam";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";

export interface IamUserWithSecretStackProps extends StackProps {
  userName: string;
}

export class IamUserWithSecretStack extends Stack {
  constructor(
    scope: Construct,
    id: string,
    props: IamUserWithSecretStackProps
  ) {
    super(scope, id, props);

    const { userName } = props;

    // 1. Create IAM user
    const user = new iam.User(this, "GitHubActionsUser", {
      userName: userName,
    });

    user.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName("AdministratorAccess")
    );

    // 2. Create access keys
    const accessKey = new iam.CfnAccessKey(this, "GitHubActionsAccessKeys", {
      userName: user.userName,
    });

    // 3. Store in Secrets Manager
    const secret = new secretsmanager.Secret(this, "GitHubActionsSecret", {
      secretName: "GitHubActionsSecret",
      description: "Access keys for cdk-generated-user",
      secretObjectValue: {
        AccessKeyId: cdk.SecretValue.unsafePlainText(accessKey.ref),
        SecretAccessKey: cdk.SecretValue.unsafePlainText(
          accessKey.attrSecretAccessKey
        ),
      },
    });

    // 4. Outputs
    new CfnOutput(this, "SecretArn", {
      value: secret.secretArn,
    });
  }
}
