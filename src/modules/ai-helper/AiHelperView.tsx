import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Cloud,
  Cpu,
  Loader2,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { CopyButton, type ToolComponentProps } from '../../core';
import {
  clearAiConfig,
  isAiConfigured,
  loadAiConfig,
  saveAiConfig,
  subscribeAiConfig,
} from './aiConfig';
import { generateAiArtifact } from './aiEngine';
import { AiSettingsPanel } from './AiSettingsPanel';
import {
  AI_TASK_MODES,
  getAiTaskModeMeta,
  type AiGenerationResult,
  type AiProviderConfig,
  type AiTaskMode,
} from './aiTypes';

interface AiHelperViewProps extends ToolComponentProps {
  compact?: boolean;
}

export function AiHelperView({
  initialInput,
  onNavigateTool,
  compact = false,
}: AiHelperViewProps) {
  const promptId = useId();
  const [mode, setMode] = useState<AiTaskMode>('regex');
  const [prompt, setPrompt] = useState(() => initialInput?.trim() || '');
  const [config, setConfig] = useState<AiProviderConfig>(() => loadAiConfig());
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiGenerationResult | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    if (initialInput !== undefined && initialInput.trim()) {
      setPrompt(initialInput.trim());
    }
  }, [initialInput]);

  // Keep drawer & standalone page synchronized and cancel in-flight requests on credential clear
  useEffect(() => {
    return subscribeAiConfig((next) => {
      setConfig(next);
      if (!isAiConfigured(next)) {
        abortRef.current?.abort();
        abortRef.current = null;
        seqRef.current += 1;
        setLoading(false);
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const modeMeta = getAiTaskModeMeta(mode);
  const configured = isAiConfigured(config);

  const handleGenerate = async (overridePrompt?: string) => {
    const activePrompt = (overridePrompt ?? prompt).trim();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqSeq = ++seqRef.current;

    setLoading(true);
    try {
      const next = await generateAiArtifact({
        mode,
        prompt: activePrompt,
        config,
        signal: controller.signal,
      });
      if (seqRef.current === reqSeq && !controller.signal.aborted) {
        setResult(next);
      }
    } finally {
      if (seqRef.current === reqSeq) {
        setLoading(false);
        abortRef.current = null;
      }
    }
  };

  const handleQuickPrompt = (sample: string) => {
    setPrompt(sample);
    void handleGenerate(sample);
  };

  return (
    <div
      className={
        compact
          ? 'flex flex-col space-y-4 p-4'
          : 'mx-auto max-w-4xl space-y-5 p-5 md:p-6'
      }
    >
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight">AI 辅助生成器（可选 BYOK）</h1>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              支持生成 Regex / Cron / SQL / Mock JSON；未配置 API 时 100% 使用本地离线模板引擎
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            aria-expanded={showSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer"
            style={{
              borderColor: showSettings ? 'var(--accent)' : 'var(--border-subtle)',
              backgroundColor: showSettings ? 'var(--accent-soft)' : 'var(--bg-elevated)',
              color: showSettings ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>BYOK API 设置</span>
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          data-testid="ai-engine-status"
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-elevated)',
            color: configured ? 'var(--success)' : 'var(--text-secondary)',
          }}
        >
          {configured ? (
            <>
              <Cloud className="h-3.5 w-3.5" />
              <span>BYOK 在线模式（{config.model}）</span>
            </>
          ) : (
            <>
              <Cpu className="h-3.5 w-3.5" />
              <span>离线模板引擎（零网络请求）</span>
            </>
          )}
        </span>

        {compact && (
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            aria-expanded={showSettings}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 cursor-pointer"
            style={{
              borderColor: showSettings ? 'var(--accent)' : 'var(--border-subtle)',
              backgroundColor: showSettings ? 'var(--accent-soft)' : 'var(--bg-elevated)',
              color: showSettings ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>API 设置</span>
          </button>
        )}
      </div>

      {showSettings && (
        <AiSettingsPanel
          config={config}
          onSave={(next) => setConfig(saveAiConfig(next))}
          onClear={() => setConfig(clearAiConfig())}
        />
      )}

      <div
        role="tablist"
        aria-label="AI 生成任务模式"
        className="grid grid-cols-2 gap-1.5 rounded-xl border p-1 sm:grid-cols-4"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-elevated)',
        }}
      >
        {AI_TASK_MODES.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setMode(item.id);
                setResult(null);
              }}
              className="rounded-lg px-2 py-1.5 text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        <label
          htmlFor={promptId}
          className="block text-xs font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          需求描述（{modeMeta.label}）
        </label>
        <textarea
          id={promptId}
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={modeMeta.placeholder}
          className="w-full rounded-xl border p-3 text-xs outline-none resize-y"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-code)',
            color: 'var(--text-primary)',
          }}
        />

        <div className="flex flex-wrap gap-1.5">
          {modeMeta.quickPrompts.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => handleQuickPrompt(sample)}
              className="rounded-md border px-2 py-1 text-[11px] cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              {sample}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGenerate()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
          style={{
            borderColor: 'var(--accent-solid-bg)',
            backgroundColor: 'var(--accent-solid-bg)',
            color: 'var(--accent-solid-fg)',
          }}
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>生成中...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              <span>立即生成 {modeMeta.shortLabel}</span>
            </>
          )}
        </button>
      </div>

      {result && (
        <section
          data-testid="ai-result-card"
          className="rounded-xl border p-3.5 space-y-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              <Bot className="h-3.5 w-3.5" />
              {result.source === 'online-byok'
                ? 'BYOK 在线结果'
                : '离线模板结果'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <CopyButton text={result.output} label="复制结果" />
              {result.targetToolId && onNavigateTool && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigateTool(result.targetToolId!, result.output)
                  }
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                  style={{
                    borderColor: 'var(--accent)',
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  <span>{result.targetToolLabel ?? '发送到工具'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {result.fallbackReason && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg p-2.5 text-xs"
              style={{
                backgroundColor: 'var(--bg-code)',
                color: 'var(--warning)',
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{result.fallbackReason}</span>
            </div>
          )}

          <pre
            data-testid="ai-result-output"
            className="overflow-x-auto rounded-lg border p-3 font-mono-code text-xs leading-relaxed whitespace-pre-wrap break-all m-0"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          >
            {result.output}
          </pre>

          <p
            className="text-xs leading-relaxed m-0"
            style={{ color: 'var(--text-secondary)' }}
          >
            {result.explanation}
          </p>
        </section>
      )}
    </div>
  );
}
