import { useState } from 'react';
import { Eye, EyeOff, Lock, RotateCcw, Save } from 'lucide-react';
import type { AiProviderConfig } from './aiTypes';

interface AiSettingsPanelProps {
  config: AiProviderConfig;
  onSave: (next: AiProviderConfig) => void;
  onClear: () => void;
}

export function AiSettingsPanel({
  config,
  onSave,
  onClear,
}: AiSettingsPanelProps) {
  const [baseUrl, setBaseUrl] = useState(config.baseUrl);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [model, setModel] = useState(config.model);
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ baseUrl, apiKey, model });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleReset = () => {
    setBaseUrl('');
    setApiKey('');
    setModel('');
    onClear();
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="BYOK API 配置表单"
      className="rounded-xl border p-3.5 space-y-3 text-xs"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'var(--bg-elevated)',
      }}
    >
      <div
        className="flex items-start gap-2 rounded-lg p-2.5 leading-relaxed"
        style={{
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-secondary)',
        }}
      >
        <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
        <span>
          BYOK 隐私说明：Base URL、API Key 与模型名称仅存储在当前浏览器
          <code className="mx-1 font-mono-code">localStorage</code>
          ，不经过任何第三方中转。留空时 100% 使用本地离线模板引擎。
        </span>
      </div>

      <div className="space-y-1">
        <label htmlFor="df-ai-base-url" className="block font-medium">
          Base URL（OpenAI 兼容接口）
        </label>
        <input
          id="df-ai-base-url"
          type="url"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="https://api.openai.com/v1"
          spellCheck={false}
          className="w-full rounded-lg border px-2.5 py-1.5 font-mono-code outline-none"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-code)',
            color: 'var(--text-primary)',
          }}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="df-ai-api-key" className="block font-medium">
          API Key（仅存本地）
        </label>
        <div className="flex items-center gap-1.5">
          <input
            id="df-ai-api-key"
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sk-..."
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border px-2.5 py-1.5 font-mono-code outline-none"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-code)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="button"
            onClick={() => setShowKey((prev) => !prev)}
            aria-label={showKey ? '隐藏 API Key' : '显示 API Key'}
            className="rounded-lg border p-1.5 cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="df-ai-model" className="block font-medium">
          模型名称（Model）
        </label>
        <input
          id="df-ai-model"
          type="text"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="gpt-4o-mini / deepseek-chat / qwen-plus"
          spellCheck={false}
          className="w-full rounded-lg border px-2.5 py-1.5 font-mono-code outline-none"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-code)',
            color: 'var(--text-primary)',
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-secondary)',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>清除配置</span>
        </button>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium cursor-pointer"
          style={{
            borderColor: 'var(--accent)',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent)',
          }}
        >
          <Save className="h-3.5 w-3.5" />
          <span>{savedNotice ? '已保存到本地' : '保存配置'}</span>
        </button>
      </div>
    </form>
  );
}
