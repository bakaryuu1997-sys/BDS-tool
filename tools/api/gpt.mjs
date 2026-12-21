// ChatGPT Custom GPT Actions endpoint:
//   GET  /gpt/openapi.json  -> OpenAPI 3.1.0 schema (import URL trực tiếp vào ChatGPT)
//   POST /gpt/<tool_name>   -> thực thi tool với Authorization: Bearer bds_...
import { APP_URL } from "../content.js";
import { BDS_INSTRUCTIONS, TOOLS, setCors, extractApiKey, readJsonBody, runTool } from "./_bds.mjs";

export function buildOpenApiSpec(baseUrl = APP_URL) {
  const paths = {};
  for (const t of TOOLS) {
    const hasProps = Object.keys(t.parameters?.properties || {}).length > 0;
    const opObj = {
      operationId: t.name,
      summary: t.title,
      description: t.description,
      "x-openai-isConsequential": !t.readOnly,
      responses: {
        "200": {
          description: "Kết quả JSON từ BDS Tools",
        },
        "401": {
          description: "Thiếu hoặc sai khoá AI (Bearer bds_...)",
        },
      },
    };
    if (hasProps) {
      opObj.requestBody = {
        required: Boolean(t.parameters?.required?.length),
        content: {
          "application/json": {
            schema: t.parameters,
          },
        },
      };
    }
    paths[`/gpt/${t.name}`] = { post: opObj };
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "BDS Tools API — Japan Home Support",
      version: "1.0.0",
      // ChatGPT giới hạn mô tả ~300 ký tự → quy tắc đầy đủ dán vào Instructions của GPT
      description: "Kho nhà + khách của Long (Japan Home Support / STハウジング). Tìm nhà: find_homes. AD chỉ nội bộ, không gửi khách. need_check=true → gọi 管理会社 xác nhận trước.",
    },
    servers: [{ url: baseUrl }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "Dán khoá bds_... tạo từ app.baryuu.com → Kết nối AI",
        },
      },
    },
    security: [{ bearerAuth: [] }],
    paths,
  };
}

export default async function handler(req, res) {
  setCors(res);
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  const rawUrl = String(req.url || "");
  const isSpec = req.query?.spec === "1" || /\/openapi\.json(?:\?|$)/.test(rawUrl) || (req.method === "GET" && !req.query?.op);
  if (req.method === "GET" && isSpec) {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.status(200).send(JSON.stringify(buildOpenApiSpec(APP_URL), null, 2));
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Chỉ hỗ trợ GET /gpt/openapi.json và POST /gpt/<tool>" });
    return;
  }

  const op = String(req.query?.op || rawUrl.split("?")[0].split("/").filter(Boolean).pop() || "").trim();
  const apiKey = extractApiKey(req);
  if (!apiKey) {
    res.status(401).json({ ok: false, error: "Thiếu hoặc sai khoá AI (Authorization: Bearer bds_...)." });
    return;
  }

  try {
    const args = await readJsonBody(req);
    const result = await runTool(apiKey, op, args);
    res.status(200).json({ ok: true, result });
  } catch (e) {
    const status = Number(e?.status) >= 400 ? Number(e.status) : 400;
    res.status(status).json({ ok: false, error: e?.message || String(e) });
  }
}
