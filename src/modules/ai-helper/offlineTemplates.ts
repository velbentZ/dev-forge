import {
  getAiTaskModeMeta,
  type AiGenerationResult,
  type AiTaskMode,
} from './aiTypes';

interface TemplateOutput {
  output: string;
  explanation: string;
}

function generateOfflineRegex(prompt: string): TemplateOutput {
  const q = prompt.toLowerCase();

  if (/邮箱|email|mail/.test(q)) {
    return {
      output: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$',
      explanation: '离线模板：匹配标准电子邮箱地址（含用户名、@ 域名与至少 2 位顶级域名）。',
    };
  }
  if (/手机|phone|mobile|电话/.test(q)) {
    return {
      output: '^1[3-9]\\d{9}$',
      explanation: '离线模板：匹配中国大陆 11 位手机号（13x–19x 号段）。',
    };
  }
  if (/url|链接|网址|http/.test(q)) {
    return {
      output: 'https?:\\/\\/(?:[a-zA-Z0-9-]+\\.)+[a-zA-Z]{2,}(?::\\d{1,5})?(?:\\/[^\\s]*)?',
      explanation: '离线模板：匹配 HTTP/HTTPS 完整链接（支持可选端口与路径参数）。',
    };
  }
  if (/ipv4|\bip\b/.test(q)) {
    return {
      output: '\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b',
      explanation: '离线模板：严格匹配 0.0.0.0–255.255.255.255 范围内的 IPv4 地址。',
    };
  }
  if (/uuid|guid/.test(q)) {
    return {
      output: '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-7][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$',
      explanation: '离线模板：匹配标准 36 位连字符 UUID（兼容 v1–v7）。',
    };
  }
  if (/日期|date|iso/.test(q)) {
    return {
      output: '^\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])$',
      explanation: '离线模板：匹配 YYYY-MM-DD 格式日期，校验月份 01–12 与日期 01–31。',
    };
  }
  if (/版本|semver|version/.test(q)) {
    return {
      output: '^v?(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-[0-9A-Za-z.-]+)?(?:\\+[0-9A-Za-z.-]+)?$',
      explanation: '离线模板：匹配语义化版本号（SemVer 2.0，支持可选前缀 v 与预发布后缀）。',
    };
  }
  if (/中文|汉字|chinese/.test(q)) {
    return {
      output: '[\\u4e00-\\u9fa5]+',
      explanation: '离线模板：匹配连续的简体/繁体中文汉字字符。',
    };
  }
  if (/密码|password/.test(q)) {
    return {
      output: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)[A-Za-z\\d@$!%*?&_#-]{8,32}$',
      explanation: '离线模板：匹配 8–32 位强密码，至少包含大小写字母与数字各 1 个。',
    };
  }
  if (/颜色|hex|color/.test(q)) {
    return {
      output: '^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$',
      explanation: '离线模板：匹配 3/6/8 位十六进制 HEX 颜色代码。',
    };
  }

  return {
    output: '(?<key>[a-zA-Z_][a-zA-Z0-9_]*)=(?<value>[^\\s,;]+)',
    explanation: '离线模板：通用 key=value 命名捕获组正则，可直接发送到正则测试器进一步调试。',
  };
}

function extractHour(q: string, fallback: number): number {
  const m = q.match(/(\d{1,2})\s*(?:点|时|:00)/);
  if (m) {
    const h = Number(m[1]);
    if (h >= 0 && h <= 23) return h;
  }
  return fallback;
}

function generateOfflineCron(prompt: string): TemplateOutput {
  const q = prompt.toLowerCase();

  const everyMins = q.match(/(?:每|每隔)\s*(\d{1,2})\s*分钟|every\s+(\d{1,2})\s*min/);
  if (everyMins) {
    const n = Math.min(59, Math.max(1, Number(everyMins[1] ?? everyMins[2])));
    return {
      output: `*/${n} * * * *`,
      explanation: `离线模板：每隔 ${n} 分钟执行一次（5 段标准 Cron）。`,
    };
  }
  if (/每分钟|every minute/.test(q)) {
    return {
      output: '* * * * *',
      explanation: '离线模板：每分钟触发一次。',
    };
  }
  if (/每小时|hourly|every hour/.test(q)) {
    return {
      output: '0 * * * *',
      explanation: '离线模板：每小时整点（第 0 分钟）执行一次。',
    };
  }
  if (/工作日|周一到周五|周一至周五|weekday/.test(q)) {
    const hour = extractHour(q, 9);
    return {
      output: `0 ${hour} * * 1-5`,
      explanation: `离线模板：每个工作日（周一至周五）${String(hour).padStart(2, '0')}:00 执行。`,
    };
  }
  if (/每周日|星期日|星期天|sunday/.test(q)) {
    const hour = extractHour(q, 23);
    return {
      output: `0 ${hour} * * 0`,
      explanation: `离线模板：每周日 ${String(hour).padStart(2, '0')}:00 执行。`,
    };
  }
  if (/每周一|星期一|monday/.test(q)) {
    const hour = extractHour(q, 9);
    return {
      output: `0 ${hour} * * 1`,
      explanation: `离线模板：每周一 ${String(hour).padStart(2, '0')}:00 执行。`,
    };
  }
  if (/每月|monthly/.test(q)) {
    const hour = extractHour(q, 2);
    return {
      output: `0 ${hour} 1 * *`,
      explanation: `离线模板：每月 1 号 ${String(hour).padStart(2, '0')}:00 执行。`,
    };
  }
  if (/凌晨|备份|backup|每天|daily/.test(q)) {
    const hour = extractHour(q, /凌晨/.test(q) ? 2 : 0);
    return {
      output: `0 ${hour} * * *`,
      explanation: `离线模板：每天 ${String(hour).padStart(2, '0')}:00 执行一次。`,
    };
  }

  return {
    output: '0 9 * * 1-5',
    explanation: '离线模板：默认生成「每个工作日 09:00 执行」，可发送到 Cron 解析器验证未来触发时间。',
  };
}

