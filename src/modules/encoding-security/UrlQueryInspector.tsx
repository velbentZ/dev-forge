import { CopyButton } from '../../core';
import type { ParsedUrlResult } from './base64UrlEngine';

interface UrlQueryInspectorProps {
  parsedUrl: ParsedUrlResult;
}

export function UrlQueryInspector({ parsedUrl }: UrlQueryInspectorProps) {
  return (
    <section
      className="rounded-xl border p-4 space-y-3"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <h2 className="text-xs font-semibold">URL 结构与 Query 参数拆解</h2>

      {parsedUrl.isFullUrl && (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 text-xs">
          {[
            { k: 'Protocol', v: parsedUrl.protocol },
            { k: 'Host', v: parsedUrl.host },
            { k: 'Pathname', v: parsedUrl.pathname },
            { k: 'Hash', v: parsedUrl.hash || '—' },
          ].map((item) => (
            <div
              key={item.k}
              className="rounded-lg p-2.5"
              style={{ backgroundColor: 'var(--bg-code)' }}
            >
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {item.k}
              </div>
              <div className="font-mono-code break-all mt-0.5">{item.v}</div>
            </div>
          ))}
        </div>
      )}

      {parsedUrl.params.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr
                className="border-b"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <th className="py-2 pr-3 font-medium">参数名 (Key)</th>
                <th className="py-2 pr-3 font-medium">解码值 (Value)</th>
                <th className="py-2 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {parsedUrl.params.map((param, idx) => (
                <tr
                  key={`${param.rawKey}-${idx}`}
                  className="border-b last:border-b-0"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <td
                    className="py-2 pr-3 font-mono-code font-medium"
                    style={{ color: 'var(--accent)' }}
                  >
                    {param.key}
                  </td>
                  <td className="py-2 pr-3 font-mono-code break-all">
                    {param.value}
                  </td>
                  <td className="py-2 text-right">
                    <CopyButton text={param.value} label="复制值" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          当前 URL 未包含 Query 参数。
        </p>
      )}
    </section>
  );
}
