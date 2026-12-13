// Tạo chỉ mục HNSW cho bảng foods. Chạy lại sau mỗi lần `prisma db push` vì lệnh đó xóa chỉ mục.
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
require('dotenv').config();

const sql = fs.readFileSync(
  path.join(__dirname, '../prisma/migrations/20261213000000_add_foods_hnsw_index/migration.sql'),
  'utf8',
);

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function main() {
  try {
    await client.connect();
    console.log('Đang tạo HNSW Index cho bảng foods...');
    await client.query(sql);
    console.log('✅ Đã tạo HNSW Index thành công!');
  } catch (err) {
    console.error('Lỗi tạo Index:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main();
