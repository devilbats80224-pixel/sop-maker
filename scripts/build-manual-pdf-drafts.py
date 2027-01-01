"""Build target-only current source references from independently accepted public relations.
No PDF reading, no OCR, no raw source prose or image output."""
import argparse,collections,hashlib,json,math
from pathlib import Path
ap=argparse.ArgumentParser()
for name in ['source-index','knowledge','baseline','pack','associations','literal-pins','output']:
 ap.add_argument('--'+name,type=Path,required=True)
a=ap.parse_args()
read=lambda p:json.loads(p.read_bytes())
H=lambda s:hashlib.sha256(s.encode() if isinstance(s,str) else s).hexdigest()
J=lambda s:json.dumps(s,ensure_ascii=False,separators=(',',':'))
index=read(a.source_index)['sourceIndex']['docs']; knowledge=read(a.knowledge);plan=read(a.baseline);pack={d['id']:d for d in read(a.pack)};association=read(a.associations)
assert association['ledgerSHA']==knowledge['ledgerSHA']
assert len(index)==len(pack)==len(plan['documents'])==51
plan_docs={d['id']:d for d in plan['documents']}
pairs=collections.defaultdict(set); proof={}
for r in association['pairs']:
 assert H(r['translation'])==r['targetSHA']
 for o in r['origins']:
  if o['kind']=='body':
   key=(o['edition'],o['page'],r['sourceSHA']);pairs[key].add(r['targetSHA']);proof[(*key,r['targetSHA'])]=o['evidenceSHA']
concepts={(r['sourceId'],r['page'],r['sourceSHA256'],r['translationSHA256']):r for r in knowledge['rows']}
literals=read(a.literal_pins);assert literals['schema']=='exact-existing-printed-literal-policy-v1' and literals['packSHA']==H(a.pack.read_bytes());literal={(r['edition'],r['page'],r['sourceSHA']):r['role'] for r in literals['pins']}
targets={};docs=[];counts=collections.Counter()
def rect(unit,view):
 # PDF.js native extraction coordinates are original PDF units. Normalize
 # using exact stored affine source page transform, not painted target pixels.
 m=view['transform']; w,h=view['width'],view['height']; boxes=[]
 if len(m)!=6 or not all(math.isfinite(n) for n in [*m,w,h]) or w<=0 or h<=0:return
 for b in unit['boxes']:
  if b.get('noOverlay'):return
  x,y,bw,bh=(b[k] for k in ['x','y','w','h'])
  if not all(math.isfinite(n) for n in [x,y,bw,bh]) or bw<=0 or bh<=0:return
  for u,v in [(x,y),(x+bw,y),(x,y+bh),(x+bw,y+bh)]:boxes.append(((m[0]*u+m[2]*v+m[4])/w,(m[1]*u+m[3]*v+m[5])/h))
 if not boxes:return
 l,t=min(q[0] for q in boxes),min(q[1] for q in boxes);r,b=max(q[0] for q in boxes),max(q[1] for q in boxes)
 if 0<=l<r<=1 and 0<=t<b<=1:return [l,t,r-l,b-t]
for d in index:
 id=d['sourceId']; edition=d['sourceSHA']; arc=pack[id];planned=plan_docs[id]
 assert edition==arc['rawSHA']==planned['sha'] and d['sourceBytes']==arc['rawBytes'] and d['pageCount']==arc['pages']==planned['documentPages']
 eps={p['page']:p for p in planned['selectedEvidence']};pages=[]
 for p in d['pages']:
  n=p['page']; b=arc['body'][n-1];native=arc['nativeSkeleton'][n-1];units=[u['orig'] for u in native['units']]
  shape=H(J(units))==p['nativeSourceSHA']
  baseline=collections.Counter(tuple(r) for r in eps.get(n,{}).get('bodyMembers',[]))
  step_pins={st['sourceSHA']:st for st in p['steps'] if shape and st['ordinal']<len(units) and H(units[st['ordinal']])==st['sourceSHA'] and units.count(units[st['ordinal']])==1}
  rows=[];held=0
  for i,(s,z) in enumerate(zip(b['lines'],b['result'])):
   sh,zh=H(s),H(z);key=(edition,n,sh);concept=(id,n,sh,zh)
   old=baseline[(sh,zh)]>0;baseline[(sh,zh)]-=1
   pe=eps.get(n,{})
   exactEvidence=pe.get('bodyTargetSHA'); route=None;evidence=None
   if s and z and old:
    if pairs[key]=={zh}:route='accepted-page-association';evidence=proof[(*key,zh)]
    elif not pairs[key] and s==z and key in literal:route='accepted-printed-literal';evidence=exactEvidence
    elif not pairs[key] and s!=z:
     # Existing complete accepted page proof, not a generic glossary relation.
     # Exact same current per-page source+target and occurrence count; no
     # conflicting reviewed relation. Absence from the shared index is not failure.
     route='accepted-page-source-target';evidence=concepts.get(concept,{}).get('evidenceSHA',exactEvidence)
   ok=bool(route and isinstance(evidence,str) and len(evidence)==64)

   # Same exact concept/source occurrence remains mandatory where the source
   # had an explicit verified concept, not a generic glossary extrapolation.
   if not ok:
    held+=1;counts['baselineConflict' if not old else 'unapprovedLiteral' if s==z else 'ambiguousTarget']+=1;continue
   targets[zh]=z;counts[route]+=1
   row={'ordinal':i,'sourceSHA':sh,'targetSHA':zh,'evidenceSHA':evidence,'route':route}
   if (id,n,sh,zh) in concepts:
    row['conceptRoles']=list(dict.fromkeys(q['kind'] for q in concepts[concept]['roles']));counts['concept']+=1
   if shape and units.count(s)==1:
    own=next((q for q in reversed(p['steps']) if q['ordinal']<=units.index(s)),None)
    if own and own['sourceSHA'] in step_pins:row['stepOwner']=own['number']
    if any(q['sourceSHA']==sh for q in p['captions']):row['caption']=True

   if sh in step_pins and b['lines'].count(s)==1:
    st=step_pins[sh];r=rect(native['units'][st['ordinal']],native['view'])
    if r is not None:row['step']=st['number'];row['rect']=r;counts['markedSteps']+=1
   rows.append(row)
  # Missing and changed source members remain explicit gaps; no invented
  # action, no previous picture/output, no operation/learning authority.
  pages.append({'page':n,'nativeSourceSHA':p['nativeSourceSHA'],'sourceCount':len(b['lines']),'heldCount':held,'sourceGeometryBound':shape,'view':[native['view']['width'],native['view']['height'],native['view']['rotation']],'rows':rows})
  counts['pages']+=1;counts['rows']+=len(rows);counts['held']+=held;counts['pagesWithRows']+=bool(rows)
 docs.append({'id':id,'sourceSHA':edition,'bytes':d['sourceBytes'],'pages':pages})
out={'schema':'manual-pdf-source-draft-v1','operationAuthority':False,'automaticStore':False,'ledgerSHA':knowledge['ledgerSHA'],'sourceIndexSHA':H(a.source_index.read_bytes()),'knowledgeSHA':H(a.knowledge.read_bytes()),'associationSHA':H(a.associations.read_bytes()),'baselineSHA':H(a.baseline.read_bytes()),'literalPinsSHA':H(a.literal_pins.read_bytes()),'targets':targets,'documents':docs}
a.output.write_text(J(out)+'\n')
print(dict(counts),len(targets),'unique targets',H(a.output.read_bytes()))
