// Only ship the static site. Keep configuration, CI files and local copies out.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html = fs.readFileSync('index.html','utf8');
const names = ['index.html','privacy.html','thanks.html','_redirects','site.css','site.js',
  'pixel.js','templates.json','mark.svg','logo.svg','icon96.png','apple-touch-icon.png'];
for (const dir of ['fonts','media']) {
  for (const file of fs.readdirSync(dir)) {
    assert.match(file, /^[\w.-]+\.(mp4|jpg|woff2?|webp|png|txt)$/i);
    names.push(dir+'/'+file);
  }
}
assert.equal(names.filter(p => p.endsWith('.mp4')).length,8);
assert.equal((html.match(/<video\b/g)||[]).length >= 3,true);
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
