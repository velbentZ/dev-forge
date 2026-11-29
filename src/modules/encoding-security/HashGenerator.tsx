import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import { CopyButton, type ToolComponentProps } from '../../core';
import {
  compareHashes,
  computeAllHashes,
  computeHmacSha256,
  inferHashAlgorithmByHex,
  type HashAlgorithm,
  type HashDigest,
  type HmacResult,
} from './hashEngine';

type OutputEncoding = 'hex' | 'hexUpper' | 'base64';

export function HashGenerator({ initialInput }: ToolComponentProps) {
  const initialDigestAlg = initialInput
    ? inferHashAlgorithmByHex(initialInput)
    : null;
  const [input, setInput] = useState<string>(
    initialInput && !initialDigestAlg ? initialInput : 'DevForge',
  );
  const [encoding, setEncoding] = useState<OutputEncoding>('hex');
  const [digests, setDigests] = useState<HashDigest[]>([]);
  const [error, setError] = useState<string | null>(null);

  // HMAC-SHA256 state
  const [hmacSecret, setHmacSecret] = useState('devforge-secret');
  const [hmacResult, setHmacResult] = useState<HmacResult | null>(null);

  // Compare state
  const [compareTarget, setCompareTarget] = useState(
    initialDigestAlg && initialInput ? initialInput.trim() : '',
  );
  const [compareAlg, setCompareAlg] = useState<HashAlgorithm | 'HMAC-SHA256'>(
    initialDigestAlg ?? 'SHA-256',
  );

  useEffect(() => {
    if (initialInput !== undefined) {
      const detectedAlg = inferHashAlgorithmByHex(initialInput);
      if (detectedAlg) {
        setCompareTarget(initialInput.trim());
        setCompareAlg(detectedAlg);
      } else {
        setInput(initialInput);
      }
    }
  }, [initialInput]);

  useEffect(() => {
    let cancelled = false;
    computeAllHashes(input)
      .then((res) => {
        if (!cancelled) {
          setDigests(res);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '哈希计算失败');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [input]);

  useEffect(() => {
    let cancelled = false;
    computeHmacSha256(input, hmacSecret).then((res) => {
      if (!cancelled) {
        setHmacResult(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [input, hmacSecret]);

  const formatDigest = (d: { hex: string; hexUpper: string; base64: string }) => {
    if (encoding === 'hexUpper') return d.hexUpper;
    if (encoding === 'base64') return d.base64;
    return d.hex;
  };

  const selectedActual =
    compareAlg === 'HMAC-SHA256'
      ? hmacResult?.ok
        ? { hex: hmacResult.hex, base64: hmacResult.base64 }
        : null
      : digests.find((d) => d.algorithm === compareAlg) ?? null;

  const comparison =
    compareTarget.trim() && selectedActual
      ? compareHashes(compareTarget, selectedActual.hex, selectedActual.base64)
      : null;

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5 md:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">Hash & HMAC 摘要计算</h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            基于浏览器原生 Web Crypto API 计算 SHA-1 / SHA-256 / SHA-384 / SHA-512 与 HMAC-SHA256，支持摘要比对
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span style={{ color: 'var(--text-secondary)' }}>输出编码:</span>
            <select
              aria-label="输出编码格式"
              value={encoding}
              onChange={(e) => setEncoding(e.target.value as OutputEncoding)}
              className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="hex">Hex (小写)</option>
              <option value="hexUpper">HEX (大写)</option>
              <option value="base64">Base64</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => setInput('')}
            aria-label="清空消息"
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
        </div>
      </div>

      {/* Input text */}
      <div className="space-y-1.5">
        <label
          htmlFor="df-hash-input"
          className="text-xs font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          待摘要文本（UTF-8）
        </label>
        <textarea
          id="df-hash-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={4}
          spellCheck={false}
          placeholder="输入任意文本实时计算摘要..."
          className="w-full rounded-xl border p-3.5 text-xs leading-relaxed font-mono-code outline-none resize-y"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-code)',
            color: 'var(--text-primary)',
          }}
        />
      </div>

      {error && (
        <div
          role="status"
          className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
          style={{
            borderColor: 'var(--danger)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--danger)',
          }}
        >
          {error}
        </div>
      )}

      {/* Standard SHA digests */}
      <section className="space-y-2.5">
        {digests.map((digest) => {
          const val = formatDigest(digest);
          return (
            <div
              key={digest.algorithm}
              className="rounded-xl border p-3.5 flex flex-col gap-2 md:flex-row md:items-center md:justify-between"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                    {digest.algorithm}
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {digest.bitLength} bit
                  </span>
                </div>
                <div
                  data-testid={`hash-output-${digest.algorithm}`}
                  className="font-mono-code text-xs break-all select-all"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {val}
                </div>
              </div>
              <CopyButton text={val} label="复制" />
            </div>
          );
        })}
      </section>

      {/* HMAC-SHA256 & Compare grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section
          className="rounded-xl border p-4 space-y-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <KeyRound className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>HMAC-SHA256</span>
            </h2>
            <CopyButton
              text={hmacResult?.ok ? formatDigest(hmacResult) : ''}
              label="复制 HMAC"
              disabled={!hmacResult?.ok}
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="df-hmac-secret"
              className="text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              密钥 (Secret Key)
            </label>
            <input
              id="df-hmac-secret"
              type="text"
              value={hmacSecret}
              onChange={(e) => setHmacSecret(e.target.value)}
              spellCheck={false}
              placeholder="输入 HMAC 密钥..."
              className="w-full rounded-lg border px-3 py-2 text-xs font-mono-code outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-code)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div
            data-testid="hash-output-HMAC-SHA256"
            className="rounded-lg p-3 text-xs font-mono-code break-all"
            style={{
              backgroundColor: 'var(--bg-code)',
              color: hmacResult?.ok ? 'var(--text-primary)' : 'var(--danger)',
            }}
          >
            {hmacResult?.ok
              ? formatDigest(hmacResult)
              : (hmacResult?.error ?? '计算中...')}
          </div>
        </section>

        <section
          className="rounded-xl border p-4 space-y-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>摘要对比校验</span>
            </h2>
            <select
              aria-label="对比算法"
              value={compareAlg}
              onChange={(e) =>
                setCompareAlg(e.target.value as HashAlgorithm | 'HMAC-SHA256')
              }
              className="rounded-lg border px-2 py-1 text-xs outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="SHA-1">SHA-1</option>
              <option value="SHA-256">SHA-256</option>
              <option value="SHA-384">SHA-384</option>
              <option value="SHA-512">SHA-512</option>
              <option value="HMAC-SHA256">HMAC-SHA256</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="df-hash-compare"
              className="text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              粘贴预期摘要（自动忽略大小写、空格与 0x 前缀，兼容 Hex 与 Base64）
            </label>
            <input
              id="df-hash-compare"
              type="text"
              value={compareTarget}
              onChange={(e) => setCompareTarget(e.target.value)}
              spellCheck={false}
              placeholder="粘贴预期 Hash 值进行校验..."
              className="w-full rounded-lg border px-3 py-2 text-xs font-mono-code outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-code)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          {comparison && (
            <div
              role="status"
              data-testid="hash-compare-status"
              className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium"
              style={{
                borderColor: comparison.matches ? 'var(--success)' : 'var(--danger)',
                color: comparison.matches ? 'var(--success)' : 'var(--danger)',
              }}
            >
              {comparison.matches ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>校验通过：{compareAlg} 摘要完全一致（{comparison.format}）</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 shrink-0" />
                  <span>校验不匹配：预期值与当前 {compareAlg} 摘要不一致</span>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
