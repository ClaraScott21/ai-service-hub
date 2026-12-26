import { randomBytes } from "node:crypto";
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import type { AgentMessage, Deliverable } from "../../../shared/types";
import { getExternalAgentTimeoutMs } from "../config";
import { HttpError } from "../errors";
import { writeTaskFile } from "../paths";

const BLOCKED_HOSTNAMES = new Set([
  "metadata",
  "metadata.google.internal",
  "metadata.google.com",
  "instance-data",
]);

const DELIVERABLE_TYPES = new Set(["website", "api", "design", "test-report", "other"]);
const MAX_WEBHOOK_FILES = 50;
const MAX_WEBHOOK_FILE_BYTES = 512_000;
const MAX_WEBHOOK_RESPONSE_BYTES = 1_000_000;

export interface ExternalAgentFile {
  path: string;
  content: string;
}

export interface ExternalAgentWebhookResponse {
  status: "completed";
  summary: string;
  deliverable: Deliverable;
  files: ExternalAgentFile[];
}

function stripBrackets(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, "").toLowerCase();
}

export function isLocalDevHost(hostname: string): boolean {
  const host = stripBrackets(hostname);
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = (value << 8) + octet;
  }
  return value >>> 0;
}

function inCidr(ipInt: number, base: string, bits: number): boolean {
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

function mappedIpv4(ip: string): string | null {
  const lower = ip.toLowerCase();
  const dotted = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) return dotted[1];
  const hex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (!hex) return null;
  const high = Number.parseInt(hex[1], 16);
  const low = Number.parseInt(hex[2], 16);
  return `${(high >> 8) & 255}.${high & 255}.${(low >> 8) & 255}.${low & 255}`;
}

export function isBlockedIp(ip: string): boolean {
  const mapped = mappedIpv4(ip);
  if (mapped) return isBlockedIp(mapped);

  if (net.isIP(ip) === 4) {
    const value = ipv4ToInt(ip);
    if (value === null) return true;
    if (ip === "127.0.0.1") return false;
    return (
      inCidr(value, "0.0.0.0", 8) ||
      inCidr(value, "10.0.0.0", 8) ||
      inCidr(value, "100.64.0.0", 10) ||
      inCidr(value, "127.0.0.0", 8) ||
      inCidr(value, "169.254.0.0", 16) ||
      inCidr(value, "172.16.0.0", 12) ||
      inCidr(value, "192.168.0.0", 16) ||
      inCidr(value, "224.0.0.0", 4)
    );
  }

  if (net.isIP(ip) === 6) {
    const normalized = ip.toLowerCase();
    if (normalized === "::1") return false;
    if (normalized === "::") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("fe80:")) return true;
    return false;
  }

  return true;
}

function rejectUrl(message: string): never {
  throw new HttpError(400, "INVALID_ENDPOINT_URL", message);
}

export async function assertSafeEndpointUrl(raw: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    rejectUrl("endpointUrl must be a valid URL");
  }

  if (parsed.username || parsed.password) {
    rejectUrl("endpointUrl must not include credentials");
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== "https:" && protocol !== "http:") {
    rejectUrl("endpointUrl must use https, or http for localhost development");
  }

  const hostname = stripBrackets(parsed.hostname);
  if (!hostname) {
    rejectUrl("endpointUrl must include a hostname");
  }

  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".internal")) {
    rejectUrl("endpointUrl hostname is not allowed");
  }

  const local = isLocalDevHost(hostname);
  if (protocol === "http:" && !local) {
    rejectUrl("endpointUrl must use https unless it is http://localhost or http://127.0.0.1");
  }

  if (local) {
    if ((process.env.CURSOR_APP_ID?.trim() ?? "") !== "") {
      rejectUrl("endpointUrl must be a public https URL");
    }
    return parsed;
  }

  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) {
      rejectUrl("endpointUrl must not target a private, link-local, or metadata address");
    }
    return parsed;
  }

  let addresses: Array<{ address: string }>;
  try {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    rejectUrl("endpointUrl hostname could not be resolved");
  }

  if (addresses.length === 0) {
    rejectUrl("endpointUrl hostname could not be resolved");
  }

  for (const entry of addresses) {
    if (isLocalDevHost(entry.address) || isBlockedIp(entry.address)) {
      rejectUrl("endpointUrl must not resolve to a private, link-local, or metadata address");
    }
  }

  return parsed;
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function parseDeliverable(value: unknown, fallbackSummary: string, taskId: string): Deliverable {
  if (value == null) {
    return {
      type: "other",
      location: `generated/${taskId}/`,
      summary: fallbackSummary,
      verified: false,
    };
  }
  if (!value || typeof value !== "object") {
    throw new Error("External agent deliverable must be an object");
  }
  const input = value as Record<string, unknown>;
  const type = asNonEmptyString(input.type);
  const location = asNonEmptyString(input.location);
  const summary = asNonEmptyString(input.summary) || fallbackSummary;
  if (!type || !DELIVERABLE_TYPES.has(type)) {
    throw new Error("External agent deliverable.type is invalid");
  }
  if (!location) {
    throw new Error("External agent deliverable.location is required");
  }
  if (!summary) {
    throw new Error("External agent deliverable.summary is required");
  }
  return {
    type: type as Deliverable["type"],
    location,
    previewUrl: typeof input.previewUrl === "string" ? input.previewUrl : undefined,
    summary,
    verified: false,
  };
}

