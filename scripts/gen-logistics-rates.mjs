/**
 * 由《鑫淼家联鸡蛋盒物流报价.xlsx》生成 src/data/logisticsRates.js（专线物流运价）。
 * 用法：node scripts/gen-logistics-rates.mjs <xlsx 路径>
 *
 * 表格列：始发地 | 省级行政区 | 地级行政区 | 物流园自提 | 县级行政区 | 每方（送货上门） | 送货上门
 *   - 省 / 市只写在首行，向下沿用；
 *   - 物流园自提为城市级单价，可能写成「40/方」「自提50」，取其中数字；
 *   - 每方为区县送货上门单价；「暂无」「建议同城」作为备注保留，不参与计算；
 *   - 本市参考送货价 = 首个区县行的单价（未报价区县按此参考）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const XLSX = require('xlsx');

const src = process.argv[2];
if (!src) { console.error('用法: node scripts/gen-logistics-rates.mjs <xlsx>'); process.exit(1); }

const rows = XLSX.utils.sheet_to_json(XLSX.readFile(src).Sheets.Sheet1 ?? XLSX.readFile(src).Sheets[XLSX.readFile(src).SheetNames[0]], { header: 1, defval: '' });
const normProvince = (s) => String(s).trim().replace(/(壮族|回族|维吾尔)?自治区$|省$|市$/, '');
const normCity = (s) => String(s).trim().replace(/[（(].*?[）)]/g, '').trim();
const rate = (v) => {
  if (typeof v === 'number') return v > 0 ? v : null;
  const m = String(v).match(/\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
};

const provinces = [];
let prov = null;
let city = null;
for (const r of rows.slice(2)) {
  const [, p, c, pickup, district, perCube] = r;
  if (p !== '') { prov = { name: normProvince(p), cities: [] }; provinces.push(prov); }
  if (c !== '' && prov) {
    city = { name: normCity(c), pickupRate: rate(pickup), baseDeliveryRate: null, baseDistrict: '', districts: [] };
    prov.cities.push(city);
  }
  if (!city || String(district).trim() === '') continue;
  const dName = String(district).trim();
  const isNote = typeof perCube === 'string' && perCube.trim() !== '' && rate(perCube) === null;
  const entry = isNote ? [dName, null, perCube.trim()] : [dName, rate(perCube)];
  if (city.districts.length === 0 && entry[1]) {
    city.baseDeliveryRate = entry[1];
    city.baseDistrict = dName;
  }
  city.districts.push(entry);
}

const today = new Date().toISOString().slice(0, 10);
const data = {
  source: path.basename(src),
  origin: String(rows[2]?.[0] || '天津').trim(),
  generatedAt: today,
  note: '区县未单独报价时，按该市首个报价区县（baseDistrict）的单价参考；标注「暂无 / 建议同城」的区县不自动计算。',
  provinces,
};
const out = `// 由《${data.source}》生成（scripts/gen-logistics-rates.mjs），请勿手工修改。
// 区县未单独报价时按本市首个报价区县参考；标注为「暂无 / 建议同城」的区县不自动计算。
export default ${JSON.stringify(data, null, 2)};
`;
fs.writeFileSync(new URL('../src/data/logisticsRates.js', import.meta.url), out);
let cities = 0, districts = 0;
provinces.forEach((p) => p.cities.forEach((c) => { cities++; districts += c.districts.length; }));
console.log(`已生成：${provinces.length} 省 / ${cities} 市 / ${districts} 区县`);
