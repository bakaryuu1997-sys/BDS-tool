// Shared tool registry & Supabase ai-api/REST proxy for ChatGPT Actions (/api/gpt), Remote MCP (/api/mcp) and Gemini Chat (/api/chat).
// Refactored into focused modules: _bds-http.mjs, _bds-meta.mjs, _bds-tools-search.mjs, _bds-tools-crm.mjs, _bds-tools-extras.mjs.
export {
  API_URL, BDS_INSTRUCTIONS, CORS_HEADERS, setCors, extractApiKey, readJsonBody, verifySupabaseJwt,
  apiCall, SAFE_HOME_COLS, HOME_COLS_LITE,
} from "./_bds-http.mjs";
export {
  isMoshikomiOrGone, cleanStationName, cleanTitle, extractPropMeta,
} from "./_bds-meta.mjs";
import { apiCall, sel, ins, upd, del, slim } from "./_bds-http.mjs";
import { SEARCH_TOOLS } from "./_bds-tools-search.mjs";
import { CRM_TOOLS } from "./_bds-tools-crm.mjs";
import { EXTRA_TOOLS } from "./_bds-tools-extras.mjs";
import { BRAND_TOOLS } from "./_bds-tools-brand.mjs";
import { DAILY_TOOLS } from "./_bds-tools-daily.mjs";
import { SALES_TOOLS } from "./_bds-tools-sales.mjs";
import { VIEWING_TOOLS } from "./_bds-tools-viewing.mjs";
import { PAGE_TOOLS } from "./_bds-tools-page.mjs";

const TOOL_SCOPE = {
  save_client: "crm_write",
  create_proposal: "crm_write",
  proposal_package: "crm_write",
  save_search: "crm_write",
  delete_saved_search: "crm_write",
  update_saved_search_items: "crm_write",
  save_deal: "crm_write",
  save_screening_log: "crm_write",
  update_fb_lead: "crm_write",
  queue_inbox_lead: "crm_write",
  approve_inbox_lead: "crm_write",
  save_building_intel: "crm_write",
  log_post: "crm_write",
  save_property: "property_write",
  set_property_status: "property_write",
  verify_property: "property_write",
  publish_web: "publish",
  fetch_photos: "ext_trigger",
  refresh_shortlist: "ext_trigger",
  trigger_ext_scan: "ext_trigger",
  tanuki_video_spec: "ext_trigger",
  recover_stuck_jobs: "ext_trigger",
  daily_post_plan: "ext_trigger",
  publish_page_post: "publish",
  reply_page_comment: "publish",
  rollback_audit: "property_write",
};

const REDACT_KEYS = /password|token|secret|key|authorization|cookie|email|phone|contact|audio_base64/i;
function redactInput(val, depth = 0) {
  if (depth > 4 || val == null) return val;
  if (typeof val === "string") return val.length > 180 ? `${val.slice(0, 180)}…` : val;
  if (Array.isArray(val)) return val.slice(0, 20).map((x) => redactInput(x, depth + 1));
  if (typeof val === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = REDACT_KEYS.test(k) ? "[REDACTED]" : redactInput(v, depth + 1);
    }
    return out;
  }
  return val;
}

const scopeCache = new Map();
async function checkToolScope(apiKey, toolName, readOnly) {
  if (readOnly) return { actor: "ai" };
  const needed = TOOL_SCOPE[toolName];
  if (!needed) return { actor: "ai" };
  const ck = typeof apiKey === "string" ? apiKey.slice(-16) : (apiKey?.userId || "jwt");
  const now = Date.now();
  let info = scopeCache.get(ck);
  if (!info || now - info.ts > 60000) {
    try {
      const w = await apiCall(apiKey, { op: "whoami" });
      if (w && w.ok) {
        info = {
          ts: now,
          actor: w.key_name || "ai",
          scopes: Array.isArray(w.scopes) ? w.scopes : null,
        };
        scopeCache.set(ck, info);
      }
    } catch {
      return { actor: "ai" };
    }
  }
  if (info?.scopes && !info.scopes.includes(needed) && !info.scopes.includes("*")) {
    throw Object.assign(new Error(`Khoá AI hiện tại không có quyền "${needed}" để chạy công cụ "${toolName}" (scopes: ${info.scopes.join(", ")}).`), { status: 403 });
  }
  return { actor: info?.actor || "ai" };
}

