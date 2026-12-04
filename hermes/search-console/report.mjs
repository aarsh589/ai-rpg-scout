import { sign } from "node:crypto";
import { readFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";

const tokenEndpoint = "https://oauth2.googleapis.com/token";
const scope = "https://www.googleapis.com/auth/webmasters.readonly";
const siteDomain = "airpgscout.com";
const platformHost = "ai-rpg-scout.betterwood6.chatgpt.site";
const defaultProperty = "sc-domain:" + siteDomain;
const properties = new Set([
  defaultProperty,
  ...[siteDomain, "www." + siteDomain, platformHost, "ai-rpg-scout.ai-rpg-scout.workers.dev"].map(
    (host) => "https://" + host + "/",
  ),
]);
const maxRows = 250;

// Search Console calendar dates refer to Pacific time, including on DST transitions.
export function reportWindow(days, now = new Date()) {
  if (!Number.isInteger(days) || days < 1 || days > 90)
    throw new Error("Choose a reporting window from 1 to 90 days.");
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  const midnight = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
  );
  const dayBefore = (n) =>
    new Date(midnight - n * 86400000).toISOString().slice(0, 10);
  return { startDate: dayBefore(days + 2), endDate: dayBefore(3) };
}

const exchangeEndpoint = "https://sts.googleapis.com/v1/token";
const providerResource = /^\/\/iam\.googleapis\.com\/projects\/\d+\/locations\/global\/workloadIdentityPools\/[a-z0-9-]+\/providers\/[a-z0-9-]+$/;
const reporterEndpoint = /^https:\/\/iamcredentials\.googleapis\.com\/v1\/projects\/-\/serviceAccounts\/[a-z0-9-]+(?:@|%40)[a-z0-9-]+\.iam\.gserviceaccount\.com:generateAccessToken$/;
const oidcJwt = "urn:ietf:params:oauth:token-type:jwt";

async function postForToken(fetcher, url, options, field, operation) {
  const response = await fetcher(url, {
    ...options,
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw new Error(operation + " failed (HTTP " + response.status + ").");
  const token = (await response.json())[field];
  if (typeof token !== "string" || !token)
    throw new Error(operation + " did not return an access token.");
  return token;
}

async function tokenForFederatedAccount(config, fetcher) {
  const source = config.credential_source;
  const format = source?.format ?? { type: "text" };
  const impersonation = config.service_account_impersonation_url;
  if (
    config.token_url !== exchangeEndpoint ||
    !providerResource.test(config.audience) ||
    !reporterEndpoint.test(impersonation) ||
    config.subject_token_type !== oidcJwt ||
    typeof source?.file !== "string" ||
    !isAbsolute(source.file) ||
    Object.keys(source).some((key) => key !== "file" && key !== "format") ||
    !["json", "text"].includes(format.type)
  ) throw new Error("Use a Google file-sourced OIDC workload credential with service-account impersonation.");

  let subjectToken;
  try {
    const file = (await readFile(source.file, "utf8")).trim();
    subjectToken = format.type === "json" ? JSON.parse(file)[format.subject_token_field_name] : file;
    if (typeof subjectToken !== "string" || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(subjectToken))
      throw new Error();
  } catch {
    throw new Error("The editor could not read an OIDC token from its workload credential source.");
  }
  const federated = await postForToken(fetcher, exchangeEndpoint, {
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
      audience: config.audience,
      scope: "https://www.googleapis.com/auth/iam",
      requested_token_type: "urn:ietf:params:oauth:token-type:access_token",
      subject_token_type: oidcJwt,
      subject_token: subjectToken,
    }),
  }, "access_token", "Google workload token exchange");
  return postForToken(fetcher, impersonation, {
    headers: { Authorization: "Bearer " + federated, "Content-Type": "application/json" },
    body: JSON.stringify({ scope: [scope], lifetime: "300s" }),
  }, "accessToken", "Google reporting-account impersonation");
}

