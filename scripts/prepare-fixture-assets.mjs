import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

// Reversible, local derivatives of the supplied concept sheets. Never launch media.
const require = createRequire(import.meta.url);
const nextPackage = require.resolve('next/package.json', { paths: [resolve('apps/web')] });
const sharp = require(require.resolve('sharp', { paths: [dirname(nextPackage)] }));
const destination = resolve('apps/web/public/fixtures');
await mkdir(destination, { recursive: true });
await mkdir(resolve('apps/web/public/brand'), { recursive: true });
await copyFile('ALVA_Logotipo_Vetorial.svg', 'apps/web/public/brand/alva.svg');

const sources = [
  'Golden-hour tropical fashion on Praia do Rosa.png',
  'Brazilian resortwear and jewelry collection.png',
  'Brazilian Coastal Boutique Summer Collection.png',
];
const outputs = [];
for (const width of [768, 1536]) {
  const name = `campaign-${width}.webp`;
  await sharp(sources[0]).resize({ width }).webp({ quality: 84 }).toFile(resolve(destination, name));
  outputs.push({ file: name, source: sources[0], width });
}
const cells = [
  ['biquini-solar', 1, 0, 0, 512], ['kimono-mare', 1, 512, 0, 512],
  ['anel-onda', 1, 1024, 0, 512], ['biquini-mata', 1, 0, 512, 512],
  ['conjunto-aurora', 1, 512, 512, 512], ['argolas-lua', 1, 1024, 512, 512],
  ['bolsa-raiz', 2, 0, 0, 627], ['lenco-sol-mar', 2, 627, 0, 627],
  ['chapeu-brisa', 2, 0, 627, 627], ['store-concept', 2, 627, 627, 627],
];
for (const [slug, sourceIndex, left, top, size] of cells) {
  const width = slug === 'store-concept' ? 627 : 512;
  await sharp(sources[sourceIndex]).extract({ left, top, width: size, height: size })
    .resize({ width }).webp({ quality: 84 }).toFile(resolve(destination, `${slug}.webp`));
  outputs.push({ file: `${slug}.webp`, source: sources[sourceIndex], crop: { left, top, size }, width });
}
const originals = await Promise.all(sources.map(async file => ({
  file, sha256: createHash('sha256').update(await readFile(file)).digest('hex'),
})));
await writeFile(resolve(destination, 'provenance.json'), `${JSON.stringify({
  usage: 'Demonstração somente. Mídia conceitual ilustrativa; não comprova mercadorias ou propriedade reais. Direitos de lançamento pendentes (O07/O10).',
  originals, outputs,
}, null, 2)}\n`);
console.info(`Prepared ${outputs.length} local fixture derivatives and copied the unchanged official SVG.`);
