"""Build target-only current source references from independently accepted public relations.
No PDF reading, no OCR, no raw source prose or image output."""
import argparse,collections,hashlib,json,math,re
from pathlib import Path
ap=argparse.ArgumentParser()
for name in ['source-index','knowledge','baseline','pack','associations','literal-pins','output']:
 ap.add_argument('--'+name,type=Path,required=True)
ap.add_argument('--prior-reviewed-ui',type=Path)
ap.add_argument('--prior-reviewed-roles',type=Path)
a=ap.parse_args()
read=lambda p:json.loads(p.read_bytes())
H=lambda s:hashlib.sha256(s.encode() if isinstance(s,str) else s).hexdigest()
J=lambda s:json.dumps(s,ensure_ascii=False,separators=(',',':'))
sourceIndex=read(a.source_index);index=sourceIndex['sourceIndex']['docs']; knowledge=read(a.knowledge);plan=read(a.baseline);pack={d['id']:d for d in read(a.pack)};association=read(a.associations)
assert association['ledgerSHA']==knowledge['ledgerSHA']
assert len(index)==len(pack)==len(plan['documents'])==51
plan_docs={d['id']:d for d in plan['documents']}
pairs=collections.defaultdict(set); proof={}; approvedTargets={}
for r in association['pairs']:
 assert H(r['translation'])==r['targetSHA']; approvedTargets[r['targetSHA']]=r['translation']
 for o in r['origins']:
  if o['kind']=='body':
   key=(o['edition'],o['page'],r['sourceSHA']);pairs[key].add(r['targetSHA']);proof[(*key,r['targetSHA'])]=o['evidenceSHA']
