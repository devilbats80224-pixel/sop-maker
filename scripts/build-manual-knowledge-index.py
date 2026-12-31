import argparse,json,hashlib,tarfile,re
from pathlib import Path
ap=argparse.ArgumentParser(description="Extract candidate concept links from a reviewed source ledger and retained public manual audits (no OCR).")
ap.add_argument('--audit-root',type=Path,required=True);ap.add_argument('--ledger',type=Path,required=True);ap.add_argument('--source-index',type=Path,required=True);ap.add_argument('--result-pack',type=Path,required=True);ap.add_argument('--lexicon-json',type=Path,required=True);ap.add_argument('--manifest',type=Path,required=True);ap.add_argument('--output',type=Path,required=True);ap.add_argument('--private-receipt',type=Path);args=ap.parse_args()
T=args.audit_root;L=args.ledger;ledger=json.loads(L.read_bytes());index=json.loads(args.source_index.read_bytes());pack=json.loads(args.result_pack.read_bytes());lex=json.loads(args.lexicon_json.read_bytes());manifest=json.loads(args.manifest.read_bytes());H=lambda x:hashlib.sha256(x if isinstance(x,bytes) else x.encode()).hexdigest(); src={(d['sourceId'],p['page']):(d,p) for d in index['sourceIndex']['docs'] for p in d['pages']}; accepted={(r['document'],r['page']):r for r in ledger['rows'] if r['status'] in ['active-independent-accepted','historical-complete-archive-verified-reusable']}; orig={d['id']:d for d in pack}; sources={d['id']:d for d in manifest['rows']}; audits={}
def consider(raw,name):
 try:
  a=json.loads(raw); k=(a.get('sourceId'),a.get('page')); r=accepted.get(k)
  if not r or a['edition']!=r['sourceSHA256']:return
  e=a['evidence']
  if not e['rendered'] or e['partial'] or any(e[x] for x in ['bodyTranslationMissing','bodyUnresolved','imageUnresolved','bodyPlacementMissing','bodyReadingHeld','imageReadingHeld','imagePlacementMissing','holds','imageReviewHeld']):return
  audits[k]=(a,H(raw),name)
 except (KeyError,TypeError,ValueError):return
for f in sorted(T.glob('*.tar'),key=lambda f:f.stat().st_mtime):
 with tarfile.open(f) as t:
  for m in t:
   if m.isfile() and re.search(r'/[^/]+-\d+-[a-f0-9]+\.json$',m.name) and m.size<5000000:consider(t.extractfile(m).read(),f.name+':'+m.name)
for p in sorted(T.glob('results-*/pages/*.json'),key=lambda p:p.stat().st_mtime):consider(p.read_bytes(),str(p.relative_to(T)))
roles=[('operation','wipe','擦拭'),('operation','scrub','刷洗'),('operation','clean','清潔'),('operation','remove','移除'),('operation','install','安裝'),('operation','rinse','沖洗'),('operation','measure','量測'),('operation','inspect','檢查'),('operation','select','選擇'),('operation','click','點選'),('operation','press','按'),('operation','open','開啟'),('operation','close','關閉'),('operation','enter','輸入'),('operation','verify','確認'),('operation','repeat','重複'),('purpose','objective','目的'),('purpose','in order to','以便'),('condition','when','當'),('condition','before','前'),('condition','after','後'),('result','recovery time','復機時間'),('result','after cleaning','清潔後'),('result','cleaned','清潔後')]
terms=[]
for i,q in enumerate(lex['groups']):
 s=q['source'].lower(); z=q['target']; 
 if len(s)>2 and len(z)>1 and len(s)<100 and len(z)<100: terms.append((i,re.compile(r'(?<![a-z0-9])'+re.escape(s)+r'(?![a-z0-9])',re.I),z))
rows=[]; private=[]
for (id,pn),(a,asha,path) in sorted(audits.items()):
 d,p=src[id,pn]; o=orig[id]; units=[u['orig'] for u in o['nativeSkeleton'][pn-1]['units']]
 if H(json.dumps(units,ensure_ascii=False,separators=(',',':')))!=p['nativeSourceSHA'] or o['rawSHA']!=d['sourceSHA'] or o['captureSHA']!=d['sourceCaptureSHA']:continue
 b=a['body']; seen={}
 for i,s in enumerate(b['lines']):seen.setdefault(s,[]).append(i)
 for ordinal,s in enumerate(units):
  where=seen.get(s,[])
  if len(where)!=1:continue
  i=where[0]; z=b['result'][i]
  if not z or b['unresolved'][i]:continue
  evidence=[(kind,label) for kind,pattern,label in roles if re.search(r'(?<![a-z])'+re.escape(pattern)+r'(?:s|ed|ing)?(?![a-z])',s,re.I) and label in z]
  match=[j for j,r,tr in terms if r.search(s) and tr in z]
  step=next((x['number'] for x in reversed(p['steps']) if x['ordinal']<=ordinal),None)
  if not evidence and not match:continue
  # Each row is a list of observed co-occurring concepts, never a synthesized instruction.
  rows.append({'sourceId':id,'sourceSHA':d['sourceSHA'],'page':pn,'ordinal':ordinal,'sourceSHA256':H(s),'translationSHA256':H(z),'auditSHA':asha,'step':step,'roles':[{'kind':k,'label':v} for k,v in dict.fromkeys(evidence)],'termIds':match,'confidence':'verified-source-concept-only','operationAuthority':False})
  private.append({'sourceId':id,'page':pn,'ordinal':ordinal,'source':s,'translation':z,'audit':path})
out={'schema':'sop-manual-knowledge-index-v1','ledgerSHA':H(L.read_bytes()),'lexiconGroupSHA':lex['groupsSHA256'],'sourceCount':51,'acceptedPageCount':len(accepted),'recoveredAuditedPageCount':len(audits),'documents':[{'id':d['id'],'sourceSHA':d['sha256'],'sourceUrl':d['sourceUrl'],'pageCount':d['pages']} for d in manifest['rows']],'rows':rows,'operationAuthority':False}
args.output.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
if args.private_receipt: args.private_receipt.write_text(json.dumps(private,ensure_ascii=False,separators=(',',':')))
print('accepted',len(accepted),'audits',len(audits),'concept rows',len(rows),'source docs',len({r['sourceId'] for r in rows}),'pages',len({(r['sourceId'],r['page']) for r in rows}),'role rows',sum(bool(r['roles']) for r in rows),'term associations',sum(len(r['termIds']) for r in rows))
