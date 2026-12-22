// Shared tool registry & Supabase ai-api/REST proxy for ChatGPT Actions (/api/gpt), Remote MCP (/api/mcp) and Gemini Chat (/api/chat).
// Refactored into focused modules: _bds-http.mjs, _bds-meta.mjs, _bds-tools-search.mjs, _bds-tools-crm.mjs, _bds-tools-extras.mjs.
export {
  API_URL, BDS_INSTRUCTIONS, CORS_HEADERS, setCors, extractApiKey, readJsonBody, verifySupabaseJwt,
  apiCall, SAFE_HOME_COLS, HOME_COLS_LITE,
} from "./_bds-http.mjs";
export {
  isMoshikomiOrGone, cleanStationName, cleanTitle, extractPropMeta,
} from "./_bds-meta.mjs";
import { SEARCH_TOOLS } from "./_bds-tools-search.mjs";
import { CRM_TOOLS } from "./_bds-tools-crm.mjs";
import { EXTRA_TOOLS } from "./_bds-tools-extras.mjs";

export const TOOLS = [...SEARCH_TOOLS, ...CRM_TOOLS, ...EXTRA_TOOLS];
export const TOOL_MAP = Object.fromEntries(TOOLS.map((t) => [t.name, t]));

export async function runTool(apiKey, name, args = {}) {
  const tool = TOOL_MAP[name];
  if (!tool) throw Object.assign(new Error(`Không có công cụ "${name}".`), { status: 404 });
  return tool.handler(apiKey, args || {});
}
