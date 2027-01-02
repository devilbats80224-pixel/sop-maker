"""Native authored step ownership: physical PDF source rows, not extraction order.

Uses existing exact source-native geometry; no image reading or operation authority.
A closed same-column roster is required. Ambiguous rows stay source reference.
"""
import hashlib,json,math,re


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def source_roster_sha(units):
    return digest(json.dumps([u['orig'] for u in units],ensure_ascii=False,separators=(',',':')))


def _section_heading(text):
    text=text.strip()
    return bool(re.fullmatch(r'[A-Z][A-Z0-9 &()/®™\-]+:',text) and
                not re.match(r'^(?:NOTE|IMPORTANT|WARNING|CAUTION|DANGER|SAFETY)(?:\b|:)',text))


def _footer(text):
    return bool(re.search(r'\b(?:registered trademark|is a trademark|all rights reserved)\b',text,re.I))


def _caption(text):
    return bool(re.match(r'^\s*Fig(?:ure)?\.?\s+\d',text,re.I))


def native_step_members(units,steps,view,expected_sha,rect):
    """Return {step ordinal: member ordinals} or None for unsupported roster.

    rect is the existing authenticated native page affine projector. Only
    horizontal native baselines in one column are compared. Every step marker
    must have a unique original source hash and a distinct right-side action
    on its exact physical baseline before this alternative ownership is used.
    """
    if len(steps)<2 or source_roster_sha(units)!=expected_sha:return None
    m=view.get('transform',[])
    if len(m)!=6 or m[1]!=0 or m[2]!=0 or m[0]<=0 or m[3]>=0:return None
    boxes=[rect(u,view) for u in units]
    if any(not b or not all(math.isfinite(x) for x in b) for b in boxes):return None
    # Native source text has y as baseline before the page affine transform.
    def baseline(i):
        b=units[i]['boxes']; ys=[(m[3]*q['y']+m[5])/view['height'] for q in b]
        return min(ys),max(ys)
    markers=[]
    for st in steps:
        i=st['ordinal']
        if not 0<=i<len(units) or st.get('role')!='indexed-source-step' or digest(units[i]['orig'])!=st['sourceSHA'] or sum(u['orig']==units[i]['orig'] for u in units)!=1:return None
        if not re.fullmatch(r'\s*Step\s+\d+\s*:\s*',units[i]['orig'],re.I):return None
        markers.append((i,baseline(i)[0],boxes[i]))
    # Exact shared marker column, strictly increasing physical rows, no overlap.
    # Equality here only absorbs native floating-point affine arithmetic,
    # never spatial/pixel mismatch.
    same=lambda a,b:math.isclose(a,b,rel_tol=1e-12,abs_tol=1e-15)
    if not all(same(b[0],markers[0][2][0]) for _,_,b in markers) or any(a[1]>=b[1] or a[2][1]+a[2][3]>b[2][1] for a,b in zip(markers,markers[1:])):return None
    marker_ids={i for i,_,_ in markers}; lane=markers[0][2][0]
    anchors={}
    for i,y,b in markers:
        candidates=[j for j in range(len(units)) if j not in marker_ids and same(baseline(j)[0],y) and boxes[j][0]>=b[0]+b[2] and not _caption(units[j]['orig']) and not _section_heading(units[j]['orig']) and not _footer(units[j]['orig'])]
        if len(candidates)!=1:return None
        anchors[i]=candidates[0]
    # Column bound is derived from actual anchor extents, not a fixed
    # tolerance. Require common source horizontal intersection.
    anchor_left=min(boxes[j][0] for j in anchors.values()); anchor_right=max(boxes[j][0] for j in anchors.values())
    if anchor_right>=min(boxes[j][0]+boxes[j][2] for j in anchors.values()):return None
    sections=sorted(baseline(j)[0] for j,u in enumerate(units) if same(boxes[j][0],lane) and _section_heading(u['orig']))
    groups={}
    for k,(i,start,b) in enumerate(markers):
        end=markers[k+1][1] if k+1<len(markers) else 1.0
        end=min([end]+[y for y in sections if start<y<end])
        members=[i]
        for j,u in enumerate(units):
            if j in marker_ids or _footer(u['orig']) or _section_heading(u['orig']):continue
            lo,hi=baseline(j); rb=boxes[j]
            if not ((start<=lo or same(start,lo)) and lo<=hi<end and not same(hi,end)):continue
            # The exact action column owns body rows; figure captions and
            # before/after labels are source-reference members only. No image
            # linkage is inferred here. Other columns/overlap stay reference.
            if (anchor_left<=rb[0]<=anchor_right or same(rb[0],anchor_left) or same(rb[0],anchor_right)) or _caption(u['orig']) or (u['orig'].strip().lower() in ('before','after') and rb[0]>=lane):
                if not same(lo,start) and rb[1]<b[1]+b[3]:continue
                members.append(j)
        if anchors[i] not in members:return None
        groups[i]=[i]+sorted((j for j in members if j!=i),key=lambda j:(baseline(j)[0],boxes[j][0],j))
    return groups


def reviewed_native_step_members(registry,source_id,edition,page,units,steps,view,expected_sha,rect):
    """Exact independently reviewed scope only; changed evidence is held."""
    if (registry.get('schema')!='exact-native-source-step-owner-bands-v1' or
        registry.get('sourceOnly') is not True or registry.get('operationAuthority') is not False):
        raise ValueError('invalid native step source registry')
    scopes=[s for s in registry['scopes'] if s['sourceId']==source_id and s['page']==page]
    if not scopes:return None
    if len(scopes)!=1:raise ValueError('ambiguous native step source scope')
    scope=scopes[0]
    geometry_sha=digest(json.dumps({'view':view,'unitBoxes':[u['boxes'] for u in units]},ensure_ascii=False,separators=(',',':')))
    if (scope['edition']!=edition or scope['nativeSourceSHA']!=expected_sha or scope['nativeGeometrySHA']!=geometry_sha):
        raise ValueError('native step source scope changed')
    result=native_step_members(units,steps,view,expected_sha,rect)
    actual=[{'ordinal':s['ordinal'],'number':s['number'],'sourceSHA':s['sourceSHA'],'members':result[s['ordinal']]} for s in steps] if result else None
    expected=[{k:v for k,v in s.items() if k!='before'} for s in scope['steps']]
    if actual!=expected:raise ValueError('native step source membership changed')
    return result
