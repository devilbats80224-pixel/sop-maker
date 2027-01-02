"""Derive closed printed step source owners from current approved native rows.
No source prose, images, inferred field actions, or target changes are emitted.
"""
import argparse,hashlib,json,math,re,collections
from pathlib import Path
from manual_pdf_numbered_source import numbered_operation,numbered_source
H=lambda s:hashlib.sha256(s.encode() if isinstance(s,str) else s).hexdigest()
J=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
MARKER=re.compile(r'^\s*Step\s+(\d+(?:\.\d+)*)\s*:\s*$',re.I)
CAPTION=re.compile(r'^\s*(?:Fig(?:ure)?\.?\s*\d|Before\s*$|After\s*$)',re.I)
SECTION=re.compile(r'^\s*(?:[A-Z][A-Z0-9 &()/®™’\-]+:|(?:Startup|Shutdown|Appendix|Exporting Data)\s*:?)\s*$',re.I)
NOTE=re.compile(r'^\s*(?:Note|Important|Warning|Caution|Danger|Safety)\b\s*[:：]',re.I)
FOOTER=re.compile(r'\b(?:registered trademark|is a trademark|all rights reserved)\b|\.(?:docx?|pdf)\s*$|^\s*(?:page\s+\d+\s+of\s+\d+|https?://|www\.)',re.I)
# This only classifies explicitly printed Step labels. A complete native marked
# instruction (not caption, heading, item table, or note) is a source command.
ACTION=re.compile(r'^(?:carefully\s+|gently\s+|lightly\s+|thoroughly\s+|slowly\s+|safely\s+|then\s+|please\s+|using\s+|once\b[^,]*,\s*|after\b[^,]*,\s*|before\b[^,]*,\s*)?(?:make|sign|log|click|press|select|set|enter|input|choose|open|close|wait|load|unload|remove|place|position|check|verify|ensure|confirm|follow|read|turn|switch|adjust|use|apply|connect|disconnect|pump|vent|clean|scrub|wipe|rinse|dry|inspect|repeat|move|rotate|record|proceed|return|take|put|hold|release|lift|lower|install|moisten|dampen|fold|align|start|stop|save|perform|measure|enable|disable|run|fill|insert|pull|push|locate|utilize|attach|detach|indicate|define|replace|contact|refer|prepare|reset|allow|leave|review|complete|go|bring|raise|monitor|using)\b',re.I)
def is_action(s):
 if CAPTION.match(s) or NOTE.match(s) or SECTION.match(s) or FOOTER.search(s):return False
 if ACTION.match(s):return True
 # Native author uses 'Using [tool/method], [command]' within an explicitly
 # printed step. The source string itself must contain the command after comma.
 return bool(re.match(r'^\s*(?:Using|When|After|Before|Once|As|If|While|Continue|Continue to)\b',s,re.I) and re.search(r',\s*(?:carefully\s+|gently\s+|lightly\s+)?(?:remove|rinse|wipe|scrub|clean|place|take|use|ensure|continue|pull|select|press|repeat|wait|unload|load|install|perform|apply|replace|turn|close|open|proceed|dampen)\b',s,re.I))
def rect(unit,view):
 m=view['transform']; w,h=view['width'],view['height']; pts=[]
 if len(m)!=6 or m[1]!=0 or m[2]!=0 or m[0]<=0 or m[3]>=0 or not all(math.isfinite(x) for x in [*m,w,h]) or w<=0 or h<=0:return
 for b in unit['boxes']:
  if b.get('noOverlay'):return
  x,y,bw,bh=(b[k] for k in ['x','y','w','h'])
  if not all(math.isfinite(q) for q in [x,y,bw,bh]) or bw<=0 or bh<=0:return
  for a,c in [(x,y),(x+bw,y),(x,y+bh),(x+bw,y+bh)]:pts.append(((m[0]*a+m[4])/w,(m[3]*c+m[5])/h))
 if not pts:return
 l,t=min(q[0] for q in pts),min(q[1] for q in pts);r,b=max(q[0] for q in pts),max(q[1] for q in pts)
 if 0<=l<r<=1 and 0<=t<b<=1:return [l,t,r-l,b-t]
def union(rs):
 l=min(r[0] for r in rs);t=min(r[1] for r in rs);rr=max(r[0]+r[2] for r in rs);bb=max(r[1]+r[3] for r in rs);return [l,t,rr-l,bb-t]
