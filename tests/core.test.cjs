const test=require('node:test'); const assert=require('node:assert/strict');
const k=require('../.build/knowledge-engine/src'); const m=require('../.build/media-engine/src');
const context={exploredPassageIds:['gita:traditional:2.47'],preferredLanguage:'en',exploredConceptIds:[]};
test('find exact citation',()=>assert.equal(k.search('BG 2.47')[0].id,'gita:traditional:2.47'));
test('find concept and related passages',()=>{assert.ok(k.search('equanimity').some(p=>p.verse===48));assert.ok(k.relatedPassages('gita:traditional:2.47').some(p=>p.verse===48));});
test('empty and unknown questions do not invent evidence',()=>{assert.deepEqual(k.search(''),[]);assert.equal(k.evidencePacket('zxqvbl',context).status,'insufficient_evidence');});
test('citations limited to retrieved evidence',()=>{const p=k.evidencePacket('BG 2.47',context);assert.ok(k.citationsAllowed(['gita:traditional:2.47'],p));assert.ok(!k.citationsAllowed(['gita:traditional:99.99'],p));});
test('learning history only',()=>{const p=k.evidencePacket('BG 2.47',context);assert.ok(p.evidence[0].previouslyExplored);assert.ok(!('journal' in p));});
test('reject spoofed and unsafe media links',()=>{for(const u of ['http://zoom.us/j/123','https://zoom.us.evil.example/j/123','https://evil.example/j/123','https://a@zoom.us/j/123'])assert.equal(m.validateMediaUrl(u,'zoom'),null);assert.ok(m.validateMediaUrl('https://us02web.zoom.us/j/123','zoom'));assert.ok(m.validateMediaUrl('https://youtu.be/abcdefghijk?t=30','youtube'));assert.equal(m.validateMediaUrl('https://youtube.com.evil.example/watch?v=abcdefghijk','youtube'),null);});
