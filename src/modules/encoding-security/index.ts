import { Binary, Fingerprint, Hash, KeyRound } from 'lucide-react';
import type { ToolPlugin } from '../../core';
import { Base64UrlTool } from './Base64UrlTool';
import { detectBase64OrUrlClipboard } from './base64UrlEngine';
import { HashGenerator } from './HashGenerator';
import { detectHashClipboard } from './hashEngine';
import { IdGenerator } from './IdGenerator';
import { detectIdClipboard } from './idEngine';
import { JwtInspector } from './JwtInspector';
import { detectJwtClipboard } from './jwtEngine';

export const jwtInspectorPlugin: ToolPlugin = {
  id: 'jwt-inspector',
  name: 'JWT 解析器',
  shortName: 'JWT 解析',
  description: '解析 JWT Header / Payload / Signature，检查 exp/nbf/iat 时效与过期状态',
  category: 'encoding',
  icon: KeyRound,
  keywords: ['jwt', 'token', 'bearer', 'auth', 'decode', 'header', 'payload', 'exp'],
  detect: detectJwtClipboard,
  component: JwtInspector,
};

export const base64UrlPlugin: ToolPlugin = {
  id: 'base64-url',
  name: 'Base64 / URL 编解码',
  shortName: 'Base64 / URL',
  description: 'UTF-8 安全 Base64（标准与 URL-safe）编解码，URL 百分号转义与 Query 参数拆解',
  category: 'encoding',
  icon: Binary,
  keywords: ['base64', 'base64url', 'url', 'encode', 'decode', 'query', 'percent', 'utf8'],
  detect: detectBase64OrUrlClipboard,
  component: Base64UrlTool,
};

export const hashGeneratorPlugin: ToolPlugin = {
  id: 'hash-generator',
  name: 'Hash & HMAC 摘要',
  shortName: 'Hash / HMAC',
  description: '基于 Web Crypto API 计算 SHA-1/256/384/512 与 HMAC-SHA256，支持 Hex/Base64 与对比校验',
  category: 'encoding',
  icon: Hash,
  keywords: ['hash', 'sha1', 'sha256', 'sha384', 'sha512', 'hmac', 'digest', 'checksum', 'crypto'],
  detect: detectHashClipboard,
  component: HashGenerator,
};

export const idGeneratorPlugin: ToolPlugin = {
  id: 'id-generator',
  name: 'UUID / ULID 生成器',
  shortName: 'UUID / ULID',
  description: '批量生成 UUID v4、时间戳单调递增 UUID v7 与 26 位 ULID，支持大小写与连字符格式',
  category: 'encoding',
  icon: Fingerprint,
  keywords: ['uuid', 'uuidv4', 'uuidv7', 'ulid', 'guid', 'id', 'generator', 'batch'],
  detect: detectIdClipboard,
  component: IdGenerator,
};

export const encodingSecurityPlugins: readonly ToolPlugin[] = [
  jwtInspectorPlugin,
  base64UrlPlugin,
  hashGeneratorPlugin,
  idGeneratorPlugin,
];
