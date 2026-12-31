import { readFile } from 'node:fs/promises';

// Internal build input. Paths are relative to src/, independent of process.cwd().
export async function loadLocalContent(root = new URL('../../', import.meta.url)) {
  async function read(file) {
    const url = new URL(file + '.json', root);
    try {
      return JSON.parse(await readFile(url, 'utf8'));
    } catch (cause) {
      const reason = cause instanceof SyntaxError ? 'Malformed JSON' : cause.code ?? 'Read failed';
      throw new Error(reason + ' in ' + url.pathname, { cause });
    }
  }

  const entities = {};
  for (const name of ['pages','services','packages','products','projects','blog/posts','blog/categories']) {
    entities[name.split('/').at(-1)] = await read('content/local/' + name);
  }
  return {
    entities,
    settings: await read('content/local/settings'),
    redirects: await read('content/local/redirects'),
    ui: { ar: await read('i18n/ui/ar'), en: await read('i18n/ui/en') },
  };
}
