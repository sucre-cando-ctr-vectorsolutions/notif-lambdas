'use strict';

const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

const _cache = {};

/**
 * Fetches a JSON secret from AWS Secrets Manager with in-memory caching.
 * On cold start the secret is fetched once and reused for the Lambda lifetime.
 *
 * In local dev (NODE_ENV=development or missing secret ARN) returns null so
 * callers can fall back to environment variables.
 *
 * @param {string} secretArn - ARN or name of the Secrets Manager secret
 * @returns {Promise<object|null>} Parsed JSON secret or null
 */
async function getSecret(secretArn) {
  if (!secretArn) return null;
  if (_cache[secretArn]) return _cache[secretArn];

  const client = new SecretsManagerClient();
  const { SecretString } = await client.send(
    new GetSecretValueCommand({ SecretId: secretArn }),
  );

  const parsed = JSON.parse(SecretString);
  _cache[secretArn] = parsed;
  return parsed;
}

module.exports = { getSecret };