async function tokenForCredentials(file, fetcher) {
  let key;
  try {
    key = JSON.parse(await readFile(file, "utf8"));
  } catch {
    throw new Error("Set GOOGLE_APPLICATION_CREDENTIALS to a readable editor credential.");
  }
  if (key?.type === "external_account") return tokenForFederatedAccount(key, fetcher);

  let assertion;
  try {
    if (key.type !== "service_account" || !key.client_email || !key.private_key)
      throw new Error();
    const iat = Math.floor(Date.now() / 1000);
    const encode = (obj) =>
      Buffer.from(JSON.stringify(obj)).toString("base64url");
    const unsigned =
      encode({ alg: "RS256", typ: "JWT" }) +
      "." +
      encode({
        iss: key.client_email,
        scope,
        aud: tokenEndpoint,
        iat,
        exp: iat + 3600,
      });
    assertion =
      unsigned +
      "." +
      sign("RSA-SHA256", Buffer.from(unsigned), key.private_key).toString(
        "base64url",
      );
  } catch {
    throw new Error(
      "Set GOOGLE_APPLICATION_CREDENTIALS to a readable Google service-account key on the editor host.",
    );
  }
  return postForToken(fetcher, tokenEndpoint, {
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  }, "access_token", "Google authentication");
}

export async function collectReport({
  days = 28,
  property = defaultProperty,
  now = new Date(),
  credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS,
  fetcher = fetch,
} = {}) {
  if (!properties.has(property))
    throw new Error("Choose a verified Scout property.");
  const window = reportWindow(days, now);
  const token = await tokenForCredentials(credentials, fetcher);
  const endpoint =
    "https://www.googleapis.com/webmasters/v3/sites/" +
    encodeURIComponent(property) +
    "/searchAnalytics/query";
  const hostPattern =
    property === defaultProperty
      ? "(www[.])?airpgscout[.]com"
      : new URL(property).hostname.replaceAll(".", "[.]");
  const publicPages =
    "^https://" +
    hostPattern +
    "/($|(games|articles|blog|reviews|comparisons|about|methodology|privacy)/([a-z0-9-]+/)?$)";
  async function report(dimensions) {
    const response = await fetcher(endpoint, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...window,
        dimensions,
        type: "web",
        dataState: "final",
        rowLimit: maxRows,
        dimensionFilterGroups: [
          {
            filters: [
              {
                dimension: "page",
                operator: "includingRegex",
                expression: publicPages,
              },
            ],
          },
        ],
      }),
    });
    if (!response.ok)
      throw new Error(
        "Search Console query failed (HTTP " +
          response.status +
          "). Verify the property, API access and quota.",
      );
    const data = await response.json();
    return (data.rows || []).map(
      ({ keys, clicks, impressions, ctr, position }) => ({
        ...Object.fromEntries(dimensions.map((name, i) => [name, keys[i]])),
        clicks,
        impressions,
        ctr,
        averagePosition: position,
      }),
    );
  }
  const [pages, pageQueries] = await Promise.all([
    report(["page"]),
    report(["page", "query"]),
  ]);
  return {
    source: "Google Search Console",
    property,
    ...window,
    dateZone: "America/Los_Angeles",
    searchType: "web",
    dataState: "final",
    rowLimitPerReport: maxRows,
    pages,
    pageQueries,
  };
}

function options(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i += 2) {
    const [arg, value] = argv.slice(i, i + 2);
    if (!value || !["--days", "--property"].includes(arg))
      throw new Error(
        "Usage: node report.mjs [--days 28] [--property sc-domain:airpgscout.com]",
      );
    values[arg.slice(2)] = arg === "--days" ? Number(value) : value;
  }
  return values;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    console.log(
      JSON.stringify(await collectReport(options(process.argv.slice(2)))),
    );
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : "Search Console report unavailable.",
    );
    process.exitCode = 1;
  }
}
