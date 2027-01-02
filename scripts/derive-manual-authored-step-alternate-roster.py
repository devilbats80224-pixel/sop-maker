"""Exact owner-scoped alternate native roster for original numbered headings.
Historic native source pack removed section numbers; current frozen independent
original body retained them. Only byte-identical action/continuation units carry
their original geometry. Do not assert the whole page geometry is bound.
No native PDF parsing, rendering, OCR, translation or new field authority.
"""
import argparse,copy,json,re,collections
from pathlib import Path
from importlib.machinery import SourceFileLoader
base=SourceFileLoader("authored_deriver",str(Path(__file__).with_name('derive-manual-authored-step-admission.py'))).load_module()
H,J,derive,rect,current_rows,target_proof=base.H,base.J,base.derive,base.rect,base.current_rows,base.target_proof
def actual_source(selected,doc,page):
 p=selected['actualQualifiedProof'];raw=None;expected=None
 if p.get('capturePath'):
  b=Path(p['capturePath']).read_bytes();candidate=json.loads(b)
  if candidate.get('body'):
   h=H(b)
   if p.get('captureSHA') and h!=p['captureSHA']:raise ValueError('actual source capture changed')
   if not p.get('captureSHA') and not Path(p['capturePath']).stem.endswith(h[:16]):return
   if not all(p.get(k) and p[k]==candidate.get(k) for k in ('beforeSHA','afterSHA')):return
   raw=candidate;expected=h
 if raw is None:
  for pathKey,shaKey in [('independentProofPath','independentProofSHA'),('reviewFile','reviewSHA')]:
   if not p.get(pathKey) or not p.get(shaKey):continue
   b=Path(p[pathKey]).read_bytes()
   if H(b)!=p[shaKey]:raise ValueError('independent source proof changed')
   q=json.loads(b)
   if not (q.get('sourceProofPath') and q.get('sourceProofSHA')):continue
   b=Path(q['sourceProofPath']).read_bytes()
   if H(b)!=q['sourceProofSHA']:raise ValueError('retained source receipt changed')
   raw=json.loads(b);raw=raw.get(selected['key'],raw)
   if raw.get('body'):expected=q['sourceProofSHA'];break
 if not raw or not expected or raw.get('edition')!=doc['sourceSHA']:return
 record=raw.get('record',raw);g=record.get('geometry',raw.get('geometry'))
 if raw.get('page',record.get('page',page['page']))!=page['page'] or not g:return
 return raw['body']['lines'],g,expected

