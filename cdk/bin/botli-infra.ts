#!/usr/bin/env node

import * as cdk from "aws-cdk-lib";
import { BotliStack } from "../lib/botli-stack";
import { IamUserWithSecretStack } from "../lib/iam-user-with-secret";
import { EcrStack } from "../lib/ecr-repo";

const app = new cdk.App();
const env = { account: "226727481316", region: "us-east-2" };

new BotliStack(app, "BotliStack", {
  env,
  description: "ECS cluster for Botli",
});

new IamUserWithSecretStack(app, "IAMUserStack", {
  env,
  description: "IAM role for botli",
  userName: "github-actions-user"
});

// ECR repo
new EcrStack(app, "EcrStack", {
  env,
  description: "ECR registry for botli",
});

// Apply tags globally
cdk.Tags.of(app).add('Project', 'Botli');
cdk.Tags.of(app).add('Environment', 'Production');
cdk.Tags.of(app).add('Programming', 'Rutka B.V.');