def near(a,b):return math.isclose(a,b,rel_tol=1e-12,abs_tol=1e-15)
def overlap(a,b):
 return max(a[0],b[0])<min(a[0]+a[2],b[0]+b[2]) and max(a[1],b[1])<min(a[1]+a[3],b[1]+b[3])
def binding(r):return {'ordinal':r['ordinal'],'sourceSHA':r['sourceSHA'],'targetSHA':r['targetSHA'],'evidenceSHA':r['evidenceSHA']}
def inline_marker(s,parents):
 item=numbered_source(s)
 if not item:
  m=re.match(r'^\s*(\d+(?:\.\d+)+)([A-Z][A-Za-z ]+.*)$',s,re.S)
  if m:item=m.groups()
 if not item:return None
 n,body=item
 if n.rstrip('.') in parents:return None
 if numbered_operation(s):return n
 # Actual author's numbered procedure with explicit purpose/place preface.
 # Neither a nominal heading nor a conditional safety warning is an action.
 if re.match(r'^(?:navigate|return|insert|remove)\b',body,re.I) or re.match(r'^(?:To|For|On|At)\b[^.!?]*(?:,|:)\s*(?:simply\s+)?(?:click|press|select|choose|place|remove|save|go|navigate|enter|return)\b',body,re.I):return n
 return None
