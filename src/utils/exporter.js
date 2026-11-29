import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * 报价单导出 / 分享。
 *
 * 统一用 html2canvas 渲染指定 DOM（固定宽度的报价单模板），保证导出的是整张报价单，
 * 而不是手机当前屏幕。
 *   - APK：图片写入应用缓存目录 → 直接拉起微信「发送给朋友」/ 系统分享面板
 *   - 浏览器：Web Share API（安卓 Chrome 等）→ 不支持时返回图片，由页面展示「长按发送」
 */

const isNative = () => Capacitor.isNativePlatform();
const ExportNative = registerPlugin('ExportNative');

// ===== 渲染 =====

/** 带超时的 html2canvas；scale 2 保证高清 */
async function renderCanvas(el, timeoutMs = 20000) {
  return await Promise.race([
    html2canvas(el, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      // 离屏模板可能在视口外，按元素自身尺寸渲染
      windowWidth: Math.max(el.scrollWidth, document.documentElement.clientWidth),
      scrollX: 0,
      scrollY: 0,
      // 模板平时放在屏幕外（data-export-host），克隆后移回原点再渲染
      onclone: (doc) => {
        const host = doc.getElementById(el.id)?.closest('[data-export-host]');
        if (host) Object.assign(host.style, { left: '0px', top: '0px' });
      },
    }),
    new Promise((_, reject) => setTimeout(() => reject(new Error('渲染超时')), timeoutMs)),
  ]);
}

function getElement(elementId) {
  const el = document.getElementById(elementId);
  if (!el) throw new Error('未找到报价单内容');
  return el;
}

/** 渲染报价单为 PNG，返回 { dataUrl, base64 } */
export async function renderImage(elementId) {
  const canvas = await renderCanvas(getElement(elementId));
  const dataUrl = canvas.toDataURL('image/png');
  return { dataUrl, base64: dataUrl.split(',')[1] };
}

function buildPdf(canvas) {
  const data = canvas.toDataURL('image/png');
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pw = 210, ph = 297, mg = 6, iw = pw - mg * 2;
  const ih = (canvas.height * iw) / canvas.width, mh = ph - mg * 2;

  if (ih <= mh) {
    pdf.addImage(data, 'PNG', mg, mg, iw, ih);
    return pdf;
  }
  // 超过一页按 A4 高度切片
  const ppm = canvas.width / iw, sp = mh * ppm;
  let y = 0;
  while (y < canvas.height) {
    const hh = Math.min(sp, canvas.height - y);
    const sc = document.createElement('canvas');
    sc.width = canvas.width; sc.height = hh;
    const dc = sc.getContext('2d');
    dc.fillStyle = '#ffffff'; dc.fillRect(0, 0, sc.width, sc.height);
    dc.drawImage(canvas, 0, y, canvas.width, hh, 0, 0, canvas.width, hh);
    if (y > 0) pdf.addPage();
    pdf.addImage(sc.toDataURL('image/png'), 'PNG', mg, mg, iw, hh / ppm);
    y += sp;
  }
  return pdf;
}

// ===== 文件 =====

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.download = filename; a.href = url;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function dataUrlToBlob(dataUrl) {
  const [head, b64] = dataUrl.split(',');
  const mime = head.match(/data:(.*?);/)?.[1] || 'application/octet-stream';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

/** APK：写入缓存目录，返回 file:// uri */
async function writeCacheFile(filename, base64) {
  const { uri } = await Filesystem.writeFile({
    path: `share/${filename}`,
    data: base64,
    directory: Directory.Cache,
    recursive: true,
  });
  return uri;
}

/** Web Share API 分享文件；不支持返回 false，用户取消返回 'cancel' */
async function webShareFile(blob, filename, title) {
  const file = new File([blob], filename, { type: blob.type });
  if (!navigator.share || !navigator.canShare?.({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file], title });
    return true;
  } catch (e) {
    if (e?.name === 'AbortError') return 'cancel';
    return false;
  }
}

// ===== 对外接口 =====

/**
 * 一键分享报价单图片到微信。
 * @returns {Promise<{ method: 'wechat'|'system'|'webshare'|'preview'|'cancel', dataUrl: string }>}
 *   method = 'preview' 表示当前环境无法直接分享，调用方应展示图片让用户长按发送 / 保存
 */
export async function shareImageToWeChat(elementId, { filename = '报价单' } = {}) {
  const name = `${filename}.png`;
  const { dataUrl, base64 } = await renderImage(elementId);

  if (isNative()) {
    const uri = await writeCacheFile(name, base64);
    try {
      await ExportNative.shareToWeChat({ uri });
      return { method: 'wechat', dataUrl };
    } catch {
      // 未安装微信 / 旧版 APK 无此方法 → 系统分享面板
      await Share.share({ title: '分享报价单', files: [uri], dialogTitle: '发送报价单' });
      return { method: 'system', dataUrl };
    }
  }

  const r = await webShareFile(dataUrlToBlob(dataUrl), name, '报价单');
  if (r === true) return { method: 'webshare', dataUrl };
  if (r === 'cancel') return { method: 'cancel', dataUrl };
  return { method: 'preview', dataUrl };
}

