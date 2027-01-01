// 28/12 — Kho dữ liệu trên máy Long (chế độ dự phòng khi Supabase bị giới hạn / quá tải).
// SQLite có sẵn trong Node 22+ (node:sqlite), không cần cài gì. Mọi dòng nằm trong bộ nhớ để lọc nhanh, ghi xuống file khi đổi.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

// Bảng không dùng cột id làm khoá
export const PK = { web_rules: "user_id", lead_rules: "user_id" };
export const pkOf = (tbl) => PK[tbl] || "id";

export class Store {
  constructor(file) {
    mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(`
      pragma journal_mode = wal;
      create table if not exists rows (tbl text not null, id text not null, data text not null, primary key (tbl, id));
      create table if not exists meta (k text primary key, v text);
      create table if not exists outbox (seq integer primary key autoincrement, at text not null, body text not null);
    `);
    this.tables = new Map();
    for (const r of this.db.prepare("select tbl, id, data from rows").iterate()) {
      if (!this.tables.has(r.tbl)) this.tables.set(r.tbl, new Map());
      try { this.tables.get(r.tbl).set(r.id, JSON.parse(r.data)); } catch { /* dòng hỏng: bỏ qua */ }
    }
    this._put = this.db.prepare("insert into rows (tbl, id, data) values (?, ?, ?) on conflict (tbl, id) do update set data = excluded.data");
    this._del = this.db.prepare("delete from rows where tbl = ? and id = ?");
  }
  table(tbl) { if (!this.tables.has(tbl)) this.tables.set(tbl, new Map()); return this.tables.get(tbl); }
  all(tbl) { return [...this.table(tbl).values()]; }
  // 31/12: có điều kiện theo khoá (id = … / id in …) → tra thẳng, khỏi so 200 mã × 68.000 căn (3 giây / lượt, chặn cả máy chủ)
  among(tbl, filters = []) {
    const k = pkOf(tbl), f = filters.find((x) => x?.col === k && !x.not && (x.op === "eq" || (x.op === "in" && Array.isArray(x.value))));
    if (!f) return this.all(tbl);
    const t = this.table(tbl);
    return [...new Set((f.op === "eq" ? [f.value] : f.value).map(String))].map((id) => t.get(id)).filter(Boolean);
  }
  count(tbl) { return this.table(tbl).size; }
  get(tbl, id) { return this.table(tbl).get(String(id)) || null; }
  put(tbl, row) {
    const k = pkOf(tbl);
    if (row[k] == null) row[k] = randomUUID();
    this.table(tbl).set(String(row[k]), row);
    this._put.run(tbl, String(row[k]), JSON.stringify(row));
    return row;
  }
  putMany(tbl, rows) {
    this.db.exec("begin");
    try { for (const r of rows) this.put(tbl, r); this.db.exec("commit"); } catch (e) { this.db.exec("rollback"); throw e; }
    if (rows.length > 500) this.checkpoint();
  }
  // 28/12: gom file -wal vào file chính (sau lần chép cả kho file -wal tới 131 MB, chiếm gấp đôi ổ đĩa)
  checkpoint() { try { this.db.exec("pragma wal_checkpoint(TRUNCATE)"); } catch { /* đang bận: lần sau */ } }
  // 31/12: bản chép nguyên vẹn (gồm cả phần còn trong -wal) — dùng cho sao lưu hằng ngày
  copyTo(file) { this.db.prepare("vacuum into ?").run(file); }
  del(tbl, id) { this.table(tbl).delete(String(id)); this._del.run(tbl, String(id)); }
  meta(k, v) {
    if (v === undefined) return this.db.prepare("select v from meta where k = ?").get(k)?.v ?? null;
    this.db.prepare("insert into meta (k, v) values (?, ?) on conflict (k) do update set v = excluded.v").run(k, v == null ? null : String(v));
    return v;
  }
  // Việc ghi khi Supabase không dùng được → đẩy lên lại sau
  queue(body) { this.db.prepare("insert into outbox (at, body) values (?, ?)").run(new Date().toISOString(), JSON.stringify(body)); }
  outbox() { return this.db.prepare("select seq, at, body from outbox order by seq").all().map((r) => ({ seq: r.seq, at: r.at, body: JSON.parse(r.body) })); }
  outboxCount() { return this.db.prepare("select count(*) n from outbox").get().n; }
  unqueue(seq) { this.db.prepare("delete from outbox where seq = ?").run(seq); }
}
