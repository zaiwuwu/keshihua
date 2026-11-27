import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCityList,
  getDistrictList,
  resolveFreightRate,
  calcFreight,
  PROVINCES,
} from '../src/utils/logistics.js';

test('省份 / 城市 / 区县数据可查询', () => {
  assert.ok(PROVINCES.includes('河北'));
  assert.ok(PROVINCES.includes('天津'));
  const cities = getCityList('河北');
  assert.ok(cities.some((c) => c.name === '石家庄市'));
  const districts = getDistrictList('河北', '石家庄市');
  assert.ok(districts.includes('长安区'));
  assert.ok(districts.includes('桥西区'));
});

test('区县有单独报价时直接使用', () => {
  const r = resolveFreightRate({ province: '北京', city: '北京', district: '丰台区（新发地）' });
  assert.equal(r.available, true);
  assert.equal(r.rate, 40);
  assert.match(r.source, /丰台区/);
});

test('区县未单独报价时按本市首个报价区县参考', () => {
  const r = resolveFreightRate({ province: '北京', city: '北京', district: '朝阳区' });
  assert.equal(r.available, true);
  assert.equal(r.rate, 80);
  assert.match(r.source, /东城区/);
  assert.match(r.note, /参考价/);
});

test('石家庄区县参考价 = 70 元/方', () => {
  const r = resolveFreightRate({ province: '河北', city: '石家庄市', district: '桥西区' });
  assert.equal(r.available, true);
  assert.equal(r.rate, 70);
});

test('标注建议同城的区县不自动计算', () => {
  const r = resolveFreightRate({ province: '天津', city: '天津', district: '和平区' });
  assert.equal(r.available, false);
  assert.equal(r.rate, null);
  assert.match(r.note, /同城/);
});

test('标注暂无的区县不自动计算', () => {
  const r = resolveFreightRate({ province: '山东', city: '烟台市', district: '芝罘区' });
  assert.equal(r.available, false);
  assert.match(r.note, /暂无/);
  const muping = resolveFreightRate({ province: '山东', city: '烟台市', district: '牟平区' });
  assert.equal(muping.available, true);
  assert.equal(muping.rate, 70);
});

test('物流园自提使用城市级运价', () => {
  const sjz = resolveFreightRate({ province: '河北', city: '石家庄市', district: '长安区', mode: 'pickup' });
  assert.equal(sjz.available, true);
  assert.equal(sjz.rate, 40);

  const bj = resolveFreightRate({ province: '北京', city: '北京', district: '东城区', mode: 'pickup' });
  assert.equal(bj.available, false);
});

test('运费 = 运价 × 方数，按分四舍五入', () => {
  assert.equal(calcFreight(70, 3), 210);
  assert.equal(calcFreight(70, 3.333), 233.31);
  assert.equal(calcFreight(0, 10), 0);
  assert.equal(calcFreight(70, 0), 0);
  assert.equal(calcFreight('70', '2.5'), 175);
});

test('专线物流：送货上门 / 物流园自提 按方计算', async () => {
  const { calcLineFreight } = await import('../src/utils/logistics.js');
  const d = calcLineFreight(2, { province: '河北', city: '石家庄市', district: '长安区', mode: 'delivery' });
  assert.equal(d.available, true);
  assert.equal(d.amount, 140); // 70 × 2
  const p = calcLineFreight(2, { province: '河北', city: '石家庄市', mode: 'pickup' });
  assert.equal(p.amount, 80); // 40 × 2
  const m = calcLineFreight(2, { province: '天津', city: '天津', district: '和平区', mode: 'delivery', manualRate: 50 });
  assert.equal(m.amount, 100); // 建议同城 → 手动运价
  const none = calcLineFreight(2, { province: '天津', city: '天津', district: '和平区', mode: 'delivery' });
  assert.equal(none.available, false);
});
