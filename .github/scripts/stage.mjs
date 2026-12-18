// Only ship the static site. Keep configuration, CI files and local copies out.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const html = fs.readFileSync('index.html','utf8');
const names = ['index.html','privacy.html','thanks.html','_redirects','site.css','site.js',
  'pixel.js','templates.json','mark.svg','logo.svg','icon96.png','apple-touch-icon.png'];
// These title layers were rendered by the released Mac app using the public New York demo.
for (const title of ['cinema','journal','impact','postcard','studio']) {
  assert.ok(html.includes('data-look="'+title+'"'));
  names.push('media/titles/'+title+'.png');
}
names.push('media/titles/cuts.jpg');
// Publish only the approved video set. A replacement under the same
// filename must also be explicitly reviewed in the deployment manifest.
const videos = {
  "boston.mp4": "89ef969bdcc3f4ee2c7b18c37554e93badb16809b76acb04023d8fe23ce8ee2d",
  "chicago.mp4": "c7dd7b655250555be2875b75c3a5f1811d5b480586ea413fb824380c246b415e",
  "cinematic.mp4": "7190de64647e5d5ee4379d595aa89ba2fab90b7a198223737f4697756627ada0",
  "hyperlapse.mp4": "62476f79cbe5c71d7f2d898d2c9420afa6062840cb8fec725f750544c7f237f6",
  "oneday.mp4": "275fc9eadcdd3de8f59dcaa09e76184fa61746ee83b4d5544f5ecb10978d919d",
  "panels.mp4": "4c422e82ba52d016a83de6ba4b42ef83b20bba476e34277fed61bf1771a372b3",
  "tiny.mp4": "54cd712fa17015cb38893ed2915867198d665546f7ead5735f75608834816bcb",
  "welcome.mp4": "fce1cadd29d813d918a4bbefb033d46641997c7444683c1d19c2ec26da0fba92"
};
for (const [name, digest] of Object.entries(videos)) {
  const path='media/'+name;
  assert.equal(createHash('sha256').update(fs.readFileSync(path)).digest('hex'),digest,path);
  names.push(path,path.replace(/\.mp4$/,'.jpg'));
}
for (const name of fs.readdirSync('fonts')) {
  assert.match(name, /^[\w.-]+(?:\.woff2?|-LICENSE\.txt)$/i);
  names.push('fonts/'+name);
}
// Verify that every linked example is playable and that the demo has one of each control.
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
assert.equal(ids.length, new Set(ids).size, 'Duplicate HTML id');
for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(target), target);
for (const id of ['city','seek','type-layer','screening','play-cut','checkout','activation']) {
  assert.ok(ids.includes(id), id);
}
for (const [, key] of html.matchAll(/data-(?:key|demo)="([^"]+)"/g)) {
  assert.ok(Object.hasOwn(videos, key+'.mp4'), key);
}
assert.equal((html.match(/data-demo=/g)||[]).length,3);
assert.equal((html.match(/class="reel"/g)||[]).length,Object.keys(videos).length);
assert.match(html,/https:\/\/buy\.polar\.sh\//);
assert.match(html,/id="activation"/);
assert.ok(JSON.parse(fs.readFileSync('templates.json')).length>=315);
for (const file of names.filter(p => p.endsWith('.html'))) {
  assert.match(fs.readFileSync(file,'utf8'),/mailto:support@belladit\.com/);
}
for (const name of names) {
  assert.ok(fs.lstatSync(name).isFile() && fs.statSync(name).size>0,name);
  if (name.includes('/')) assert.ok(!fs.lstatSync(name.split('/')[0]).isSymbolicLink());
}
fs.mkdirSync('public');
for (const name of names) fs.cpSync(name, 'public/'+name);
console.log('Checked and staged',names.length,'files');
