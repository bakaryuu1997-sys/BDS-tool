// 31/12 (đánh giá DATA-01): khi Supabase bị khoá, dữ liệu mới CHỈ nằm trong bds.sqlite trên máy này → mỗi ngày chép 1 bản, giữ 3 bản gần nhất.
// Phục hồi: tắt máy chủ, chép ~/.bds-tools/local/backup/bds-YYYY-MM-DD.sqlite đè lên ~/.bds-tools/local/bds.sqlite (xoá file -wal, -shm cạnh nó).
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";

const NAME = /^bds-\d{4}-\d{2}-\d{2}\.sqlite$/;
const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const listBackups = (dir) => (existsSync(dir) ? readdirSync(dir).filter((n) => NAME.test(n)).sort() : []);

/** Chép kho ra dir (1 bản / ngày). Trả { made, file, kept } — hôm nay có rồi thì made = false. */
export function backupDaily(store, dir, { now = new Date(), keep = 3 } = {}) {
  mkdirSync(dir, { recursive: true });
  const name = `bds-${dayOf(now)}.sqlite`, file = join(dir, name);
  const made = !existsSync(file);
  if (made) {
    const tmp = `${file}.tmp`;
    rmSync(tmp, { force: true });
    store.copyTo(tmp); // xong hẳn mới đổi tên: tắt máy giữa chừng không để lại bản hỏng mang tên thật
    renameSync(tmp, file);
  }
  for (const old of listBackups(dir).slice(0, -keep)) rmSync(join(dir, old), { force: true });
  return { made, file, kept: listBackups(dir) };
}
