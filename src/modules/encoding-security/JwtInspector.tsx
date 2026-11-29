import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { CopyButton, type ToolComponentProps } from '../../core';
import { encodeUtf8ToBase64 } from './base64UrlEngine';
import { decodeJwt } from './jwtEngine';

function buildSampleJwt(): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = encodeUtf8ToBase64(
    JSON.stringify({ alg: 'HS256', typ: 'JWT', kid: 'devforge-key-1' }),
    { urlSafe: true, stripPadding: true },
  );
  const payload = encodeUtf8ToBase64(
    JSON.stringify({
      sub: 'user_42',
      name: 'DevForge 开发者',
      role: 'admin',
      iss: 'https://auth.devforge.local',
      iat: nowSec - 600,
      nbf: nowSec - 600,
      exp: nowSec + 3600,
    }),
    { urlSafe: true, stripPadding: true },
  );
  const h = header.ok ? header.output : '';
  const p = payload.ok ? payload.output : '';
  return `${h}.${p}.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c`;
}

export function JwtInspector({ initialInput }: ToolComponentProps) {
  const [token, setToken] = useState<string>(() => initialInput ?? buildSampleJwt());

  useEffect(() => {
    if (initialInput !== undefined) {
      setToken(initialInput);
    }
  }, [initialInput]);

  const result = useMemo(
    () => (token.trim() ? decodeJwt(token) : null),
    [token],
  );

  const statusColor =
    result?.ok && result.data.status === 'valid'
      ? 'var(--success)'
      : result?.ok && result.data.status === 'expired'
        ? 'var(--danger)'
        : result?.ok && result.data.status === 'not-yet-valid'
          ? 'var(--warning)'
          : 'var(--text-secondary)';

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">JWT 解析器</h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            本地解析 JWT Header / Payload / Signature，自动检查 exp、nbf、iat 过期与生效状态（支持 Bearer 前缀）
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setToken(buildSampleJwt())}
            className="rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-secondary)',
            }}
          >
            示例令牌
          </button>
          <button
            type="button"
            onClick={() => setToken('')}
            aria-label="清空 JWT"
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

      {/* Input */}
      <div className="space-y-1.5">
        <label
          htmlFor="df-jwt-input"
          className="text-xs font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          JWT 令牌输入
        </label>
        <textarea
          id="df-jwt-input"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          rows={4}
          spellCheck={false}
          placeholder="粘贴 eyJ... 开头的 JWT 令牌或 Bearer eyJ..."
          className="w-full rounded-xl border p-3.5 text-xs leading-relaxed font-mono-code outline-none resize-y break-all"
          style={{
            borderColor:
              result && !result.ok ? 'var(--danger)' : 'var(--border-subtle)',
            backgroundColor: 'var(--bg-code)',
            color: 'var(--text-primary)',
          }}
        />
      </div>

      {/* Status banner */}
      {result && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
          style={{
            borderColor: result.ok ? 'var(--border-subtle)' : 'var(--danger)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {result.ok ? (
            <>
              <div className="flex items-center gap-2 font-medium" style={{ color: statusColor }}>
                {result.data.status === 'valid' ? (
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                ) : result.data.status === 'expired' || result.data.status === 'not-yet-valid' ? (
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>{result.data.statusText}</span>
              </div>
              <div
                className="flex flex-wrap items-center gap-3 font-mono-code"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span>alg: {result.data.algorithm}</span>
                <span>typ: {result.data.tokenType}</span>
                <span>
                  签名段: {result.data.hasSignature ? `${result.data.signatureRaw.length} chars` : '无签名'}
                </span>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 font-medium" style={{ color: 'var(--danger)' }}>
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{result.error}</span>
            </div>
          )}
        </div>
      )}

      {/* Decoded views */}
      {result?.ok && (
        <div className="space-y-4">
          {/* Time claims cards */}
          {result.data.timeClaims.length > 0 && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {result.data.timeClaims.map((tc) => (
                <div
                  key={tc.claim}
                  className="rounded-xl border p-3.5 space-y-1"
                  style={{
                    borderColor: tc.isWarning ? 'var(--warning)' : 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Clock className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                      {tc.label}
                    </span>
                    <span
                      className="font-medium"
                      style={{ color: tc.isWarning ? 'var(--danger)' : 'var(--success)' }}
                    >
                      {tc.relative}
                    </span>
                  </div>
                  <div className="font-mono-code text-xs" style={{ color: 'var(--text-primary)' }}>
                    {tc.local}
                  </div>
                  <div className="font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Unix: {tc.unixSeconds} · {tc.iso}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Header & Payload */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section
              className="rounded-xl border p-4 space-y-2.5"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold tracking-wide uppercase" style={{ color: 'var(--accent)' }}>
                  Header (头部)
                </h2>
                <CopyButton text={result.data.headerFormatted} label="复制 Header" />
              </div>
              <pre
                data-testid="jwt-header-output"
                className="overflow-x-auto rounded-lg p-3 text-xs leading-relaxed font-mono-code"
                style={{ backgroundColor: 'var(--bg-code)', color: 'var(--text-primary)' }}
              >
                {result.data.headerFormatted}
              </pre>
            </section>

            <section
              className="rounded-xl border p-4 space-y-2.5"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold tracking-wide uppercase" style={{ color: 'var(--accent)' }}>
                  Payload (载荷声明)
                </h2>
                <CopyButton text={result.data.payloadFormatted} label="复制 Payload" />
              </div>
              <pre
                data-testid="jwt-payload-output"
                className="overflow-x-auto rounded-lg p-3 text-xs leading-relaxed font-mono-code"
                style={{ backgroundColor: 'var(--bg-code)', color: 'var(--text-primary)' }}
              >
                {result.data.payloadFormatted}
              </pre>
            </section>
          </div>

          {/* Signature segment */}
          <section
            className="rounded-xl border p-4 space-y-2"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <KeyRound className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <span>Signature 原始签名段（仅本地展示，不上传密钥）</span>
              </div>
              <CopyButton
                text={result.data.signatureRaw}
                label="复制签名"
                disabled={!result.data.hasSignature}
              />
            </div>
            <div
              data-testid="jwt-signature-output"
              className="rounded-lg p-3 text-xs font-mono-code break-all"
              style={{ backgroundColor: 'var(--bg-code)', color: 'var(--text-secondary)' }}
            >
              {result.data.hasSignature
                ? result.data.signatureRaw
                : '（空签名 — Unsecured JWT）'}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