def derive(page,native,parents):
 units=native['units']; source=[u['orig'] for u in units]; view=native['view']
 if H(J(source))!=page['nativeSourceSHA'] or not page['sourceGeometryBound']:return [],'native-roster-unmatched'
 rows={r['ordinal']:r for r in page['rows']}
 # A current original row must occupy this precise native occurrence.
 if any(i>=len(source) or H(source[i])!=r['sourceSHA'] for i,r in rows.items()):return [],'body-native-occurrence-unmatched'
 if len(source)!=page['sourceCount']:return [],'native-count-unmatched'
 boxes=[rect(u,view) for u in units]
 def base(i):return (view['transform'][3]*units[i]['boxes'][0]['y']+view['transform'][5])/view['height']
 marker={i:m.group(1) for i,s in enumerate(source) if (m:=MARKER.fullmatch(s))}
 numbered={i:n for i,s in enumerate(source) if (n:=inline_marker(s,parents)) is not None}
 boundaries={i for i,s in enumerate(source) if i in marker or i in numbered or numbered_source(s) or (SECTION.match(s) and not NOTE.match(s))}
 old={g['ownerSourceSHA']:g for g in page['procedures']}; steps={s['sourceSHA']:s for s in page['sourceSteps']}
 # Current explicitly printed marker and same-baseline source action.
 result=[]
 for i,num in marker.items():
  sh=H(source[i]); rr=rows.get(i); pin=steps.get(sh)
  if not rr or not pin or pin['role']!='indexed-source-step' or not boxes[i] or source.count(source[i])!=1:continue
  if str(pin['number'])!=num:continue
  same=[j for j in range(len(source)) if j!=i and boxes[j] and near(base(j),base(i)) and boxes[j][0]>=boxes[i][0]+boxes[i][2] and is_action(source[j])]
  if len(same)!=1:continue
  j=same[0]; a=rows.get(j)
  if not a or a.get('route')=='accepted-linked-source-member' or a.get('priorReviewedTarget',{}).get('role') in ('heading-reference','condition-reference'):continue
  members=[i,*a.get('sourceGroup',{}).get('memberOrdinals',[j])]
  if len(set(members))!=len(members) or any(k not in rows or k>=len(source) or not boxes[k] or k in boundaries and k!=i for k in members):continue
  # The native author's body rows already contain the exact complete block,
  # including its natural multiline geometry. Use full member union, not
  # extraction-neighbour rows, and do not consume captions by proximity.
  action=union([boxes[k] for k in members])
  if any(k not in members and boxes[k] and overlap(action,boxes[k]) for k in range(len(source))):continue
  # Reject incomplete syntactic seams and unknown immediately adjacent body
  # on same physical lane if the main source row is not a closed group.
  if re.search(r'[,;:\-–]\s*$|\b(?:and|or|for|to|with|of|the|a|an|in|on|by)\s*$',source[members[-1]],re.I):continue
  following=[base(k) for k in boundaries if boxes[k] and base(k)>base(i)]
  end=min(following,default=1)
  # Complete body physically within actual source step band. All other
  # source prose in that band must either be an explicitly typed NOTE or
  # a caption/footer (never inferred related image); unknown continuation
  # is held until source owner proof establishes exact full group.
  between=[k for k,s in enumerate(source) if k not in members and boxes[k] and base(i)<base(k)<end and not CAPTION.match(s) and not FOOTER.search(s) and not SECTION.match(s) and boxes[k][0]>=boxes[i][0] and boxes[k][0]<=boxes[j][0]+boxes[j][2]]
  notes=[k for k in between if NOTE.match(source[k])]
  unknown=[k for k in between if k not in notes]
  # New step cannot hide an unresolved substantive row. Existing group is
  # untouched unless exact complete source body and other context accounted.
  if unknown or any(k not in rows for k in notes):continue
  oldg=old.get(sh)
  if any(k in g['rows'] for k in members+notes for h,g in old.items() if h!=sh):continue
  if oldg:
   # Existing context and photo proof is independently owned; if old
   # membership has meaningful extra source context preserve it until
   # separately reverified. Only fix bare geometry here for complete owner.
   if oldg['heldCount'] or any(k not in members+notes and not CAPTION.match(source[k]) and not FOOTER.search(source[k]) for k in oldg['rows'] if k<len(source)):continue
  # Full source body and exact approved target is sufficient; previous
  # concept-label availability is not operation authority.
  obj={'number':pin['number'],'sourceRole':pin['role'],'ownerSourceSHA':sh,'marker':binding(rr),'detail':binding(a),'members':[binding(rows[k]) for k in members+notes], 'rect':action,'markerRect':boxes[i],'bodyRect':union([boxes[k] for k in members[1:]]),'previousOwner':oldg,'sourceOnly':True,'operationAuthority':False}
  if oldg and oldg['rows']==members+notes and oldg['rect']==action:continue
  result.append(obj)
 # Inline authorship (number and body one native row) identifies the
 # command directly. Whole canonical linked members or exact non-marked
 # indented continuation are accepted only within the actual printed band.
 for i,num in numbered.items():
  sh=H(source[i]);rr=rows.get(i);pin=steps.get(sh); oldg=old.get(sh)
  if not rr or rr.get('route')=='accepted-linked-source-member' or rr.get('priorReviewedTarget',{}).get('role') in ('heading-reference','condition-reference') or not boxes[i] or source.count(source[i])!=1:continue
  if pin and pin['role']!='printed-numbered-imperative':continue
  nexts=[base(k) for k in boundaries if boxes[k] and base(k)>base(i)]
  end=min(nexts,default=1)
  members=rr.get('sourceGroup',{}).get('memberOrdinals',[i])[:]
  # Current native geometry proves continuation by unique same-column
  # indented line(s) until the next printed marker; no independent note,
  # caption, heading, footer or text from another physical lane.
  follow=sorted((k for k in range(len(source)) if k not in members and boxes[k] and base(i)<base(k)<end and boxes[k][0]>=boxes[i][0] and boxes[k][0]<boxes[i][0]+boxes[i][2]),key=base)
  for k in follow:
   if NOTE.match(source[k]) or SECTION.match(source[k]) or CAPTION.match(source[k]) or FOOTER.search(source[k]):break
   if source[k].strip().lower() in ('shutdown','appendix','exporting data'):break
   if k not in rows or k in boundaries or rows[k].get('step') is not None or rows[k].get('route')=='accepted-linked-source-member' or rows[k].get('sourceGroup') or rows[k].get('crossPageSourceGroup'):break
   if not re.search(r'[,;:\-–]\s*$|\b(?:and|or|for|to|with|of|the|a|an|in|on|by|your|next|that)\s*$',source[members[-1]],re.I):break
   members.append(k)
  if any(k not in rows or not boxes[k] or k in boundaries and k!=i for k in members):continue
  if re.search(r'[,;:\-–]\s*$|\b(?:and|or|for|to|with|of|the|a|an|in|on|by|your|next|that)\s*$',source[members[-1]],re.I):continue
  action=union([boxes[k] for k in members])
  if any(k not in members and boxes[k] and overlap(action,boxes[k]) for k in range(len(source))):continue
  if any(k in g['rows'] for k in members for h,g in old.items() if h!=sh):continue
  # Existing context proof may deliberately attach additional notes or
  # cross-step conditions. Do not withdraw them by a generic inline rule.
  if oldg and (oldg['heldCount'] or not set(oldg['rows'])<=set(members)):continue
  if oldg and oldg['rows']==members and oldg['rect']==action:continue
  obj={'number':pin['number'] if pin else num,'sourceRole':'printed-numbered-imperative','ownerSourceSHA':sh,'marker':binding(rr),'detail':binding(rr),'members':[binding(rows[k]) for k in members], 'rect':action,'markerRect':boxes[i],'bodyRect':action,'previousOwner':oldg,'sourceOnly':True,'operationAuthority':False}
  result.append(obj)
 return result,None