concepts={(r['sourceId'],r['page'],r['sourceSHA256'],r['translationSHA256']):r for r in knowledge['rows']}
literals=read(a.literal_pins);assert literals['schema']=='exact-existing-printed-literal-policy-v1' and literals['packSHA']==H(a.pack.read_bytes());literal={(r['edition'],r['page'],r['sourceSHA']):r['role'] for r in literals['pins']}
targets={};docs=[];counts=collections.Counter()
safety=re.compile(r'\b(?:warning|caution|danger|safety|important|never|must|shall|do not|not allowed|only after|lockout|before proceeding|unless|until|required)\b',re.I)
from manual_pdf_numbered_source import numbered_source,numbered_operation,unnumbered_ui_operation
priorUI=read(a.prior_reviewed_ui) if a.prior_reviewed_ui else {}; priorRoles=read(a.prior_reviewed_roles) if a.prior_reviewed_roles else {}
if priorUI:assert priorUI['schema']=='exact-source-reviewed-ui-antecedents-v1'
if priorRoles:assert priorRoles['schema']=='exact-source-reviewed-priority-antecedents-v1'
allPrior=priorUI.get('rows',[])+priorRoles.get('rows',[]);priorPins={(q['edition'],q['page'],q['sourceSHA']):q for q in allPrior};assert len(priorPins)==len(allPrior)
def prior_role_matches(pin,s):
 role=pin.get('role','ui-imperative')
 return ((role=='ui-imperative' and unnumbered_ui_operation(s)) or (role=='numbered-imperative' and numbered_operation(s)) or (role=='heading-reference' and numbered_source(s)) or (role=='condition-reference' and safety.search(s)))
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
 # A numbered parent section is organizational context when actual
 # authored descendants exist; don't mint it as an extra operation.
 printed_labels={q[0].rstrip('.') for n in arc['nativeSkeleton'] for u in n['units'] if (q:=numbered_source(u['orig']))}
 parent_labels={n for n in printed_labels if '.' in n and any(m.startswith(n+'.') for m in printed_labels if m!=n)}
 for p in d['pages']:
  n=p['page']; b=arc['body'][n-1];native=arc['nativeSkeleton'][n-1];units=[u['orig'] for u in native['units']]
  shape=H(J(units))==p['nativeSourceSHA']
  baseline=collections.Counter(tuple(r) for r in eps.get(n,{}).get('bodyMembers',[]))
  legacy_steps=[dict(q,role='indexed-source-step') for q in p['steps']]
  # Prefer the independently retained explicit Step roster. If the page has
  # none, recover genuine alternative printed numbering directly from exact
  # current source native members, not from translated prose, page numbers,
  # or visual order.
  alternate=[];boundaries=[]
  if shape and not legacy_steps:
   for oi,u in enumerate(units):
    if numbered_source(u):boundaries.append(oi)
    n0=numbered_operation(u)
    if n0 is not None and n0.rstrip('.') not in parent_labels and units.count(u)==1 and priorPins.get((edition,n,H(u)),{}).get('role') not in ('condition-reference','heading-reference'):alternate.append({'ordinal':oi,'number':n0,'sourceSHA':H(u),'role':'printed-numbered-imperative'})
  if shape and not legacy_steps and not alternate:
   for oi,u in enumerate(units):
    if unnumbered_ui_operation(u) and units.count(u)==1:alternate.append({'ordinal':oi,'number':None,'sourceSHA':H(u),'role':'unnumbered-ui-imperative'})
  source_steps=legacy_steps or alternate
  step_pins={st['sourceSHA']:st for st in source_steps if shape and st['ordinal']<len(units) and H(units[st['ordinal']])==st['sourceSHA'] and units.count(units[st['ordinal']])==1}
  rows=[];held=0;heldSafety=0
  for i,(s,z) in enumerate(zip(b['lines'],b['result'])):
   sh,zh=H(s),H(z);key=(edition,n,sh);concept=(id,n,sh,zh)
   old=baseline[(sh,zh)]>0; baseline[(sh,zh)]-=1; currentZH=zh; restored=False
   prior=priorPins.get(key)
   if (not old and prior and shape and units.count(s)==1 and b['lines'].count(s)==1 and prior_role_matches(prior,s) and prior['currentTargetSHA']==zh and pairs[key]=={prior['targetSHA']} and baseline[(sh,prior['targetSHA'])]==1 and proof[(*key,prior['targetSHA'])]==prior['reviewSHA']):
    zh=prior['targetSHA'];z=approvedTargets[zh];baseline[(sh,zh)]-=1;old=True;restored=True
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
    held+=1;heldSafety+=bool(safety.search(s));counts['baselineConflict' if not old else 'unapprovedLiteral' if s==z else 'ambiguousTarget']+=1;continue
   targets[zh]=z;counts[route]+=1
   row={'ordinal':i,'sourceSHA':sh,'targetSHA':zh,'evidenceSHA':evidence,'route':route}
   if restored:row['priorReviewedTarget']={'currentTargetSHA':currentZH,'reviewSHA':evidence,**({'role':prior['role']} if 'role' in prior else {})}
   if safety.search(s) or (restored and prior.get('role')=='condition-reference'):row['safetyReference']=True
   if (id,n,sh,zh) in concepts:
    row['conceptRoles']=list(dict.fromkeys(q['kind'] for q in concepts[(id,n,sh,zh)]['roles']));counts['concept']+=1
   if shape and units.count(s)==1:
    ordinal=units.index(s)
    own=next((q for q in reversed(source_steps) if q['ordinal']<=ordinal),None)
    if own and own['role']=='unnumbered-ui-imperative' and own['ordinal']!=ordinal:own=None
    if own and own['role']=='printed-numbered-imperative' and any(own['ordinal']<x<=ordinal for x in boundaries):own=None
    if own and own['sourceSHA'] in step_pins:row['stepOwner']=own['number'];row['stepOwnerSHA']=own['sourceSHA']
    if any(q['sourceSHA']==sh for q in p['captions']):row['caption']=True

   if sh in step_pins and b['lines'].count(s)==1 and not (restored and prior.get('role') in ('condition-reference','heading-reference')):
    st=step_pins[sh];r=rect(native['units'][st['ordinal']],native['view'])
    if r is not None:row['step']=st['number'];row['rect']=r;row['stepRole']=st['role'];counts['markedSteps']+=1
   rows.append(row)
  # Missing and changed source members remain explicit gaps; no invented
  # action, no previous picture/output, no operation/learning authority.
  procedures=[]
  if shape:
   for j,st in enumerate(source_steps):
    start=st['ordinal'];end=source_steps[j+1]['ordinal'] if j+1<len(source_steps) else len(units)
    if st['role']=='unnumbered-ui-imperative':end=start+1
    if st['role']=='printed-numbered-imperative':end=min([end]+[x for x in boundaries if x>start])
    selected=[r for r in rows if r.get('stepOwnerSHA')==st['sourceSHA']]
    marker=next((r for r in selected if r.get('step')==st['number'] and r['sourceSHA']==st['sourceSHA']),None)
    if not marker or (st['role']=='indexed-source-step' and not any(not r.get('caption') and r['ordinal']!=marker['ordinal'] and 'operation' in r.get('conceptRoles',[]) for r in selected)):continue
    # The exact source-native heading and actual members bound this source
    # procedure; no action is inferred from a photo sequence or caption.
    unique=[units[k] for k in range(start,end) if units.count(units[k])==1]
    rawCount=len(unique); observed={r['sourceSHA'] for r in selected}
    missing=sum(H(x) not in observed for x in unique)+(end-start-rawCount)
    regions=[rect(native['units'][k],native['view']) for k in range(start,end)]
    regions=[r for r in regions if r]
    # Source-page raster context is not a verified figure/action association.
    # Keep the authored command in its genuine UI page context, no guessed
    # in-image control position; the separate exact command is the only mark.
    if st['role']=='unnumbered-ui-imperative':
     for asset in p['assets']:
      box=asset.get('box')
      if not isinstance(box,list) or len(box)!=4:continue
      context=rect({'boxes':[{'x':box[0],'y':box[1],'w':box[2]-box[0],'h':box[3]-box[1]}]},native['view'])
      if context:regions.append(context)
    if not regions:continue
    x=max(0,min(r[0] for r in regions)-.01);y=max(0,min(r[1] for r in regions)-.01);right=min(1,max(r[0]+r[2] for r in regions)+.01);bottom=min(1,max(r[1]+r[3] for r in regions)+.01)
    group={'number':st['number'],'sourceRole':st['role'],'ownerSourceSHA':marker['sourceSHA'],'rows':[r['ordinal'] for r in selected],'heldCount':missing,'rect':[x,y,right-x,bottom-y],'photos':[]}
    for pair in ([] if st['role']=='unnumbered-ui-imperative' else sourceIndex['records']):
     lineage=pair.get('sourceLineage',{})
     if pair.get('sourceId')!=id or pair.get('sourceSHA')!=edition or pair.get('page')!=n or pair.get('step')!=st['number'] or pair.get('translationVerification')!='reviewed' or lineage.get('sourceOnly')!=True or lineage.get('operationAuthority')!=False:continue
     if not any(r['sourceSHA']==lineage.get('actionSHA') and r['targetSHA']==lineage.get('actionTargetSHA') for r in selected):continue
     photo=[]
     for k in ['before','after']:
      f=pair[k];l=f.get('sourceLineage',{});box=l.get('sourceBox');asset=next((a for a in p['assets'] if a['operatorIndex']==l.get('operatorIndex') and a['decodedRGBASHA']==l.get('decodedRGBASHA') and a['box']==box),None)
      if not asset or not isinstance(box,list) or len(box)!=4:break
      crop=rect({'boxes':[{'x':box[0],'y':box[1],'w':box[2]-box[0],'h':box[3]-box[1]}]},native['view'])
      if not crop:break
      photo.append({'figure':str(f['figure']),'rect':crop,'assetSHA':f['assetSHA'],'evidenceSHA':lineage['sourcePhotoReviewSHA']})
     if len(photo)==2:group['photos'].extend(photo)
    procedures.append(group);counts['procedureGroups']+=1;counts[st['role']]+=1;counts['exactPhotos']+=len(group['photos'])
  pages.append({'page':n,'nativeSourceSHA':p['nativeSourceSHA'],'sourceCount':len(b['lines']),'heldCount':held,'heldSafetyCount':heldSafety,'sourceGeometryBound':shape,'view':[native['view']['width'],native['view']['height'],native['view']['rotation']],'rows':rows,'sourceStepNumbers':[q['number'] for q in source_steps],'sourceSteps':[{'number':q['number'],'sourceSHA':q['sourceSHA'],'role':q['role']} for q in source_steps],'procedures':procedures})
  counts['pages']+=1;counts['rows']+=len(rows);counts['held']+=held;counts['pagesWithRows']+=bool(rows)
 docs.append({'id':id,'sourceSHA':edition,'bytes':d['sourceBytes'],'pages':pages})
out={'schema':'manual-pdf-source-draft-v1','operationAuthority':False,'automaticStore':False,'ledgerSHA':knowledge['ledgerSHA'],'sourceIndexSHA':H(a.source_index.read_bytes()),'knowledgeSHA':H(a.knowledge.read_bytes()),'associationSHA':H(a.associations.read_bytes()),'baselineSHA':H(a.baseline.read_bytes()),'literalPinsSHA':H(a.literal_pins.read_bytes()),'targets':targets,'documents':docs}
a.output.write_text(J(out)+'\n')
print(dict(counts),len(targets),'unique targets',H(a.output.read_bytes()))