const ROLLBACK_TOOL = {
  name: "rollback_audit",
  title: "Hoàn tác (Undo) một thao tác ghi theo audit_id",
  description: "Khôi phục dữ liệu về trạng thái trước (before_state) của một thao tác ghi đã được ghi nhận trong mcp_audit_logs (hỗ trợ cả cập nhật hàng loạt set_property_status, save_property, save_client, publish_web, update_saved_search_items...).",
  readOnly: false,
  parameters: {
    type: "object",
    required: ["audit_id"],
    properties: {
      audit_id: { type: "string", description: "UUID bản ghi audit_id trả về từ lần gọi write tool trước" },
      dry_run: { type: "boolean", description: "true = chỉ xem trước các bản ghi sẽ hoàn tác, không ghi DB" },
    },
  },
  handler: async (key, { audit_id, dry_run = false } = {}) => {
    const rows = await sel(key, "mcp_audit_logs", { filters: [{ col: "id", op: "eq", value: audit_id }], limit: 1 });
    const log = rows[0];
    if (!log) throw Object.assign(new Error(`Không tìm thấy bản ghi audit ${audit_id}`), { status: 404 });
    if (log.rolled_back_at) throw Object.assign(new Error(`Bản ghi audit ${audit_id} đã được hoàn tác lúc ${log.rolled_back_at}.`), { status: 400 });
    const tbl = log.target_table;
    const before = log.before_state;
    if (!tbl || !before) throw Object.assign(new Error(`Bản ghi audit ${audit_id} (${log.tool_name}) không có dữ liệu before_state để hoàn tác tự động.`), { status: 400 });

    const beforeList = Array.isArray(before) ? before : [before];
    if (dry_run) {
      return slim({ dry_run: true, audit_id, tool_name: log.tool_name, target_table: tbl, will_restore_count: beforeList.length, before_state: beforeList });
    }
    let restored = 0;
    for (const item of beforeList) {
      if (!item || !item.id) continue;
      if (item.__created_only) {
        await del(key, tbl, item.id);
        restored++;
      } else {
        const { id, user_id, created_at, ...patch } = item;
        await upd(key, tbl, id, patch);
        restored++;
      }
    }
    await upd(key, "mcp_audit_logs", log.id, { rolled_back_at: new Date().toISOString() }).catch(() => {});
    return slim({ rolled_back: true, audit_id, tool_name: log.tool_name, target_table: tbl, restored_count: restored });
  },
};

function attachWriteMeta(tool) {
  if (tool.readOnly) return tool;
  const props = { ...(tool.parameters?.properties || {}) };
  if (!props.dry_run) {
    props.dry_run = { type: "boolean", description: "true = chạy thử, xem trước / sau, KHÔNG ghi" };
  }
  if (!props.idempotency_key) {
    props.idempotency_key = { type: "string", description: "Khoá chống trùng (gọi lại cùng idempotency_key sẽ trả kết quả cũ, không tạo bản sao)" };
  }
  return {
    ...tool,
    parameters: { ...(tool.parameters || { type: "object" }), type: "object", properties: props },
  };
}

export const TOOLS = [...BRAND_TOOLS, ...DAILY_TOOLS, ...SEARCH_TOOLS, ...CRM_TOOLS, ...SALES_TOOLS, ...VIEWING_TOOLS, ...EXTRA_TOOLS, ...PAGE_TOOLS, ROLLBACK_TOOL].map(attachWriteMeta);
export const TOOL_MAP = Object.fromEntries(TOOLS.map((t) => [t.name, t]));

export async function runTool(apiKey, name, args = {}) {
  const tool = TOOL_MAP[name];
  if (!tool) throw Object.assign(new Error(`Không có công cụ "${name}".`), { status: 404 });
  const safeArgs = args && typeof args === "object" ? args : {};
  const { actor } = await checkToolScope(apiKey, name, tool.readOnly);

  if (!tool.readOnly && name !== "rollback_audit") {
    const idempKey = typeof safeArgs.idempotency_key === "string" && safeArgs.idempotency_key.trim() ? safeArgs.idempotency_key.trim().slice(0, 120) : "";
    if (idempKey && !safeArgs.dry_run) {
      const prev = await sel(apiKey, "mcp_audit_logs", {
        select: "id,result_snapshot,created_at",
        filters: [
          { col: "tool_name", op: "eq", value: name },
          { col: "idempotency_key", op: "eq", value: idempKey },
        ],
        limit: 1,
      }).catch(() => []);
      if (prev[0]?.result_snapshot) {
        return { ...prev[0].result_snapshot, idempotent_replay: true, audit_id: prev[0].id };
      }
    }

    const { idempotency_key: _dropIdemp, ...handlerArgs } = safeArgs;
    const res = await tool.handler(apiKey, handlerArgs);
    if (safeArgs.dry_run || res?.dry_run) return res;

    // Ghi audit log (lọc bỏ nội bộ _audit meta trước khi trả cho AI)
    const auditMeta = res && typeof res === "object" ? res._audit : null;
    const cleanRes = res && typeof res === "object" && "_audit" in res ? (({ _audit, ...rest }) => rest)(res) : res;
    try {
      const [logged] = await ins(apiKey, "mcp_audit_logs", {
        actor,
        tool_name: name,
        idempotency_key: idempKey || null,
        target_table: auditMeta?.table || null,
        target_id: auditMeta?.id ? String(auditMeta.id) : null,
        input_redacted: redactInput(safeArgs),
        before_state: auditMeta?.before ?? null,
        after_state: auditMeta?.after ?? null,
        result_snapshot: cleanRes,
      });
      if (logged?.id && cleanRes && typeof cleanRes === "object") {
        return { ...cleanRes, audit_id: logged.id };
      }
    } catch { /* không để lỗi ghi log phụ làm hỏng thao tác chính */ }
    return cleanRes;
  }

  return tool.handler(apiKey, safeArgs);
}
