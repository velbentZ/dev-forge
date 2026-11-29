import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeftRight, Binary, Link2, Trash2 } from 'lucide-react';
import { CopyButton, type ToolComponentProps } from '../../core';
import {
  decodeBase64ToUtf8,
  decodeUrlText,
  encodeUrlText,
  encodeUtf8ToBase64,
  parseUrlAndQuery,
  type UrlEncodeMode,
} from './base64UrlEngine';
import { UrlQueryInspector } from './UrlQueryInspector';

type SubMode = 'base64' | 'url';
type Direction = 'encode' | 'decode';

const SAMPLE_BASE64_TEXT = 'Hello DevForge! 你好，开发者工具箱 🚀';
const SAMPLE_URL_TEXT =
  'https://api.devforge.dev/v1/search?q=%E5%BC%80%E5%8F%91%E8%80%85%E5%B7%A5%E5%85%B7&tag=json&tag=jwt&page=2#results';

export function Base64UrlTool({ initialInput }: ToolComponentProps) {
  const initialIsUrl = Boolean(
    initialInput &&
      (/^https?:\/\//i.test(initialInput.trim()) ||
        /%[0-9A-Fa-f]{2}/.test(initialInput)),
  );

  const [subMode, setSubMode] = useState<SubMode>(initialIsUrl ? 'url' : 'base64');
  const [direction, setDirection] = useState<Direction>(
    initialInput ? 'decode' : 'encode',
  );
  const [input, setInput] = useState<string>(
    initialInput ?? SAMPLE_BASE64_TEXT,
  );
  const [urlSafe, setUrlSafe] = useState(false);
  const [stripPadding, setStripPadding] = useState(false);
  const [urlMode, setUrlMode] = useState<UrlEncodeMode>('component');
  const [plusAsSpace, setPlusAsSpace] = useState(true);

  useEffect(() => {
    if (initialInput !== undefined) {
      setInput(initialInput);
      const looksLikeUrl =
        /^https?:\/\//i.test(initialInput.trim()) ||
        /%[0-9A-Fa-f]{2}/.test(initialInput);
      setSubMode(looksLikeUrl ? 'url' : 'base64');
      setDirection('decode');
    }
  }, [initialInput]);

  const result = useMemo(() => {
    if (!input) return null;
    if (subMode === 'base64') {
      return direction === 'encode'
        ? encodeUtf8ToBase64(input, { urlSafe, stripPadding })
        : decodeBase64ToUtf8(input, { urlSafe });
    }
    return direction === 'encode'
      ? encodeUrlText(input, urlMode)
      : decodeUrlText(input, urlMode, plusAsSpace);
  }, [input, subMode, direction, urlSafe, stripPadding, urlMode, plusAsSpace]);

  const parsedUrl = useMemo(() => {
    if (subMode !== 'url' || !input.trim()) return null;
    return parseUrlAndQuery(input);
  }, [subMode, input]);

  const handleSwap = () => {
    if (!result?.ok) return;
    setInput(result.output);
    setDirection((prev) => (prev === 'encode' ? 'decode' : 'encode'));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5 md:p-6">
      {/* Header & mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">Base64 / URL 编解码</h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            UTF-8 安全 Base64（标准与 URL-safe）与 URL 百分号编解码、Query 参数拆解
          </p>
        </div>

        <div
          role="tablist"
          aria-label="编解码模式"
          className="inline-flex rounded-xl border p-1"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {(
            [
              { id: 'base64', label: 'Base64', icon: Binary },
              { id: 'url', label: 'URL & Query', icon: Link2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = subMode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubMode(id)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {(['encode', 'decode'] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => setDirection(dir)}
              className="rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                borderColor:
                  direction === dir ? 'var(--accent)' : 'var(--border-subtle)',
                backgroundColor:
                  direction === dir ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                color:
                  direction === dir ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              {dir === 'encode' ? '编码' : '解码'}
            </button>
          ))}

          <button
            type="button"
            onClick={handleSwap}
            disabled={!result?.ok}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer disabled:opacity-40"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-secondary)',
            }}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>互换输入/输出</span>
          </button>

          {subMode === 'base64' ? (
            <>
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer ml-1">
                <input
                  type="checkbox"
                  checked={urlSafe}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setUrlSafe(checked);
                    if (checked) setStripPadding(true);
                  }}
                />
                <span>URL-Safe (- / _)</span>
              </label>
              {direction === 'encode' && (
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stripPadding}
                    onChange={(e) => setStripPadding(e.target.checked)}
                  />
                  <span>省略填充 (=)</span>
                </label>
              )}
            </>
          ) : (
            <>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>范围:</span>
                <select
                  aria-label="URL 编码范围"
                  value={urlMode}
                  onChange={(e) => setUrlMode(e.target.value as UrlEncodeMode)}
                  className="rounded-lg border px-2 py-1 text-xs outline-none"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="component">encodeURIComponent (参数值)</option>
                  <option value="uri">encodeURI (完整 URL)</option>
                </select>
              </label>
              {direction === 'decode' && urlMode === 'component' && (
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plusAsSpace}
                    onChange={(e) => setPlusAsSpace(e.target.checked)}
                  />
                  <span>+ 视为空格</span>
                </label>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setInput(subMode === 'base64' ? SAMPLE_BASE64_TEXT : SAMPLE_URL_TEXT);
              setDirection(subMode === 'base64' ? 'encode' : 'decode');
            }}
            className="rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-secondary)',
            }}
          >
            示例
          </button>
          <button
            type="button"
            onClick={() => setInput('')}
            aria-label="清空输入"
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-secondary)',
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>清空</span>
          </button>
          <CopyButton
            text={result?.ok ? result.output : ''}
            label="复制结果"
            disabled={!result?.ok}
          />
        </div>
      </div>

      {/* Error banner */}
      {result && !result.ok && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
          style={{
            borderColor: 'var(--danger)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--danger)',
          }}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{result.error}</span>
        </div>
      )}

      {/* Dual panes */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="df-b64url-input"
            className="text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            输入文本
          </label>
          <textarea
            id="df-b64url-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={10}
            spellCheck={false}
            placeholder={
              subMode === 'base64'
                ? '输入明文或 Base64 字符串...'
                : '输入 URL、Query 字符串或百分号编码文本...'
            }
            className="w-full rounded-xl border p-3.5 text-xs leading-relaxed font-mono-code outline-none resize-y"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="df-b64url-output"
              className="font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              转换结果
            </label>
            {result?.ok && (
              <span className="font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
                UTF-8 {result.byteLength} 字节 · {result.output.length} 字符
              </span>
            )}
          </div>
          <textarea
            id="df-b64url-output"
            readOnly
            value={result?.ok ? result.output : ''}
            rows={10}
            spellCheck={false}
            placeholder="转换结果实时显示..."
            className="w-full rounded-xl border p-3.5 text-xs leading-relaxed font-mono-code outline-none resize-y"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      </div>

      {/* URL & Query inspector */}
      {subMode === 'url' && parsedUrl && (
        <UrlQueryInspector parsedUrl={parsedUrl} />
      )}
    </div>
  );
}
