// Phải là import ĐẦU TIÊN của server.mjs: công cụ (tools/api/_bds-http.mjs) đọc BDS_API_URL đúng 1 lần lúc được nạp,
// mà import tĩnh chạy trước mọi dòng lệnh trong server.mjs → đặt ở đây để công cụ luôn đọc kho trên máy, không gọi Supabase.
export const PORT = +(process.env.BDS_LOCAL_PORT || 8787);
process.env.BDS_API_URL = `http://127.0.0.1:${PORT}/functions/v1/ai-api`;
process.env.BDS_LOCAL_SERVER = "1"; // không tự chuyển vòng lại localhost
