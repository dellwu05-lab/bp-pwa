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
  validateTableTextPayload,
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
    // 非 Cloudflare Workers 環境略過
  }
  return '';
}

const PREFERRED_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash'];

/**
 * POST /api/recognize-bp-table
 * 支援兩種輸入模式：
 * 1. 影像模式：{ imageBase64, mimeType, defaultYear } — 辨識紙本血壓紀錄表、醫院紀錄卡或螢幕表格照片
 * 2. 文字備援模式：{ tableText, defaultYear } — 當特殊格式 Excel/CSV 無法自動解析表頭時，由 Gemini 結構化抽取
 */
export async function POST(request: NextRequest) {
  try {
    if (!checkSameOrigin(request)) {
      return NextResponse.json({ error: '不允許的跨站請求來源' }, { status: 403 });
    }

    const db = await getD1Database();
    const user = db ? await getCurrentUser() : null;
    const rlKey = user ? `ai_table:u:${user.id}` : `ai_table:ip:${getClientIp(request)}`;
    const rlLimit = user ? 25 : 8;
    const rl = await checkRateLimit(db, rlKey, rlLimit, 60 * 60);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: '表格 AI 辨識次數已達本小時上限',
          detail: user
            ? `已達每小時 ${rlLimit} 次表格辨識上限，請約 ${Math.ceil(rl.retryAfterSec / 60)} 分鐘後再試。`
            : `訪客每小時限用 ${rlLimit} 次表格辨識，登入帳號可享更高額度，或請於 ${Math.ceil(rl.retryAfterSec / 60)} 分鐘後再試。`,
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
            '請確認已在 Cloudflare Worker 的 Settings → Variables and Secrets（執行期變數）新增 GEMINI_API_KEY。',
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      imageBase64?: unknown;
      mimeType?: unknown;
      tableText?: unknown;
      defaultYear?: unknown;
    };

    const defaultYear =
      typeof body.defaultYear === 'number' && body.defaultYear >= 2000 && body.defaultYear <= 2100
        ? body.defaultYear
        : new Date().getFullYear();

    const imgCheck =
      body.imageBase64 !== undefined
        ? validateImagePayload(body.imageBase64, body.mimeType)
        : null;
    const textCheck =
      !imgCheck && body.tableText !== undefined
        ? validateTableTextPayload(body.tableText)
        : null;

    if (imgCheck && !imgCheck.ok) {
      return NextResponse.json(
        { error: '表格圖片格式或大小不符', detail: imgCheck.error },
        { status: 400 }
      );
    }
    if (textCheck && !textCheck.ok) {
      return NextResponse.json(
        { error: '表格文字格式不符', detail: textCheck.error },
        { status: 400 }
      );
    }
    const hasImage = Boolean(imgCheck && imgCheck.ok);
    const hasText = Boolean(textCheck && textCheck.ok);

    if (!hasImage && !hasText) {
      return NextResponse.json(
        { error: '缺少表格圖片或文字資料', detail: '請重新拍攝血壓紀錄表或上傳有效檔案。' },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `你是一位專業的醫療血壓紀錄表數位化助手。
請仔細判讀以下血壓紀錄表（可能是紙本手寫血壓紀錄本、醫院印製卡片、或電腦 Excel 表格），將每一列有效的量測紀錄完整抽取成結構化 JSON。

規則與注意事項：
1. date：格式一律轉為 "YYYY-MM-DD"。若表格只寫月/日（例如 6/23、08/18）或省略年份，請使用預設年份 ${defaultYear}；若為民國年（如 115/6/23），請加 1911 轉為西元年（2026-06-23）。
2. time：格式為 24 小時制 "HH:mm"（如 "06:29"、"15:43"）。若表格沒有精確分鐘、只標示時段，請填代表時間：早上/晨間填 "07:30"、中午/午間填 "12:30"、晚上填 "20:30"、睡前填 "22:00"。
3. period：依表格時段標示或時間判斷，填 "early_morning" | "noon" | "evening" | "bedtime" | ""。
4. readings：每一列可包含 1 至多筆讀數（例如表格橫排「第一次、第二次、第三次」的收縮壓/舒張壓/心跳，請全部放入同一列的 readings 陣列中）。
   - 若表格是「同一日期並排『早』與『晚』兩個不同時段」，請拆成兩列（不同的 time 與 period）分別回傳！
   - sys（收縮壓 50~280）、dia（舒張壓 30~180）、pulse（心跳/脈搏 30~220，若該欄空白則為 null）。
5. 務必忽略底部統計列（如 Max、Min、Mean、Delta、平均、最大、最小、合計等）與空列。
6. 若遇到模糊無法確認的數字，請略過該次讀數並在 warnings 中簡短以繁體中文提醒使用者，切勿憑空捏造數值。`;

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: prompt }];

    if (imgCheck && imgCheck.ok) {
      parts.push({
        inlineData: {
          mimeType: imgCheck.mimeType,
          data: imgCheck.data,
        },
      });
    } else if (textCheck && textCheck.ok) {
      parts.push({
        text: `以下是試算表原始文字內容（以 Tab 分隔欄位）：\n\n${textCheck.text.slice(0, 14000)}`,
      });
    }

    let response = null;
    let lastError: unknown = null;

    for (const modelName of PREFERRED_MODELS) {
      try {
        response = await ai.models.generateContent({
          model: modelName,
          contents: [{ role: 'user', parts }],
          config: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                rows: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      date: { type: Type.STRING, description: 'YYYY-MM-DD' },
                      time: { type: Type.STRING, description: 'HH:mm' },
                      period: {
                        type: Type.STRING,
                        enum: ['early_morning', 'noon', 'evening', 'bedtime', ''],
                      },
                      readings: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            sys: { type: Type.INTEGER },
                            dia: { type: Type.INTEGER },
                            pulse: { type: Type.INTEGER, nullable: true },
                          },
                          required: ['sys', 'dia', 'pulse'],
                        },
                      },
                      note: { type: Type.STRING },
                    },
                    required: ['date', 'time', 'period', 'readings', 'note'],
                  },
                },
                confidence: {
                  type: Type.STRING,
                  enum: ['high', 'medium', 'low'],
                },
                warnings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['rows', 'confidence', 'warnings'],
            },
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('404') ||
          msg.includes('NOT_FOUND') ||
          msg.includes('no longer available')
        ) {
          continue;
        }
        throw err;
      }
    }

    if (!response || !response.text) {
      throw lastError || new Error('Gemini 未回傳表格解析結果');
    }

    const parsed = JSON.parse(response.text) as {
      rows?: Array<{
        date?: string;
        time?: string;
        period?: string;
        readings?: Array<{ sys?: number; dia?: number; pulse?: number | null }>;
        note?: string;
      }>;
      confidence?: string;
      warnings?: string[];
    };

    const sanitizeInt = (v: unknown, min: number, max: number): number | null => {
      if (typeof v !== 'number' || Number.isNaN(v)) return null;
      const r = Math.round(v);
      return r >= min && r <= max ? r : null;
    };

    const cleanRows = (parsed.rows || [])
      .map((row) => {
        const dateMatch = typeof row.date === 'string' ? row.date.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null;
        if (!dateMatch) return null;
        const timeMatch = typeof row.time === 'string' ? row.time.match(/^(\d{2}):(\d{2})$/) : null;
        const validReadings = (row.readings || [])
          .map((rd) => {
            const sys = sanitizeInt(rd.sys, 50, 280);
            const dia = sanitizeInt(rd.dia, 30, 180);
            if (sys === null || dia === null || sys <= dia) return null;
            const pulse = sanitizeInt(rd.pulse, 30, 220);
            return { sys, dia, pulse };
          })
          .filter((x): x is { sys: number; dia: number; pulse: number | null } => x !== null);

        if (validReadings.length === 0) return null;

        const validPeriod =
          row.period === 'early_morning' ||
          row.period === 'noon' ||
          row.period === 'evening' ||
          row.period === 'bedtime'
            ? row.period
            : undefined;

        return {
          date: row.date!,
          time: timeMatch ? row.time! : '08:00',
          period: validPeriod,
          readings: validReadings,
          note: typeof row.note === 'string' && row.note.trim() ? row.note.trim() : undefined,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return NextResponse.json({
      rows: cleanRows,
      confidence: ['high', 'medium', 'low'].includes(parsed.confidence || '')
        ? parsed.confidence
        : 'medium',
      warnings: Array.isArray(parsed.warnings)
        ? parsed.warnings.filter((w) => typeof w === 'string' && w.trim().length > 0)
        : [],
    });
  } catch (err) {
    console.error('[recognize-bp-table] error:', err);
    return NextResponse.json(
      {
        error: '紀錄表辨識失敗',
        detail: '呼叫 AI 解析表格時發生錯誤，請確認圖片清晰度或稍後再試。',
      },
      { status: 500 }
    );
  }
}