function generateOfflineSql(prompt: string): TemplateOutput {
  const q = prompt.toLowerCase();

  if (/重复|duplicate|去重/.test(q)) {
    return {
      output: `SELECT email, COUNT(*) AS duplicate_count
FROM users
GROUP BY email
HAVING COUNT(*) > 1
ORDER BY duplicate_count DESC;`,
      explanation: '离线模板：按邮箱分组筛选重复记录并按出现次数降序排列。',
    };
  }
  if (/建表|create table|ddl/.test(q)) {
    return {
      output: `CREATE TABLE orders (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending',
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_user_created ON orders (user_id, created_at DESC);`,
      explanation: '离线模板：生成带主键、金额校验约束与复合索引的标准订单表 DDL。',
    };
  }
  if (/分页|page|limit|用户/.test(q) && !/订单|统计/.test(q)) {
    return {
      output: `SELECT id, username, email, role, created_at
FROM users
WHERE is_active = TRUE
  AND (username ILIKE '%dev%' OR email ILIKE '%dev%')
ORDER BY created_at DESC
LIMIT 20 OFFSET 0;`,
      explanation: '离线模板：带启用状态过滤、模糊搜索与分页参数的查询语句。',
    };
  }

  return {
    output: `SELECT
  DATE(created_at) AS order_date,
  COUNT(*) AS order_count,
  ROUND(SUM(total_cents) / 100.0, 2) AS total_amount
FROM orders
WHERE status = 'paid'
  AND created_at >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY DATE(created_at)
ORDER BY order_date DESC;`,
    explanation: '离线模板：统计近 7 天已支付订单的每日单量与总金额，按日期降序输出。',
  };
}

function generateOfflineMockJson(prompt: string): TemplateOutput {
  const q = prompt.toLowerCase();

  if (/订单|order/.test(q)) {
    const sample = {
      orderId: 'ORD-20261130-00192',
      status: 'paid',
      currency: 'CNY',
      totalAmount: 299.5,
      customer: {
        id: 'usr_90812',
        name: '林晓明',
        email: 'xiaoming@devforge.local',
      },
      items: [
        { sku: 'SKU-MECH-KB', title: '机械键盘 75%', quantity: 1, unitPrice: 249.5 },
        { sku: 'SKU-DESK-MAT', title: '极简防滑桌垫', quantity: 1, unitPrice: 50.0 },
      ],
      paidAt: '2026-11-30T08:30:00.000Z',
    };
    return {
      output: JSON.stringify(sample, null, 2),
      explanation: '离线模板：生成嵌套电商订单详情 Mock JSON，可直接发送到 JSON 工作台格式化或用 JSONPath 查询。',
    };
  }

  if (/日志|log|健康|health/.test(q)) {
    const sample = {
      service: 'devforge-api-gateway',
      status: 'healthy',
      version: '1.0.0',
      uptimeSeconds: 86420,
      checks: [
        { name: 'postgres', status: 'up', latencyMs: 4 },
        { name: 'redis', status: 'up', latencyMs: 1 },
      ],
      timestamp: '2026-11-30T00:00:00.000Z',
    };
    return {
      output: JSON.stringify(sample, null, 2),
      explanation: '离线模板：生成微服务健康检查与延迟指标 JSON。',
    };
  }

  if (/配置|config|setting/.test(q)) {
    const sample = {
      app: { name: 'DevForge', env: 'production', debug: false },
      server: { host: '0.0.0.0', port: 8080, corsOrigins: ['http://localhost:5173'] },
      features: { offlineFirst: true, smartClipboard: true, aiHelperByok: true },
    };
    return {
      output: JSON.stringify(sample, null, 2),
      explanation: '离线模板：生成结构化应用配置文件 Mock JSON。',
    };
  }

  const sample = {
    code: 0,
    message: 'ok',
    pagination: { page: 1, pageSize: 10, total: 3 },
    items: [
      { id: 1, username: 'alice', email: 'alice@devforge.io', role: 'admin', active: true },
      { id: 2, username: 'bob', email: 'bob@devforge.io', role: 'developer', active: true },
      { id: 3, username: 'charlie', email: 'charlie@devforge.io', role: 'reviewer', active: false },
    ],
  };
  return {
    output: JSON.stringify(sample, null, 2),
    explanation: '离线模板：生成标准分页用户列表接口响应 JSON，可一键发送到 JSON 工作台检验。',
  };
}

export function generateOfflineArtifact(
  mode: AiTaskMode,
  prompt: string,
): AiGenerationResult {
  const meta = getAiTaskModeMeta(mode);
  let generated: TemplateOutput;

  switch (mode) {
    case 'regex':
      generated = generateOfflineRegex(prompt);
      break;
    case 'cron':
      generated = generateOfflineCron(prompt);
      break;
    case 'sql':
      generated = generateOfflineSql(prompt);
      break;
    case 'mock-json':
      generated = generateOfflineMockJson(prompt);
      break;
  }

  return {
    mode,
    output: generated.output,
    explanation: generated.explanation,
    source: 'offline-template',
    targetToolId: meta.targetToolId,
    targetToolLabel: meta.targetToolLabel,
  };
}
