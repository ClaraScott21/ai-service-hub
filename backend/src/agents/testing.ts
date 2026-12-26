import fs from "fs";
import vm from "node:vm";
import type { Deliverable } from "../../../shared/types";
import { getPublicBaseUrl } from "../config";
import { resolveSafeTaskPath, writeTaskFile } from "../paths";
import { labelTestAi } from "../services/test-ai-label";
import { splitAcceptanceCriteria } from "../orchestrator";
import { taskIncludesWebsiteAgents } from "./deliverable-files";
import { recordMessage } from "./messages";
import { verifyDeveloperDeliverablesOnDisk } from "./non-website-verify";
import {
  SITE_FILES,
  extractLocalAssetRefs,
  fileExistsNonEmpty,
  hasCartHandlers,
  hasCheckoutHandlers,
  hasFilterHandlers,
  hasFormHandlers,
  hasInteractiveHandlers,
  mentionsEcommerce,
  mentionsFilterOrSearch,
  mentionsForm,
  requireTask,
  taskText,
} from "./site-validate";

export {
  validateDeveloperDeliverableStructure,
  verifyDeveloperDeliverablesOnDisk,
} from "./non-website-verify";

const REQUIRED_FILES = [
  SITE_FILES.index,
  SITE_FILES.app,
  SITE_FILES.styles,
  SITE_FILES.logo,
  SITE_FILES.tokens,
  SITE_FILES.data,
  SITE_FILES.store,
];

export interface VerificationCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export interface CriterionResult {
  criterion: string;
  ok: boolean;
  detail: string;
}

export interface VerificationReport {
  taskId: string;
  passed: boolean;
  checks: VerificationCheck[];
  criteria: CriterionResult[];
  verifiedAt: string;
}

function check(name: string, ok: boolean, detail: string): VerificationCheck {
  return { name, ok, detail };
}

function readIfPresent(taskId: string, relativePath: string): string | null {
  const filePath = resolveSafeTaskPath(taskId, relativePath);
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return null;
  return fs.readFileSync(filePath, "utf8");
}

function jsSyntaxError(source: string, filename: string): string | null {
  try {
    new vm.Script(source, { filename });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "with",
  "that",
  "this",
  "from",
  "when",
  "each",
  "must",
  "have",
  "show",
  "shows",
  "page",
  "site",
  "website",
  "working",
  "using",
  "into",
  "your",
  "their",
  "them",
  "then",
  "than",
  "will",
  "able",
  "user",
  "users",
]);

function distinctiveTerms(text: string): string[] {
  return [
    ...new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .split(/\s+/)
        .filter((word) => word.length >= 4 && !STOP_WORDS.has(word))
    ),
  ];
}

