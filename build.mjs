import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as esbuild from 'esbuild-wasm';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = process.env.BUILD_OUTPUT ? path.resolve(process.env.BUILD_OUTPUT) : path.join(root, 'dist');
const publicFiles = { recursive:true, filter:source=>!/(?: \d+\.[^.]+$|\.DS_Store$)/.test(source) };
await esbuild.initialize();
await rm(output, { recursive: true, force: true });
await mkdir(path.join(output, 'assets'), { recursive: true });
await esbuild.build({
  entryPoints: ['main', 'universe'].map(name => path.join(root, 'src', name + '.js')),
  outdir: path.join(output, 'assets'),
  entryNames: '[name]',
  bundle: true,
  splitting: true,
  chunkNames: 'chunks/[name]-[hash]',
  minify: true,
  format: 'esm',
  target: ['es2020'],
  loader: { '.css': 'css' },
  legalComments: 'none',
});
await cp(path.join(root, 'index.html'), path.join(output, 'index.html'));
await cp(path.join(root, 'astronomy-demo.html'), path.join(output, 'astronomy-demo.html'));
await cp(path.join(root, "public/astronomy"), path.join(output, "astronomy"), publicFiles);
await cp(path.join(root, 'public/python-concepts-mark.svg'), path.join(output, 'assets/python-concepts-mark.svg'));
await cp(path.join(root, 'public/anon-chat-mark.svg'), path.join(output, 'assets/anon-chat-mark.svg'));
await cp(path.join(root, 'public/anon-chat'), path.join(output, 'anon-chat'), publicFiles);
await cp(path.join(root, 'public/portfolio'), path.join(output, 'portfolio'), publicFiles);
console.log('Built static site in dist/.');