def main():
 ap=argparse.ArgumentParser()
 for n in ('catalog','pack','manifest','out','census'):ap.add_argument('--'+n,type=Path,required=True)
 a=ap.parse_args();cat=json.loads(a.catalog.read_bytes());pack={d['id']:d for d in json.loads(a.pack.read_bytes())};manifest=json.loads(a.manifest.read_bytes());selected={s['key']:s for s in manifest['selected']}
 frozenBytes=Path(manifest['qualifiedFrozenPath']).read_bytes();assert H(frozenBytes)==manifest['qualifiedFrozenSHA'];frozen=json.loads(frozenBytes)
 assert manifest['currentCatalogSHA']==H(a.catalog.read_bytes()) and set(frozen['priorQualified'])==set(selected) and all(frozen['priorQualified'][k]==s['actualQualifiedProof'] for k,s in selected.items())
 scopes=[];stats=collections.Counter();held=[]
 for d in cat['documents']:
  # Only exact reviewed alternate roster family established in source census.
  if d['id'] not in ('rit-asml','amat-p5000-rit-teos'):continue
  arc=pack[d['id']];assert arc['rawSHA']==d['sourceSHA']
  labels={r[0].rstrip('.') for p in arc['body'] for s in p['lines'] if (r:=base.numbered_source(s))}
  parents={'.'.join(v.split('.')[:k]) for v in labels for k in range(2,len(v.split('.')))}
  for p in d['pages']:
   key=f"{d['id']}:{p['page']}"
   if key not in selected or key=='rit-asml:8':continue
   native=arc['nativeSkeleton'][p['page']-1];historical=[u['orig'] for u in native['units']]
   if H(J(historical))==p['nativeSourceSHA']:continue
   stats['examined']+=1;s=selected[key];data=actual_source(s,d,p)
   if not data:held.append({'key':key,'reason':'retained-source-proof-unavailable'});continue
   current,geom,sourceProofSHA=data
   view=native['view']
   if H(J(current))!=p['nativeSourceSHA'] or len(current)!=len(historical) or len(current)!=p['sourceCount'] or geom!={k:view[k] for k in ('viewBox','rotation','userUnit')} or p['view']!=[view['width'],view['height'],view['rotation']]:held.append({'key':key,'reason':'current-raw-roster-or-viewport-unmatched'});continue
   differences=[]
   for i,(raw,old) in enumerate(zip(current,historical)):
    if raw==old:continue
    match=re.match(r'^(\d+(?:\.\d+)*)\s+(.*)$',raw,re.S)
    # Only a genuine section heading whose exact retained source title body
    # is unchanged, not safety instructions or any altered substantive row.
    if not match or match.group(2)!=old or (base.numbered_operation(raw) and match.group(1) not in parents) or re.search(r'\b(?:never|must|shall|no|do not|only|avoid|warning|caution)\b',old,re.I):break
    differences.append({'ordinal':i,'sourceSHA':H(raw),'nativeGeometrySourceSHA':H(old),'role':'printed-section-number-in-current-source'})
   else:
    if not differences:continue
    # Original native geometric row values remain unchanged. Restore only
    # the current exact heading text for boundary discovery. Actual target
    # proof independently certifies every admitted body/action row.
    restored=copy.deepcopy(native)
    for i,u in enumerate(restored['units']):u['orig']=current[i]
    temp={**p,'sourceGeometryBound':True}
    groups,reason=derive(temp,restored,parents)
    if reason:held.append({'key':key,'reason':reason});continue
    diff={x['ordinal'] for x in differences}
    exact,grouped,actualProofSHA=current_rows(s,d,p)
    groups=[g for g in groups if not any(r['ordinal'] in diff for r in g['members']) and target_proof(g,p,exact,grouped)]
    for g in groups:
     g['sourceGeometryMembers']=[{'ordinal':r['ordinal'],'sourceSHA':r['sourceSHA'],'rect':rect(native['units'][r['ordinal']],view)} for r in g['members']]
     # NOTE geometry is not included in the main action rect; alternative
     # family has inline body owners, every listed member is an exact crop.
    if not groups:held.append({'key':key,'reason':'no-new-exact-authored-owner'});continue
    item={'sourceId':d['id'],'edition':d['sourceSHA'],'page':p['page'],'nativeSourceSHA':p['nativeSourceSHA'],'nativeGeometrySHA':H(J({'view':view,'unitBoxes':[u['boxes'] for u in native['units']]})),'actualTargetProofSHA':actualProofSHA,'alternateRoster':{'schema':'exact-current-heading-number-prefix-owner-geometry-v1','sourceRosterSHA':p['nativeSourceSHA'],'geometryRosterSHA':H(J(historical)),'originalSourceProofSHA':sourceProofSHA,'sourceView':p['view'],'originalViewport':geom,'differingOrdinals':differences,'sourceOnly':True,'operationAuthority':False},'groups':groups,'sourceOnly':True,'operationAuthority':False}
    item['proofSHA']=H(J(item));scopes.append(item);stats['added']+=sum(not g['previousOwner'] for g in groups);stats['corrected']+=sum(bool(g['previousOwner']) for g in groups)
    continue
   held.append({'key':key,'reason':'substantive-native-source-difference'})
 out={'schema':'manual-exact-authored-step-admission-v1','catalogSHA':H(J(cat)),'qualifiedLedgerSHA':manifest['qualifiedFrozenSHA'],'sourceOnly':True,'operationAuthority':False,'automaticStore':False,'scopes':scopes}
 a.out.write_text(J(out)+'\n');a.census.write_text(J({'stats':stats,'held':held,'registrySHA':H(J(out))})+'\n');print(stats,len(scopes),held)
if __name__=='__main__':main()