export function verifyGeneratedSiteOnDisk(taskId: string): VerificationReport {
  const task = requireTask(taskId);
  const checks: VerificationCheck[] = [];
  const brief = taskText(task);

  for (const relative of REQUIRED_FILES) {
    const exists = fileExistsNonEmpty(taskId, relative);
    checks.push(
      check(
        `file:${relative}`,
        exists,
        exists ? `${relative} exists and is non-empty` : `${relative} is missing or empty`
      )
    );
  }

  const html = readIfPresent(taskId, SITE_FILES.index);
  const appJs = readIfPresent(taskId, SITE_FILES.app);
  const storeJs = readIfPresent(taskId, SITE_FILES.store);
  const dataJson = readIfPresent(taskId, SITE_FILES.data);
  const css = readIfPresent(taskId, SITE_FILES.styles);
  const logo = readIfPresent(taskId, SITE_FILES.logo);
  const tokens = readIfPresent(taskId, SITE_FILES.tokens);

  if (html) {
    const looksLikeHtml = /<html[\s>]/i.test(html) && /<body[\s>]/i.test(html);
    checks.push(check("html-document", looksLikeHtml, looksLikeHtml ? "index.html is an HTML document" : "index.html is not a complete HTML document"));

    const refs = extractLocalAssetRefs(html);
    for (const asset of [SITE_FILES.styles, SITE_FILES.logo, SITE_FILES.app]) {
      const referenced = refs.includes(asset) || html.includes(asset);
      const onDisk = fileExistsNonEmpty(taskId, asset);
      checks.push(
        check(
          `html-ref:${asset}`,
          referenced && onDisk,
          referenced && onDisk
            ? `index.html references existing ${asset}`
            : `index.html is missing a working local link to ${asset}`
        )
      );
    }

    for (const ref of refs) {
      const exists = fileExistsNonEmpty(taskId, ref);
      checks.push(
        check(
          `local-asset:${ref}`,
          exists,
          exists ? `${ref} exists on disk` : `index.html references missing local file ${ref}`
        )
      );
    }
  } else {
    checks.push(check("html-document", false, "index.html is missing"));
  }

  if (appJs) {
    const error = jsSyntaxError(appJs, SITE_FILES.app);
    checks.push(check("js-syntax:app.js", !error, error ? `app.js syntax error: ${error}` : "app.js parses cleanly"));
  }
  if (storeJs) {
    const error = jsSyntaxError(storeJs, SITE_FILES.store);
    checks.push(check("js-syntax:store.js", !error, error ? `store.js syntax error: ${error}` : "store.js parses cleanly"));
  }

  if (dataJson) {
    try {
      JSON.parse(dataJson);
      checks.push(check("json:data.json", true, "data.json is valid JSON"));
    } catch (error) {
      checks.push(
        check("json:data.json", false, error instanceof Error ? error.message : "data.json is not valid JSON")
      );
    }
  }

  if (tokens) {
    try {
      JSON.parse(tokens);
      checks.push(check("json:design-tokens.json", true, "design-tokens.json is valid JSON"));
    } catch (error) {
      checks.push(
        check(
          "json:design-tokens.json",
          false,
          error instanceof Error ? error.message : "design-tokens.json is not valid JSON"
        )
      );
    }
  }

  if (logo) {
    const validSvg = /<svg[\s>]/i.test(logo) && /<\/svg>/i.test(logo);
    checks.push(check("svg:logo.svg", validSvg, validSvg ? "logo.svg is an SVG document" : "logo.svg is not valid SVG"));
  }

  const combinedJs = `${appJs || ""}\n${storeJs || ""}\n${html || ""}`;
  const interactive = hasInteractiveHandlers(combinedJs);
  checks.push(
    check(
      "interactive-handlers",
      interactive,
      interactive ? "generated site includes DOM event handlers" : "generated site has no interactive DOM/event handlers"
    )
  );

  const ecommerce = mentionsEcommerce(brief);
  if (ecommerce) {
    const cartOk = hasCartHandlers(combinedJs);
    const checkoutOk = hasCheckoutHandlers(combinedJs);
    checks.push(check("ecommerce-cart", cartOk, cartOk ? "cart handlers are present" : "task requires cart behavior, but cart handlers are missing"));
    checks.push(
      check(
        "ecommerce-checkout",
        checkoutOk,
        checkoutOk ? "checkout handlers are present" : "task requires checkout behavior, but checkout handlers are missing"
      )
    );
  }

  if (mentionsFilterOrSearch(brief)) {
    const filterOk = hasFilterHandlers(combinedJs);
    checks.push(
      check(
        "filter-or-search",
        filterOk,
        filterOk ? "search/filter handlers are present" : "task requires search or filters, but those handlers are missing"
      )
    );
  }

  if (mentionsForm(brief)) {
    const formOk = hasFormHandlers(combinedJs);
    checks.push(
      check(
        "form-handlers",
        formOk,
        formOk ? "form submit/confirmation handlers are present" : "task requires a form, but submit/confirmation handlers are missing"
      )
    );
  }

  const corpus = `${html || ""}\n${appJs || ""}\n${storeJs || ""}\n${dataJson || ""}\n${css || ""}\n${tokens || ""}`.toLowerCase();
  const structuralPassed = checks.every((item) => item.ok);
  const criteria = splitAcceptanceCriteria(task.acceptanceCriteria).map((criterion) => {
    const lower = criterion.toLowerCase();
    const reasons: string[] = [];
    let ok = structuralPassed;
    if (!structuralPassed) reasons.push("one or more file or syntax checks failed");

    if (/\bcart\b/.test(lower) && !hasCartHandlers(combinedJs)) {
      ok = false;
      reasons.push("cart handlers were not found");
    }
    if (/\b(checkout|order confirmation)\b/.test(lower) && !hasCheckoutHandlers(combinedJs)) {
      ok = false;
      reasons.push("checkout or order confirmation handlers were not found");
    }
    if (/\b(filter|search)\b/.test(lower) && !hasFilterHandlers(combinedJs)) {
      ok = false;
      reasons.push("search or filter handlers were not found");
    }
    if (/\b(form|contact|submit|confirmation)\b/.test(lower) && !hasFormHandlers(combinedJs)) {
      ok = false;
      reasons.push("form submit or confirmation handlers were not found");
    }

    const terms = distinctiveTerms(criterion);
    const missing = terms.filter((term) => !corpus.includes(term));
    if (terms.length > 0 && missing.length === terms.length) {
      ok = false;
      reasons.push(`none of the criterion terms appear in the generated site: ${terms.join(", ")}`);
    }

    return {
      criterion,
      ok,
      detail: ok
        ? `Verified against generated files for: ${criterion}`
        : reasons.join("; ") || `Could not verify: ${criterion}`,
    };
  });

  const report: VerificationReport = {
    taskId,
    passed: structuralPassed && criteria.every((item) => item.ok),
    checks,
    criteria,
    verifiedAt: new Date().toISOString(),
  };
  writeTaskFile(taskId, "test-report.json", JSON.stringify(report, null, 2));
  return report;
}