/** 导出长图：APK 弹系统分享（可存相册 / 发 QQ 等），浏览器直接下载 */
export async function exportToImage(elementId, { filename = '报价单' } = {}) {
  const name = `${filename}.png`;
  try {
    const { dataUrl, base64 } = await renderImage(elementId);
    if (isNative()) {
      const uri = await writeCacheFile(name, base64);
      await Share.share({ title: '报价单长图', files: [uri], dialogTitle: '保存 / 发送长图' });
    } else {
      downloadBlob(dataUrlToBlob(dataUrl), name);
    }
    return true;
  } catch (e) {
    if (!/cancel/i.test(e?.message || '')) alert('长图导出失败: ' + e.message);
    return false;
  }
}

/** 导出 PDF：APK 弹系统分享，浏览器直接下载 */
export async function exportToPDF(elementId, { filename = '报价单' } = {}) {
  const name = `${filename}.pdf`;
  try {
    const canvas = await renderCanvas(getElement(elementId));
    const pdf = buildPdf(canvas);
    if (isNative()) {
      const base64 = pdf.output('datauristring').split(',')[1];
      const uri = await writeCacheFile(name, base64);
      await Share.share({ title: '报价单 PDF', files: [uri], dialogTitle: '保存 / 发送 PDF' });
    } else {
      downloadBlob(pdf.output('blob'), name);
    }
    return true;
  } catch (e) {
    if (!/cancel/i.test(e?.message || '')) alert('PDF 导出失败: ' + e.message);
    return false;
  }
}

// ===== 网页版：保存图片并打开微信 =====

/**
 * 当前浏览器环境：
 *   'wechat'  微信内置浏览器（只能长按图片发送）
 *   'ios'     iPhone / iPad
 *   'android' 安卓浏览器
 *   'desktop' 电脑
 */
export function getShareEnv() {
  const ua = navigator.userAgent || '';
  if (/MicroMessenger/i.test(ua)) return 'wechat';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

/** 能否用系统分享面板直接分享图片（需 https，局域网 http 地址不可用） */
export function canWebShareImage() {
  try {
    const f = new File([new Blob([''], { type: 'image/png' })], 'a.png', { type: 'image/png' });
    return !!(navigator.share && navigator.canShare?.({ files: [f] }));
  } catch {
    return false;
  }
}

/**
 * 打开微信 App。必须在用户点击的同一次操作中调用（浏览器要求用户手势）。
 * @returns {Promise<boolean>} 1.5 秒内页面切到后台 = 已打开；否则 false（未安装 / 被浏览器拦截）
 */
export function openWeChatApp() {
  return new Promise((resolve) => {
    let left = false;
    const onHide = () => { if (document.hidden) left = true; };
    document.addEventListener('visibilitychange', onHide);
    window.location.href = 'weixin://';
    setTimeout(() => {
      document.removeEventListener('visibilitychange', onHide);
      resolve(left || document.hidden);
    }, 1500);
  });
}

/**
 * 把报价单图片发到微信（网页版）。必须由按钮点击直接触发。
 *   - 支持系统分享（https）→ 弹系统分享面板，选「微信」
 *   - 手机（安卓 / iPhone）→ 用户已长按图片「保存图片」存进相册，这里只负责打开微信
 *     （浏览器「下载」的文件常进 Download 文件夹，图库 / 微信相册里不一定看得到）
 *   - 电脑 → 下载图片后尝试打开电脑版微信
 * @returns {Promise<'shared'|'opened'|'saved'|'cancel'>}
 *   saved = 图片已保存但微信没打开（需手动打开微信）
 */
export async function sendImageToWeChat(dataUrl, filename = '报价单') {
  const name = `${filename}.png`;
  const env = getShareEnv();

  if (canWebShareImage()) {
    const r = await webShareFile(dataUrlToBlob(dataUrl), name, '报价单');
    if (r === true) return 'shared';
    if (r === 'cancel') return 'cancel';
  }

  if (env === 'desktop') {
    downloadBlob(dataUrlToBlob(dataUrl), name);
    // 稍等下载开始再跳转，避免跳转打断下载
    await new Promise((r) => setTimeout(r, 600));
  }
  return (await openWeChatApp()) ? 'opened' : 'saved';
}

/** 保存已渲染的图片（预览弹窗里用）：APK 走系统分享，浏览器下载 */
export async function saveDataUrlImage(dataUrl, filename = '报价单') {
  const name = `${filename}.png`;
  if (isNative()) {
    const uri = await writeCacheFile(name, dataUrl.split(',')[1]);
    await Share.share({ title: '报价单长图', files: [uri], dialogTitle: '保存 / 发送长图' });
  } else {
    downloadBlob(dataUrlToBlob(dataUrl), name);
  }
}
