import { google } from "googleapis";
import { createHash, randomBytes } from "node:crypto";

interface TokenData {
  access_token: string;
  refresh_token: string;
  scope: string;
  token_type: string;
  expiry_date: number;
  code_verifier?: string;
}

const stateStore = new Map<string, { codeVerifier: string; expiresAt: number }>();
let cachedTokens: TokenData | null = null;

function getOAuth2Client() {
  const clientId = process.env.GOOGLE_ADSENSE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_ADSENSE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_ADSENSE_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Missing Google AdSense OAuth credentials. Set GOOGLE_ADSENSE_CLIENT_ID, GOOGLE_ADSENSE_CLIENT_SECRET, and GOOGLE_ADSENSE_REDIRECT_URI environment variables.",
    );
  }

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

function generateCodeVerifier() {
  return randomBytes(32).toString("base64url");
}

function generateCodeChallenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function getAuthUrl(
  scopes: string[] = ["https://www.googleapis.com/auth/adsense.readonly"],
) {
  const oauth2Client = getOAuth2Client();
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = generateCodeChallenge(codeVerifier);
  const state = randomBytes(16).toString("base64url");
  
  stateStore.set(state, { codeVerifier, expiresAt: Date.now() + 10 * 60 * 1000 });
  
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: scopes,
    prompt: "consent",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  } as Parameters<typeof oauth2Client.generateAuthUrl>[0]);
}

export async function getTokensFromCode(code: string, state: string): Promise<TokenData> {
  const stored = stateStore.get(state);
  if (!stored || stored.expiresAt < Date.now()) {
    throw new Error("Invalid or expired state parameter");
  }
  stateStore.delete(state);
  
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({ code_verifier: stored.codeVerifier } as Parameters<typeof oauth2Client.setCredentials>[0]);
  const { tokens } = await oauth2Client.getToken(code);
  return tokens as TokenData;
}

export async function refreshAccessToken(
  refreshToken: string,
): Promise<TokenData> {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  const { credentials } = await oauth2Client.refreshAccessToken();
  return credentials as TokenData;
}

function getAdsenseClient(tokens: TokenData) {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);
  return google.adsense({ version: "v2", auth: oauth2Client });
}

export async function listAccounts(tokens: TokenData) {
  const adsense = getAdsenseClient(tokens);
  const response = await adsense.accounts.list();
  return (response.data as { accounts?: unknown[] }).accounts ?? [];
}

export async function listAdClients(tokens: TokenData, accountName: string) {
  const adsense = getAdsenseClient(tokens);
  const response = await adsense.accounts.adclients.list({
    parent: accountName,
  });
  return (response.data as { adClients?: unknown[] }).adClients ?? [];
}

export async function listAdUnits(tokens: TokenData, parent: string) {
  const adsense = getAdsenseClient(tokens);
  const response = await adsense.accounts.adclients.adunits.list({
    parent,
  });
  return (response.data as { adUnits?: unknown[] }).adUnits ?? [];
}

export async function generateReport(
  tokens: TokenData,
  accountName: string,
  options: {
    dateRange?: string;
    metrics?: string[];
    dimensions?: string[];
  } = {},
) {
  const adsense = getAdsenseClient(tokens);
  const response = await (
    adsense.accounts.reports.generate as (params: {
      account: string;
      dateRange?: string;
      metric?: string[];
      dimension?: string[];
    }) => Promise<{ data: unknown }>
  )({
    account: accountName,
    dateRange: options.dateRange ?? "LAST_30_DAYS",
    metric: options.metrics ?? [
      "ESTIMATED_EARNINGS",
      "PAGE_VIEWS",
      "CLICKS",
      "CTR",
      "COST_PER_CLICK",
      "PAGE_RPM",
    ],
    dimension: options.dimensions ?? ["DATE"],
  });
  return response.data;
}

export async function getSavedReport(tokens: TokenData, reportName: string) {
  const adsense = getAdsenseClient(tokens);
  // @ts-expect-error - googleapis types missing get method on saved reports
  const response = await adsense.accounts.reports.saved.get({
    name: reportName,
  });
  return response.data;
}

export function setCachedTokens(tokens: TokenData) {
  cachedTokens = tokens;
}

export function getCachedTokens(): TokenData | null {
  return cachedTokens;
}