export function verificationFailureSummary(report: VerificationReport, websiteTask: boolean): string {
  const failed = [
    ...report.checks.filter((item) => !item.ok).map((item) => `${item.name}: ${item.detail}`),
    ...report.criteria.filter((item) => !item.ok).map((item) => `${item.criterion}: ${item.detail}`),
  ];
  const headline = websiteTask
    ? "Testing Agent found missing files, syntax errors, or acceptance-criteria failures."
    : "Testing Agent found missing deliverable files, syntax errors, or acceptance-criteria failures.";
  return failed.length > 0 ? `${headline} ${failed.join("; ")}` : headline;
}

export async function runTestingAgent(taskId: string): Promise<{
  deliverable: Deliverable;
  report: VerificationReport;
}> {
  const task = requireTask(taskId);
  const websiteTask = taskIncludesWebsiteAgents(task.selectedAgents);

  recordMessage({
    taskId,
    fromAgent: "orchestrator",
    toAgent: "testing_agent",
    action: "execute_task",
    requirements: {
      description: websiteTask
        ? "Verify generated website files, syntax, and acceptance criteria"
        : "Verify developer-agent deliverable files, syntax, and acceptance criteria",
      acceptanceCriteria: task.acceptanceCriteria,
    },
    status: "running",
  });

  const report = websiteTask
    ? verifyGeneratedSiteOnDisk(taskId)
    : await verifyDeveloperDeliverablesOnDisk(taskId);
  const deliverable: Deliverable = {
    type: "test-report",
    location: `generated/${taskId}/test-report.json`,
    previewUrl: `${getPublicBaseUrl()}/preview/${taskId}/`,
    summary: labelTestAi(
      report.passed
        ? websiteTask
          ? "Testing Agent verified that the generated website files exist, parse cleanly, and match the acceptance criteria."
          : "Testing Agent verified that the delivered files exist, parse cleanly, and match the acceptance criteria."
        : verificationFailureSummary(report, websiteTask)
    ),
    verified: report.passed,
  };

  recordMessage({
    taskId,
    fromAgent: "testing_agent",
    toAgent: "orchestrator",
    action: "verification_complete",
    status: report.passed ? "completed" : "failed",
    deliverable,
    summary: deliverable.summary,
    evidence: [
      ...report.checks.map((item) => `${item.name}:${item.ok ? "pass" : "fail"}`),
      ...report.criteria.map((item) => `criterion:${item.ok ? "pass" : "fail"}:${item.criterion}`),
    ],
  });

  return { deliverable, report };
}
