/**
 * 导出 / 分享用的商务报价单模板（固定 720px 宽，html2canvas 以 2 倍渲染 = 1440px 高清图）。
 * 全部使用内联 hex 颜色，避免 html2canvas 不支持 oklch / color-mix 导致渲染失败。
 */
const C = {
  text: '#1e293b',
  sub: '#64748b',
  light: '#94a3b8',
  line: '#e2e8f0',
  head: '#f1f5f9',
  brand: '#1e3a8a',
  accent: '#2563eb',
};

const cell = { padding: '9px 8px', borderBottom: `1px solid ${C.line}`, verticalAlign: 'top' };
const num = { ...cell, textAlign: 'right', whiteSpace: 'nowrap' };
const money = (n) => `¥${(Number(n) || 0).toFixed(2)}`;

export default function QuotationSheet({
  id, supplier, businessInfo = {}, quoteNo, quoteDate, validity = '3天', preparer,
  items, freight, freightLabel, subtotal, taxRate, taxAmount, total, chineseTotal,
}) {
  const hasCustomer = businessInfo.customerName || businessInfo.contactPerson
    || businessInfo.customerPhone || businessInfo.address;

  return (
    <div
      id={id}
      style={{
        width: 720, boxSizing: 'border-box', padding: '36px 36px 28px',
        background: '#ffffff', color: C.text, fontSize: 13, lineHeight: 1.5,
        fontFamily: "-apple-system, 'PingFang SC', 'HarmonyOS Sans', 'Microsoft YaHei', sans-serif",
      }}
    >
      {/* 抬头 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: 14, borderBottom: `3px solid ${C.brand}` }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700, color: C.brand }}>{supplier.companyName}</div>
          <div style={{ fontSize: 12, color: C.sub, marginTop: 4 }}>
            电话：{supplier.contactPhone}　地址：{supplier.address}
          </div>
        </div>
        <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: 8, color: C.text, whiteSpace: 'nowrap' }}>报价单</div>
      </div>

      {/* 单据信息 + 客户 */}
      <div style={{ display: 'flex', gap: 24, marginTop: 16, marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, color: C.sub }}>致客户</div>
          {hasCustomer ? (
            <>
              <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>{businessInfo.customerName || '-'}</div>
              {(businessInfo.contactPerson || businessInfo.customerPhone) && (
                <div style={{ fontSize: 12, color: C.sub, marginTop: 2 }}>
                  {businessInfo.contactPerson && <span>联系人：{businessInfo.contactPerson}　</span>}
                  {businessInfo.customerPhone && <span>电话：{businessInfo.customerPhone}</span>}
                </div>
              )}
              {businessInfo.address && (
                <div style={{ fontSize: 12, color: C.sub, marginTop: 2 }}>地址：{businessInfo.address}</div>
              )}
            </>
          ) : (
            <div style={{ fontSize: 14, color: C.light, marginTop: 2 }}>-</div>
          )}
        </div>
        <div style={{ fontSize: 12, color: C.sub, textAlign: 'right', whiteSpace: 'nowrap' }}>
          <div>报价编号：<span style={{ color: C.text, fontWeight: 600 }}>{quoteNo || '-'}</span></div>
          <div>报价日期：<span style={{ color: C.text }}>{quoteDate}</span></div>
          <div>报价有效期：<span style={{ color: C.text }}>{validity}</span></div>
          {preparer && <div>制表人：<span style={{ color: C.text }}>{preparer}</span></div>}
        </div>
      </div>

      {/* 明细 */}
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
        <thead>
          <tr style={{ background: C.head, color: C.sub }}>
            <th style={{ ...cell, textAlign: 'center', width: 44, whiteSpace: 'nowrap', fontWeight: 600 }}>序号</th>
            <th style={{ ...cell, textAlign: 'left', fontWeight: 600 }}>产品名称</th>
            <th style={{ ...num, fontWeight: 600 }}>规格/套</th>
            <th style={{ ...num, fontWeight: 600 }}>箱规</th>
            <th style={{ ...num, fontWeight: 600 }}>数量(箱)</th>
            <th style={{ ...num, fontWeight: 600 }}>单价(元)</th>
            <th style={{ ...num, fontWeight: 600 }}>金额(元)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={it.id}>
              <td style={{ ...cell, textAlign: 'center', color: C.sub }}>{i + 1}</td>
              <td style={cell}>
                {it.category && !it.name.startsWith(it.category) && (
                  <span style={{ color: C.sub }}>{it.category} · </span>
                )}
                {it.name}
              </td>
              <td style={num}>{it.spec || '-'}</td>
              <td style={num}>{it.boxSize || '-'}</td>
              <td style={num}>{it.quantity}</td>
              <td style={num}>{it.sellPrice}</td>
              <td style={{ ...num, fontWeight: 600 }}>{(Number(it.total) || 0).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* 合计 */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
        <div style={{ width: 340, fontSize: 12.5 }}>
          {freight > 0 && (
            <Row label={`运费${freightLabel ? `（${freightLabel}）` : ''}`} value={money(freight)} />
          )}
          <Row label={`小计${freight > 0 ? '（含运费）' : ''}`} value={money(subtotal)} />
          {taxRate > 0 && <Row label={`税额（${taxRate}%）`} value={money(taxAmount)} />}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 6, paddingTop: 8, borderTop: `2px solid ${C.text}` }}>
            <span style={{ fontWeight: 600 }}>合计金额</span>
            <span style={{ fontSize: 22, fontWeight: 700, color: C.accent }}>{money(total)}</span>
          </div>
          <div style={{ textAlign: 'right', fontSize: 12, color: C.sub, marginTop: 2 }}>大写：{chineseTotal}</div>
        </div>
      </div>

      {/* 条款 */}
      {(businessInfo.paymentTerms || businessInfo.remarks) && (
        <div style={{ marginTop: 18, padding: '10px 12px', background: '#f8fafc', borderRadius: 6, fontSize: 12, color: C.sub }}>
          {businessInfo.paymentTerms && <div>付款方式：<span style={{ color: C.text }}>{businessInfo.paymentTerms}</span></div>}
          {businessInfo.remarks && <div>备注：<span style={{ color: C.text }}>{businessInfo.remarks}</span></div>}
        </div>
      )}

      <div style={{ marginTop: 22, paddingTop: 10, borderTop: `1px solid ${C.line}`, display: 'flex', justifyContent: 'space-between', fontSize: 11, color: C.light }}>
        <span>如有疑问请致电 {supplier.contactPhone}</span>
        <span>本系统由天津市九顺科技有限公司提供技术支持</span>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', color: C.sub }}>
      <span>{label}</span>
      <span style={{ color: C.text }}>{value}</span>
    </div>
  );
}
