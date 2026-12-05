// QA 的依赖可以装在项目里，也可以沿用已有的共享工具缓存。
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const paths = [fileURLToPath(new URL('../', import.meta.url)), path.join(homedir(), '.cache/livebook-tools'), '/tmp/lbshot'];
export const requireTool = (name) => {
  try {
    return require(require.resolve(name, { paths }));
  } catch (err) {
    if (err?.code === 'MODULE_NOT_FOUND') {
      throw new Error(`缺少可选 QA 工具依赖 "${name}"。请将其安装到 ~/.cache/livebook-tools 或使用 npm install --no-save ${name} 后重试。`);
    }
    throw err;
  }
};
