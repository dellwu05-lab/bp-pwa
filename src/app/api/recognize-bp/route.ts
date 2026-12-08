import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getCurrentUser } from '@/lib/server/auth';
import { getD1Database } from '@/lib/server/db';
import {
  checkRateLimit,
  checkSameOrigin,
  getClientIp,
  validateImagePayload,
} from '@/lib/server/security';

async function getGeminiApiKey(): Promise<string> {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10) {
    return process.env.GEMINI_API_KEY.trim();
  }
  try {
    const ctx = await getCloudflareContext({ async: true });
    const cfKey = (ctx?.env as Record<string, unknown> | undefined)?.GEMINI_API_KEY;
    if (typeof cfKey === 'string' && cfKey.trim().length > 10) {
      return cfKey.trim();
    }
  } catch {
    // 非 Cloudflare Workers 環境（如本機 next dev）略過
  }
  return '';
}

const PREFERRED_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
];

/**
 * GET /api/recognize-bp — 提供設置頁檢查 Gemini API Key 是否已正確設定
 */
export async function GET() {
  const apiKey = await getGeminiApiKey();
  const configured = Boolean(apiKey);
  return NextResponse.json({
    configured,
    model: PREFERRED_MODELS[0],
    message: configured
      ? `後端 Gemini AI（${PREFERRED_MODELS[0]}）血壓計辨識服務已就緒`
      : '尚未偵測到 GEMINI_API_KEY，請確認已新增於 Cloudflare Worker「Settings → Variables and Secrets（執行期變數）」',
  });
}

/**
 * POST /api/recognize-bp — 接收前端壓縮後的血壓計螢幕照片 Base64，呼叫 Gemini Vision 解析 SYS / DIA / PULSE
 */
export async function POST(request: NextRequest) {
  try {
    if (!checkSameOrigin(request)) {
      return NextResponse.json({ error: '不允許的跨站請求來源' }, { status: 403 });
    }

    const db = await getD1Database();
    const user = db ? await getCurrentUser() : null;
    const rlKey = user ? `ai_bp:u:${user.id}` : `ai_bp:ip:${getClientIp(request)}`;
    const rlLimit = user ? 40 : 12; // 登入用戶每小時 40 次；訪客 IP 每小時 12 次
    const rl = await checkRateLimit(db, rlKey, rlLimit, 60 * 60);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: 'AI 辨識次數已達本小時上限',
          detail: user
            ? `已達每小時 ${rlLimit} 次辨識上限，請約 ${Math.ceil(rl.retryAfterSec / 60)} 分鐘後再試。`
            : `訪客每小時限用 ${rlLimit} 次 AI 辨識，登入帳號可享更高額度，或請於 ${Math.ceil(rl.retryAfterSec / 60)} 分鐘後再試。`,
        },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const apiKey = await getGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json(
        {
          error: '尚未設定 GEMINI_API_KEY',
          detail:
            '請確認已在 Cloudflare Worker 的 Settings → Variables and Secrets（執行期變數，非 Build 變數）新增 GEMINI_API_KEY，並按 Deploy 生效。',
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      imageBase64?: unknown;
      mimeType?: unknown;
    };
    const imgCheck = validateImagePayload(body.imageBase64, body.mimeType);
    if (!imgCheck.ok) {
      return NextResponse.json(
        { error: '圖片格式或大小不符', detail: imgCheck.error },
        { status: 400 }
      );
    }
    const imageBase64 = imgCheck.data;
    const mimeType = imgCheck.mimeType;

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `你是一位專業的醫療儀器螢幕數字辨識助手。
請仔細檢視這張電子血壓計（血壓機）螢幕照片，讀取其中的三個主要數值：
1. sys：收縮壓（高壓，常標示為 SYS、最高血壓、高壓，通常為上方最大的數字，範圍約 60～260 mmHg）
2. dia：舒張壓（低壓，常標示為 DIA、最低血壓、低壓，通常在中間，範圍約 35～160 mmHg）
3. pulse：心率／脈搏（常標示為 PUL、PULSE、心率、脈搏，通常在最下方，範圍約 35～200 bpm）

注意事項：
- 若螢幕單位顯示為 kPa（例如 16.0 / 10.6），請將 unitDetected 設為 "kPa"，並自動乘以 7.5006 四捨五入換算為 mmHg 填入 sys 與 dia，且在 note 中說明已由 kPa 自動換算。
- 若某個數字模糊、被反光遮擋或畫面中不存在血壓計，請將該欄位設為 null，將 confidence 設為 "low"，並在 note 中以繁體中文簡短說明原因（例如「畫面模糊或未偵測到血壓計螢幕，請重新對焦拍攝」）。
- 絕不可憑空猜測不存在的數值。`;

    let response = null;
    let lastError: unknown = null;

    for (const modelName of PREFERRED_MODELS) {
      try {
        response = await ai.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: mimeType || 'image/jpeg',
                    data: imageBase64,
                  },
                },
              ],
            },
          ],
          config: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                sys: {
                  type: Type.INTEGER,
                  nullable: true,
                  description: '收縮壓 mmHg（若無法辨識則為 null）',
                },
                dia: {
                  type: Type.INTEGER,
                  nullable: true,
                  description: '舒張壓 mmHg（若無法辨識則為 null）',
                },
                pulse: {
                  type: Type.INTEGER,
                  nullable: true,
                  description: '心率 bpm（若無法辨識則為 null）',
                },
                confidence: {
                  type: Type.STRING,
                  enum: ['high', 'medium', 'low'],
                  description: '整體辨識信心度',
                },
                unitDetected: {
                  type: Type.STRING,
                  enum: ['mmHg', 'kPa', 'unknown'],
                  description: '血壓計螢幕偵測到的單位',
                },
                note: {
                  type: Type.STRING,
                  description: '繁體中文簡短辨識說明或重拍建議',
                },
              },
              required: ['sys', 'dia', 'pulse', 'confidence', 'unitDetected', 'note'],
            },
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('404') || msg.includes('NOT_FOUND') || msg.includes('no longer available')) {
          continue;
        }
        throw err;
      }
    }

    if (!response) {
      throw lastError || new Error('無可用的 Gemini 視覺辨識模型');
    }

    const rawText = response.text;
    if (!rawText) {
      return NextResponse.json(
        { error: 'AI 未回傳解析結果', detail: '請重新拍攝血壓計螢幕後再試一次。' },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText);

    // 基本合理範圍防呆檢核
    const sanitize = (val: unknown, min: number, max: number): number | null => {
      if (typeof val !== 'number' || Number.isNaN(val)) return null;
      const rounded = Math.round(val);
      return rounded >= min && rounded <= max ? rounded : null;
    };

    const result = {
      sys: sanitize(parsed.sys, 50, 280),
      dia: sanitize(parsed.dia, 30, 180),
      pulse: sanitize(parsed.pulse, 30, 220),
      confidence: ['high', 'medium', 'low'].includes(parsed.confidence)
        ? parsed.confidence
        : 'medium',
      unitDetected: ['mmHg', 'kPa', 'unknown'].includes(parsed.unitDetected)
        ? parsed.unitDetected
        : 'unknown',
      note: typeof parsed.note === 'string' && parsed.note.trim() ? parsed.note.trim() : '辨識完成，請確認數值後儲存。',
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error('[recognize-bp] error:', err);
    return NextResponse.json(
      {
        error: '血壓計影像辨識失敗',
        detail: '呼叫 AI 辨識服務時發生錯誤，請確認網路連線後重試，或改用手動輸入。',
      },
      { status: 500 }
    );
  }
}
