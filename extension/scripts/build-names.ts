import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { packName } from '../src/core/names';
import { transformJmnedict } from '../src/data/transform';

const JMNEDICT_RAW = 'data/raw/jmnedict-all.json';

if (!existsSync(JMNEDICT_RAW)) {
  console.error(`Missing ${JMNEDICT_RAW}: see the README to download it`);
  process.exit(1);
}

mkdirSync('public/dict', { recursive: true });
const raw = JSON.parse(readFileSync(JMNEDICT_RAW, 'utf8'));
const names = transformJmnedict(raw.words);
writeFileSync('public/dict/names.min.json', JSON.stringify(names.map(packName)));
console.log(`names.min.json: ${names.length} names (JMnedict ${raw.version}, ${raw.dictDate})`);
