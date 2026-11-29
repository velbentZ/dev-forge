import type { RegexMatchItem } from './regexEngine';

interface RegexMatchesTableProps {
  matches: readonly RegexMatchItem[];
}

export function RegexMatchesTable({ matches }: RegexMatchesTableProps) {
  if (matches.length === 0) return null;

  return (
    <section
      className="rounded-xl border p-4 space-y-2.5"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      <h2 className="text-xs font-semibold">
        匹配明细与捕获组（共 {matches.length} 条）
      </h2>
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
              <th className="py-2 pr-3 font-medium">#</th>
              <th className="py-2 pr-3 font-medium">完整匹配 ($0)</th>
              <th className="py-2 pr-3 font-medium">范围</th>
              <th className="py-2 pr-3 font-medium">编号捕获组</th>
              <th className="py-2 font-medium">命名捕获组</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((m) => {
              const namedEntries = Object.entries(m.namedGroups);
              return (
                <tr
                  key={m.matchIndex}
                  className="border-b last:border-b-0 align-top"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <td
                    className="py-2 pr-3 font-mono-code"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {m.matchIndex + 1}
                  </td>
                  <td
                    className="py-2 pr-3 font-mono-code font-medium break-all"
                    style={{ color: 'var(--accent)' }}
                  >
                    {m.fullMatch === '' ? '(空匹配)' : m.fullMatch}
                  </td>
                  <td
                    className="py-2 pr-3 font-mono-code whitespace-nowrap"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    [{m.start}, {m.end})
                  </td>
                  <td className="py-2 pr-3 font-mono-code">
                    {m.groups.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {m.groups.map((g) => (
                          <span
                            key={g.index}
                            className="rounded px-1.5 py-0.5 text-[11px]"
                            style={{ backgroundColor: 'var(--bg-code)' }}
                          >
                            ${g.index}={g.value ?? 'undefined'}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>
                  <td className="py-2 font-mono-code">
                    {namedEntries.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {namedEntries.map(([name, val]) => (
                          <span
                            key={name}
                            className="rounded px-1.5 py-0.5 text-[11px]"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent)',
                            }}
                          >
                            {name}={val ?? 'undefined'}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