def bind_exact_joined_native_groups(page,body,exact,grouped):
 # The actual native target may occupy multiple physical source rows.
 # Concatenate only the immutable actual target fragments (no inserted
 # space/punctuation or normalization) and compare the exact known whole
 # approved target SHA. Every actual source/target constituent must have
 # independent exact raw or reopened-search evidence.
 rows={r['ordinal']:r for r in page['rows']};lines=body.get('lines',[]);results=body.get('result',[])
 if len(lines)!=len(results):return
 for r in rows.values():
  sg=r.get('sourceGroup')
  if not sg:continue
  members=sg['memberOrdinals']
  if any(i not in rows or i>=len(lines) or H(lines[i])!=rows[i]['sourceSHA'] or exact.get(i)!=(H(lines[i]),H(results[i])) for i in members):continue
  if H(''.join(results[i] for i in members))==r['targetSHA']:
   grouped[r['ordinal']]=(sg['sourceSHA'],r['targetSHA'],members)
def current_rows(selected,doc,page):
 proof=selected['actualQualifiedProof']
 for path_key,sha_key in [('capturePath','captureSHA'),('independentProofPath','independentProofSHA'),('reviewFile','reviewSHA')]:
  path=proof.get(path_key);expected=proof.get(sha_key)
  if not path:continue
  raw=Path(path).read_bytes(); actual=H(raw); x=json.loads(raw)
  if expected:
   if actual!=expected:raise ValueError('retained actual proof changed')
  elif path_key=='capturePath' and x.get('body'):
   # The exact frozen independent ledger already certifies the selected
   # qualified page and binds this retained capture/frame identity. Older
   # capture filenames contain their immutable SHA prefix; verify both that
   # and the original/current frame hashes from the same frozen entry.
   if not all(proof.get(k) and proof[k]==x.get(k) for k in ('beforeSHA','afterSHA')) or not Path(path).stem.endswith(actual[:16]):continue
   expected=actual
  else:continue
  identity=x.get('edition',x.get('sourceSHA',x.get('originalSourceSHA')))
  page_identity=x.get('page')
  if identity!=doc['sourceSHA'] or (page_identity!=page['page'] and x.get('key')!=selected['key']):continue
  if x.get('body'):
   b=x['body'];exact={i:(H(a),H(z)) for i,(a,z) in enumerate(zip(b['lines'],b['result']))};grouped={};bind_exact_joined_native_groups(page,b,exact,grouped);return exact,grouped,expected
  rows=x.get('allRows') or x.get('bodyRows') or x.get('bodyOwners') or []
  if not isinstance(rows,list):continue
  exact={};grouped={}
  for r in rows:
   ordinal=r.get('ordinal',r.get('rowId'))
   targetSHA=r.get('actualTargetSHA',r.get('targetSHA'))
   if not isinstance(ordinal,int) or r.get('searchable') is False or not r.get('sourceSHA') or not targetSHA:continue
   if r.get('memberOrdinals') and len(r['memberOrdinals'])>1:grouped[ordinal]=(r['sourceSHA'],targetSHA,r['memberOrdinals'])
   else:exact[ordinal]=(r['sourceSHA'],targetSHA)
  if x.get('sourceProofPath') and x.get('sourceProofSHA') and exact:
   raw=Path(x['sourceProofPath']).read_bytes()
   if H(raw)!=x['sourceProofSHA']:raise ValueError('actual native source membership proof changed')
   bodyProof=json.loads(raw);bodyProof=bodyProof.get(selected['key'],bodyProof)
   if bodyProof.get('edition')==doc['sourceSHA']:
    for r in bodyProof.get('rows',[]):
     ord=r.get('rowId');m=r.get('memberOrdinals',[])
     if len(m)>1 and isinstance(ord,int) and exact.get(ord)==(H(r['source']),H(r['translation'])):
      grouped[ord]=(H(r['source']),H(r['translation']),m)
    bind_exact_joined_native_groups(page,bodyProof.get('body',{}),exact,grouped)
  if exact or grouped:return exact,grouped,expected
 return {},{},None
