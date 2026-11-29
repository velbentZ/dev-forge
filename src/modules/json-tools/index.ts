import { Braces } from 'lucide-react';
import type { ToolPlugin } from '../../core';
import { JsonWorkbenchComponent } from './Component';
import { detectJsonClipboard } from './engine';

export const jsonWorkbenchPlugin: ToolPlugin = {
  id: 'json-workbench',
  name: 'JSON 工作台',
  shortName: 'JSON 工作台',
  description: '格式化、压缩、键排序、语法错误定位、左右结构化 Diff 与 JSONPath 查询',
  category: 'json',
  icon: Braces,
  keywords: [
    'json',
    'format',
    'prettify',
    'minify',
    'sort',
    'validate',
    'diff',
    'compare',
    'jsonpath',
    'query',
  ],
  detect: detectJsonClipboard,
  component: JsonWorkbenchComponent,
};

export { JsonWorkbenchComponent };