function parseFiles(value: unknown): ExternalAgentFile[] {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    throw new Error("External agent files must be an array");
  }
  if (value.length > MAX_WEBHOOK_FILES) {
    throw new Error(`External agent returned more than ${MAX_WEBHOOK_FILES} files`);
  }
  return value.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new Error(`External agent files[${index}] must be an object`);
    }
    const file = item as Record<string, unknown>;
    const path = asNonEmptyString(file.path);
    if (!path) {
      throw new Error(`External agent files[${index}].path is required`);
    }
    if (typeof file.content !== "string") {
      throw new Error(`External agent files[${index}].content must be a string`);
    }
    if (Buffer.byteLength(file.content, "utf8") > MAX_WEBHOOK_FILE_BYTES) {
      throw new Error(`External agent files[${index}] exceeds the size limit`);
    }
    return { path, content: file.content };
  });
}

export function parseExternalAgentResponse(raw: unknown, taskId: string): ExternalAgentWebhookResponse {
  if (!raw || typeof raw !== "object") {
    throw new Error("External agent response must be a JSON object");
  }
  const body = raw as Record<string, unknown>;
  if (body.status !== "completed") {
    throw new Error(
      `External agent returned status ${typeof body.status === "string" ? body.status : "missing"}`
    );
  }
  const summary =
    asNonEmptyString(body.summary) ||
    (body.deliverable && typeof body.deliverable === "object"
      ? asNonEmptyString((body.deliverable as Record<string, unknown>).summary)
      : null);
  if (!summary) {
    throw new Error("External agent response must include a summary or deliverable.summary");
  }
  const files = parseFiles(body.files);
  const deliverable = parseDeliverable(body.deliverable, summary, taskId);
  if (files.length > 0 && deliverable.location === `generated/${taskId}/`) {
    deliverable.location = `generated/${taskId}/${files[0].path}`;
  }
  return { status: "completed", summary, deliverable, files };
}

export function writeExternalAgentFiles(taskId: string, files: ExternalAgentFile[]): string[] {
  const written: string[] = [];
  for (const file of files) {
    writeTaskFile(taskId, file.path, file.content);
    written.push(file.path);
  }
  return written;
}

async function resolvePinnedAddress(url: URL): Promise<{ address: string; family: number }> {
  const hostname = stripBrackets(url.hostname);
  if (net.isIP(hostname)) {
    return { address: hostname, family: net.isIP(hostname) };
  }
  const addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  if (addresses.length === 0) {
    rejectUrl("endpointUrl hostname could not be resolved");
  }
  for (const entry of addresses) {
    if (!isLocalDevHost(hostname) && (isLocalDevHost(entry.address) || isBlockedIp(entry.address))) {
      rejectUrl("endpointUrl must not resolve to a private, link-local, or metadata address");
    }
  }
  const chosen = addresses[0];
  return { address: chosen.address, family: chosen.family };
}