def target_proof(g,page,exact,grouped):
 rows={r['ordinal']:r for r in page['rows']};members={r['ordinal'] for r in g['members']}
 for m in g['members']:
  i=m['ordinal'];r=rows[i]
  if exact.get(i)==(m['sourceSHA'],m['targetSHA']):continue
  owner=rows.get(r.get('linkedOwnerOrdinal',i));sg=owner.get('sourceGroup') if owner else None
  if sg and set(sg['memberOrdinals'])<=members:
   if grouped.get(owner['ordinal'])==(sg['sourceSHA'],owner['targetSHA'],sg['memberOrdinals']):continue
   if exact.get(owner['ordinal'])==(owner['sourceSHA'],owner['targetSHA']) and all(exact.get(k)==(rows[k]['sourceSHA'],H('')) for k in sg['memberOrdinals'][1:]):continue
  return False
 return True
def main():
 ap=argparse.ArgumentParser()
 for n in ('catalog','pack','manifest','out','census'):ap.add_argument('--'+n,type=Path,required=True)
 a=ap.parse_args(); cat=json.loads(a.catalog.read_bytes()); pack={d['id']:d for d in json.loads(a.pack.read_bytes())}; manifest=json.loads(a.manifest.read_bytes())
 selected={s['key']:s for s in manifest['selected']}; assert len(selected)==364 and len(manifest['excluded'])==20 and manifest['currentCatalogSHA']==H(a.catalog.read_bytes())
 frozenBytes=Path(manifest['qualifiedFrozenPath']).read_bytes();assert H(frozenBytes)==manifest['qualifiedFrozenSHA'];frozen=json.loads(frozenBytes)
 assert set(frozen['priorQualified'])==set(selected) and all(frozen['priorQualified'][k]==s['actualQualifiedProof'] for k,s in selected.items())
 scopes=[]; stats=collections.Counter(); holds=[]; bydoc=collections.Counter()
 for doc in cat['documents']:
  source=pack[doc['id']];assert source['rawSHA']==doc['sourceSHA']
  labels={q[0].rstrip('.') for n in source['nativeSkeleton'] for u in n['units'] if (q:=numbered_source(u['orig']))};parents={n for n in labels if '.' in n and any(m.startswith(n+'.') for m in labels if m!=n)}
  for p in doc['pages']:
   key=doc['id']+':'+str(p['page'])
   if key not in selected:continue
   s=selected[key];assert s['sourceSHA']==doc['sourceSHA'] and s['nativeSourceSHA']==p['nativeSourceSHA']
   native=source['nativeSkeleton'][p['page']-1]
   groups,hold=derive(p,native,parents);stats['source-pages']+=1
   if hold:holds.append({'key':key,'reason':hold});stats[hold]+=1
   if not groups:continue
   exact,grouped,proofSHA=current_rows(s,doc,p)
   qualified=[g for g in groups if target_proof(g,p,exact,grouped)]
   if len(groups)!=len(qualified):
    stats['actual-target-proof-held']+=len(groups)-len(qualified)
    holds.extend({'key':key,'number':g['number'],'reason':'exact-current-target-roster-unmatched'} for g in groups if g not in qualified)
   groups=qualified
   if not groups:continue
   item={'sourceId':doc['id'],'edition':doc['sourceSHA'],'page':p['page'],'nativeSourceSHA':p['nativeSourceSHA'],'nativeGeometrySHA':H(J({'view':native['view'],'unitBoxes':[u['boxes'] for u in native['units']]})),'actualTargetProofSHA':proofSHA,'groups':groups,'sourceOnly':True,'operationAuthority':False}
   item['proofSHA']=H(J(item)); scopes.append(item)
   stats['added']+=sum(not g['previousOwner'] for g in groups);stats['corrected']+=sum(bool(g['previousOwner']) for g in groups);bydoc[doc['id']]+=len(groups)
 out={'schema':'manual-exact-authored-step-admission-v1','catalogSHA':H(J(cat)),'qualifiedLedgerSHA':manifest['qualifiedFrozenSHA'],'sourceOnly':True,'operationAuthority':False,'automaticStore':False,'scopes':scopes}
 a.out.write_text(J(out)+'\n');a.census.write_text(J({'stats':stats,'bydoc':bydoc,'held':holds,'sourceCatalogSHA':H(a.catalog.read_bytes()),'sourcePackSHA':H(a.pack.read_bytes()),'registrySHA':H(J(out))})+'\n');print(stats, 'scopes',len(scopes), 'docs',len(bydoc))
if __name__=='__main__':main()
