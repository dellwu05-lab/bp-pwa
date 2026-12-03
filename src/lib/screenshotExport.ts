import html2canvas from 'html2canvas';

export interface CapturedImage {
  dataUrl: string;
  blob: Blob;
  filename: string;
  title: string;
}

/**
 * 使用 html2canvas 擷取指定 DOM 區域，並自動忽略底部導覽列與標記 data-html2canvas-ignore 的元件
 */
export async function captureElementAsPng(
  element: HTMLElement,
  options: { filename: string; title: string; subtitle?: string }
): Promise<CapturedImage> {
  // 暫時加上擷取模式 class，隱藏不需要入鏡的按鈕與懸浮導覽列
  document.body.classList.add('is-capturing-screenshot');

  // 插入臨時報表頁首與頁尾（僅在截圖時呈現）
  const headerEl = document.createElement('div');
  headerEl.className = 'capture-temp-banner';
  const nowStr = new Date().toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  headerEl.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 18px;margin-bottom:14px;background:#3B7A6E;color:#FFFFFF;border-radius:18px;">
      <div>
        <div style="font-size:17px;font-weight:700;letter-spacing:0.3px;">${options.title}</div>
        <div style="font-size:12px;opacity:0.88;margin-top:2px;">${options.subtitle || '血壓隨手記 · 個人健康趨勢報表'}</div>
      </div>
      <div style="text-align:right;font-size:11px;opacity:0.9;">
        <div>產出時間</div>
        <div style="font-weight:600;margin-top:2px;">${nowStr}</div>
      </div>
    </div>
  `;

  const footerEl = document.createElement('div');
  footerEl.className = 'capture-temp-banner';
  footerEl.innerHTML = `
    <div style="text-align:center;font-size:11px;color:#7B8794;padding:12px 0 4px;">
      由「血壓隨手記」PWA 生成 · 僅供日常健康追蹤與就醫參考
    </div>
  `;

  element.insertBefore(headerEl, element.firstChild);
  element.appendChild(footerEl);

  const prevPadding = element.style.padding;
  const prevBg = element.style.backgroundColor;
  element.style.padding = '12px';
  element.style.backgroundColor = '#F4F5F7';

  try {
    // 等待瀏覽器完成重排
    await new Promise((r) => setTimeout(r, 80));

    const rect = element.getBoundingClientRect();
    const canvas = await html2canvas(element, {
      scale: Math.min(window.devicePixelRatio || 2, 3),
      width: Math.ceil(rect.width),
      windowWidth: Math.max(document.documentElement.clientWidth, Math.ceil(rect.width)),
      scrollX: 0,
      scrollY: -window.scrollY,
      backgroundColor: '#F4F5F7',
      useCORS: true,
      logging: false,
      ignoreElements: (el) => el.getAttribute?.('data-html2canvas-ignore') === 'true',
    });

    const dataUrl = canvas.toDataURL('image/png', 1.0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('無法生成 PNG 圖片'));
      }, 'image/png');
    });

    return {
      dataUrl,
      blob,
      filename: options.filename,
      title: options.title,
    };
  } finally {
    headerEl.remove();
    footerEl.remove();
    element.style.padding = prevPadding;
    element.style.backgroundColor = prevBg;
    document.body.classList.remove('is-capturing-screenshot');
  }
}

export function downloadCapturedImage(captured: CapturedImage): void {
  const url = URL.createObjectURL(captured.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = captured.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function shareCapturedImage(captured: CapturedImage): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.share) return false;
  try {
    const file = new File([captured.blob], captured.filename, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: captured.title,
        text: '這是我近期的血壓健康紀錄圖表，提供您參考。',
        files: [file],
      });
      return true;
    }
    return false;
  } catch (err) {
    // 使用者取消分享不視為錯誤
    if (err instanceof DOMException && err.name === 'AbortError') return true;
    return false;
  }
}
