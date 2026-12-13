import type { Concept, Passage, LearningContext } from '../../shared-types/src';
export const concepts: readonly Concept[] = [
  {id:'concept:karma',label:'Karma Yoga',aliases:['action','work','duty','karma']},
  {id:'concept:samatva',label:'Samatva',aliases:['equanimity','balance','success','failure']},
  {id:'concept:asakti',label:'Non-attachment',aliases:['attachment','detachment','outcome','results','fruit']},
  {id:'concept:abhyasa',label:'Abhyāsa',aliases:['practice','mind','discipline']},
];
// Ancient Sanskrit excerpts and newly authored study glosses only. No upstream content imported.
const provenance = {source:'Bhagavad Gita, traditional chapter/verse references (prototype transcription)',version:'demo-1',evidenceKind:'scripture',rights:'pending'} as const;
const glossProvenance = {source:'Satsang prototype: newly authored brief study gloss; not a published translation',version:'demo-1',evidenceKind:'editorial_gloss',rights:'pending'} as const;
export const passages: readonly Passage[] = [
  {id:'gita:traditional:2.47',chapter:2,verse:47,citation:'BG 2.47',sanskrit:'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि ॥',gloss:'Your claim is to action, not to its fruits; do not make the fruits your motive, nor become attached to inaction.',conceptIds:['concept:karma','concept:asakti'],provenance,glossProvenance},
  {id:'gita:traditional:2.48',chapter:2,verse:48,citation:'BG 2.48',sanskrit:'योगस्थः कुरु कर्माणि सङ्गं त्यक्त्वा धनञ्जय ।\nसिद्ध्यसिद्ध्योः समो भूत्वा समत्वं योग उच्यते ॥',gloss:'Act while established in yoga, relinquishing attachment and remaining even in success and failure; such evenness is called yoga.',conceptIds:['concept:karma','concept:samatva','concept:asakti'],provenance,glossProvenance},
  {id:'gita:traditional:6.35',chapter:6,verse:35,citation:'BG 6.35',sanskrit:'असंशयं महाबाहो मनो दुर्निग्रहं चलम् ।\nअभ्यासेन तु कौन्तेय वैराग्येण च गृह्यते ॥',gloss:'The restless mind is difficult to restrain, yet practice and dispassion are named as means of restraint.',conceptIds:['concept:abhyasa','concept:asakti'],provenance,glossProvenance},
];
const normalize = (s:string) => s.normalize('NFC').toLowerCase().trim();
export function getPassage(id:string) { return passages.find(p=>p.id===id); }
export function relatedPassages(id:string) { const p=getPassage(id); return p ? passages.filter(x=>x.id!==id && x.conceptIds.some(c=>p.conceptIds.includes(c))) : []; }
export function search(query:string): Passage[] {
 const q=normalize(query); if(!q) return [];
 const words=q.split(/\s+/).filter(w=>w.length>1);
 const matched=concepts.filter(c=>[c.label,...c.aliases].some(a=>{const n=normalize(a);return q.includes(n)||words.includes(n)})).map(c=>c.id);
 return passages.map(p=>{const t=normalize(`${p.citation} ${p.sanskrit} ${p.gloss}`); return {p,score:(t.includes(q)?10:0)+words.filter(w=>t.includes(w)).length+p.conceptIds.filter(c=>matched.includes(c)).length*3}}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.p);
}
export function evidencePacket(query:string, learning: LearningContext) {
 const found=search(query); const evidence=found.map(p=>({id:p.id,citation:p.citation,sanskrit:p.sanskrit,gloss:p.gloss,provenance:p.provenance,glossProvenance:p.glossProvenance,previouslyExplored:learning.exploredPassageIds.includes(p.id)}));
 return {status:evidence.length?'supported':'insufficient_evidence', evidence, prompt: evidence.length?'Compare the cited passages. What questions arise from the wording?':null} as const;
}
export function citationsAllowed(ids:readonly string[], packet:ReturnType<typeof evidencePacket>) { return ids.every(id=>packet.evidence.some(e=>e.id===id)); }