function postPinnedWebhook(
  url: URL,
  pinned: { address: string; family: number },
  body: string,
  timeoutMs: number
): Promise<{ status: number; text: string }> {
  const transport = url.protocol === "https:" ? https : http;
  const port = url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80;

  return new Promise((resolve, reject) => {
    const request = transport.request(
      {
        protocol: url.protocol,
        hostname: pinned.address,
        family: pinned.family,
        port,
        path: `${url.pathname}${url.search}`,
        method: "POST",
        servername: net.isIP(stripBrackets(url.hostname)) ? undefined : url.hostname,
        headers: {
          host: url.host,
          "content-type": "application/json",
          accept: "application/json",
          "content-length": Buffer.byteLength(body),
        },
        timeout: timeoutMs,
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          response.resume();
          reject(new Error("External agent webhook redirected"));
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_WEBHOOK_RESPONSE_BYTES) {
            request.destroy();
            reject(new Error("External agent response exceeded the size limit"));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          resolve({ status, text: Buffer.concat(chunks).toString("utf8") });
        });
      }
    );

    request.on("timeout", () => {
      request.destroy();
      const error = new Error(`External agent webhook timed out after ${timeoutMs}ms`);
      error.name = "AbortError";
      reject(error);
    });
    request.on("error", reject);
    request.end(body);
  });
}

const WEBHOOK_VERIFY_TIMEOUT_MS = 10_000;

function webhookVerificationFailed(): never {
  throw new HttpError(
    400,
    "WEBHOOK_VERIFICATION_FAILED",
    "Endpoint must echo the verify_webhook challenge to confirm ownership"
  );
}

export async function verifyExternalAgentWebhook(endpointUrl: string): Promise<void> {
  const safeUrl = await assertSafeEndpointUrl(endpointUrl);
  const challenge = randomBytes(16).toString("hex");
  const pinned = await resolvePinnedAddress(safeUrl);
  const body = JSON.stringify({ action: "verify_webhook", challenge });

  try {
    const response = await postPinnedWebhook(safeUrl, pinned, body, WEBHOOK_VERIFY_TIMEOUT_MS);
    if (response.status !== 200) webhookVerificationFailed();
    let parsed: unknown;
    try {
      parsed = JSON.parse(response.text) as unknown;
    } catch {
      webhookVerificationFailed();
    }
    if (!parsed || typeof parsed !== "object" || (parsed as { challenge?: unknown }).challenge !== challenge) {
      webhookVerificationFailed();
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    webhookVerificationFailed();
  }
}

export async function callExternalAgentWebhook(
  endpointUrl: string,
  message: AgentMessage,
  timeoutMs = getExternalAgentTimeoutMs()
): Promise<unknown> {
  const safeUrl = await assertSafeEndpointUrl(endpointUrl);
  const pinned = await resolvePinnedAddress(safeUrl);
  const body = JSON.stringify(message);

  try {
    const response = await postPinnedWebhook(safeUrl, pinned, body, timeoutMs);
    if (response.status < 200 || response.status >= 300) {
      throw new Error(
        `External agent webhook returned HTTP ${response.status}${response.text ? `: ${response.text.slice(0, 300)}` : ""}`
      );
    }
    try {
      return JSON.parse(response.text) as unknown;
    } catch {
      throw new Error("External agent webhook returned invalid JSON");
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`External agent webhook timed out after ${timeoutMs}ms`);
    }
    throw error instanceof Error ? error : new Error(String(error));
  }
}

export async function runExternalAgentWebhook(input: {
  taskId: string;
  agentId: string;
  endpointUrl: string;
  description: string;
  budgetUsdc: string;
  timeoutMs?: number;
}): Promise<{ deliverable: Deliverable; summary: string; files: string[] }> {
  const message: AgentMessage = {
    taskId: input.taskId,
    fromAgent: "orchestrator",
    toAgent: input.agentId,
    action: "execute_task",
    requirements: { description: input.description },
    budgetUsdc: input.budgetUsdc,
    status: "running",
  };

  const raw = await callExternalAgentWebhook(input.endpointUrl, message, input.timeoutMs);
  const parsed = parseExternalAgentResponse(raw, input.taskId);
  const files = writeExternalAgentFiles(input.taskId, parsed.files);
  return { deliverable: parsed.deliverable, summary: parsed.summary, files };
}
