// Only ship the static site. Keep configuration, CI files and local copies out.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const html = fs.readFileSync('index.html','utf8');
const names = ['index.html','privacy.html','terms.html','thanks.html','trial.html','youtube.html','_redirects','site.css','site.js',
  'pricing.js','pixel.js','templates.json','mark.svg','logo.svg','icon96.png','apple-touch-icon.png'];
// Each Studio edit has a poster and a matching timeline strip.
const studio = {
  "afterglow-brand": "1af2bb8d292c14766f4e5aab6fb379a5e3e214d08b5386968ea80c99c3fa7921",
  "journal": "fb8f49621be42c58fd1cd1df0ed33548caf7252dad16d5afe41f6bcc4d56e2b7",
  "impact": "536e6a59b3ae6bc3df69194921a4195c88443ed3189661f55475e86916559ef4",
  "postcard": "f20fdea8bcb10b9d2ac28e0d24bc2dda1aaed16c978db713034b9de3caf87cfa",
  "studio": "971c92036c8a23469cb46cc0ec37165c408ec27807634350e22989dbeb126de9"
};
assert.deepEqual([...html.matchAll(/data-look="([^"]+)"/g)].map(m => m[1]), Object.keys(studio));
assert.match(html, /id="city"[^>]*src="media\/studio\/afterglow-brand\.mp4"/);
for (const [style, digest] of Object.entries(studio)) {
  const path = 'media/studio/'+style;
  assert.equal(createHash('sha256').update(fs.readFileSync(path+'.mp4')).digest('hex'),digest,path);
  names.push(path+'.mp4',path+'.jpg',path+'-strip.jpg');
}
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
// The landing page for the YouTube ad plays one silent preview and three of the Reels above.
const landing = fs.readFileSync('youtube.html','utf8'), preview = 'media/youtube/nyc-day-2';
assert.equal(createHash('sha256').update(fs.readFileSync(preview+'.mp4')).digest('hex'),'8ef1617acd186b28c6301b7693c21c42c3ec829e981c8ad9fec6bda9d47c94a1',preview);
names.push(preview+'.mp4',preview+'.jpg');
for (const [, file] of landing.matchAll(/(?:src|poster|href)="((?:media|fonts)\/[^"]+)"/g)) assert.ok(names.includes(file) || file.startsWith('fonts/'),file);
const landingIds = [...landing.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
assert.equal(landingIds.length, new Set(landingIds).size, 'Duplicate id in youtube.html');
assert.ok((landing.match(/data-trial-link/g)||[]).length >= 4 && !landing.includes('buy.polar.sh/polar'), 'youtube.html must take the trial link from pricing.js');
for (const name of fs.readdirSync('fonts')) {
  assert.match(name, /^[\w.-]+(?:\.woff2?|-LICENSE\.txt)$/i);
  names.push('fonts/'+name);
}
// Verify that every linked example is playable and that the demo has one of each control.
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
assert.equal(ids.length, new Set(ids).size, 'Duplicate HTML id');
for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(target), target);
for (const id of ['city','seek','track-look','screening','play-cut','checkout','activation']) {
  assert.ok(ids.includes(id), id);
}
for (const [, key] of html.matchAll(/data-(?:key|demo)="([^"]+)"/g)) {
  assert.ok(Object.hasOwn(videos, key+'.mp4'), key);
}
assert.equal((html.match(/data-demo=/g)||[]).length,3);
assert.equal((html.match(/class="reel"/g)||[]).length,Object.keys(videos).length);
assert.match(html,/https:\/\/buy\.polar\.sh\//);
assert.match(html,/id="activation"/);
// The trial must have its own checkout, or a "free" button would open the paid one.
const trial = fs.readFileSync('pricing.js','utf8').match(/belladitTrial = '([^']*)'/)[1];
if (trial) {
  assert.match(trial,/^https:\/\/buy\.polar\.sh\/polar_cl_\w+$/);
  assert.ok(!html.includes(trial),'Use the checkout link of the free trial product');
}
const catalog = JSON.parse(fs.readFileSync('templates.json'));
const categoryMenu = html.match(/id="category">([\s\S]*?)<\/select>/)[1];
const categories = new Set([...categoryMenu.matchAll(/<option value="([^"]+)"/g)].map(m => m[1]));
assert.equal(catalog.length, 3041);
assert.equal(new Set(catalog.map(row => row[0])).size, catalog.length, 'Duplicate template ID');
assert.equal(catalog.filter(row => row[9]?.since === '1.9.0').length, 2725);
assert.equal(catalog.filter(row => row[9]?.since === '1.10.0').length, 1);
const special = catalog[0];
assert.equal(special[0], 'afterglow');
assert.equal(special[3].length, 8);
assert.equal(special[4], 34.8);
// The website brand film is shorter than the full Afterglow template.
const filmSeconds = 16;
assert.ok(filmSeconds < special[4]);
assert.match(html, /id="runtime">00:16\.0</);
assert.equal(Number(html.match(/id="seek"[^>]*max="([\d.]+)"/)[1]), filmSeconds);
assert.equal(Number(html.match(/data-look="afterglow-brand"[^>]*data-seconds="([\d.]+)"/)[1]), filmSeconds);
assert.match(html, /Get BellaDit 2\.1\.0/);
assert.match(html, /class="edition" href="#episodes"><b>v2\.1\.0<\/b>/);
assert.doesNotMatch(html, /(?:Get (?:BellaDit|the)|Download the|new in BellaDit) (?:1\.|2\.0)/);
assert.deepEqual([...html.matchAll(/data-voice="(\w+)"/g)].map(m => m[1]), ['record','original','music']);
for (const [, id] of html.matchAll(/(?:aria-controls|data-copy)="([^"]+)"/g)) assert.ok(ids.includes(id),id);
for (const id of ['episodes','voice-prompt','voice-note','city-view','city-rush','city-park']) assert.ok(ids.includes(id),id);
// The storyboard stills are frames from the existing, approved Studio films.
for (const look of ['studio','impact','journal']) {
  const image = 'media/studio/episode-' + look + '.webp';
  assert.ok(html.includes('src="' + image + '"'), image);
  assert.equal(fs.readFileSync(image).toString('ascii',8,12), 'WEBP', image);
  names.push(image);
}
assert.doesNotMatch(html, /Preview only|1\.8\.1/);
for (const [id,title,group,shots,seconds,count,cue,refs,tags,info] of catalog) {
  assert.ok(id && title && categories.has(group) && shots.length, id);
  assert.ok(Array.isArray(tags) && Array.isArray(refs) && Array.isArray(cue), id);
  if (info) {
    assert.equal(info.since, id === special[0] ? '1.10.0' : '1.9.0');
    assert.ok(Array.isArray(shots) && seconds > 0 && count > 0, id);
    if (info.subject) assert.ok(info.format, id);
  }
  if (cue.length) assert.ok(shots.includes(cue[0]) && cue[1] >= 0 && cue[1] < seconds, id);
}
for (const file of names.filter(p => p.endsWith('.html'))) {
  assert.match(fs.readFileSync(file,'utf8'),/mailto:support@belladit\.com/);
}
for (const name of names) {
  assert.ok(fs.lstatSync(name).isFile() && fs.statSync(name).size>0,name);
  // Never sell BellaDit with Marvel's name. A template list exported from the app would bring it back.
  const words = /\.(html|css|js|json|svg)$/.test(name) ? name+fs.readFileSync(name,'utf8') : name;
  assert.ok(!/marvel/i.test(words),name+' uses the name Marvel');
  // Never offer voice cloning or AI voices. Polar, which sells BellaDit, does not allow voice cloning.
  const offer = words.replaceAll('cloneNode','').match(/\bclon(e|ed|es|ing)\b|eleven\s?labs|\bAI narrat\w+|\bvoice id\b/i);
  assert.ok(!offer,name+' mentions '+offer?.[0]);
  if (name.includes('/')) assert.ok(!fs.lstatSync(name.split('/')[0]).isSymbolicLink());
}
fs.mkdirSync('public');
for (const name of names) fs.cpSync(name, 'public/'+name);
console.log('Checked and staged',names.length,'files');
