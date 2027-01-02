"""Native geometry RED/GREEN witness; synthetic text, no source manual prose."""
import json,unittest
from manual_pdf_native_step_owners import native_step_members,reviewed_native_step_members,digest,source_roster_sha


def unit(s,x,y,w=80,h=10):return {'orig':s,'boxes':[{'x':x,'y':y,'w':w,'h':h}]}
view={'transform':[1,0,0,-1,0,800],'width':600,'height':800}
def rect(u,v):
    q=u['boxes'][0];return [q['x']/600,(800-q['y']-q['h'])/800,q['w']/600,q['h']/800]

class TestNativeStepOwner(unittest.TestCase):
    def fixture(self):
        u=[unit('NOTE:',30,735,30),unit('Step 1:',30,700,40),unit('Step 2:',30,600,40),unit('Context only',100,735,200),unit('Prepare the tool.',100,700,200),unit('Remove the part.',100,600,200),unit('NEXT SECTION:',30,500,120),unit('Step 3:',30,450,40),unit('Inspect the part.',100,450,200),unit('Fig 4: source reference',300,550,150),unit('Fig 2: source reference',300,650,150),unit('A is a registered trademark.',170,20,200)]
        st=[{'ordinal':i,'number':n,'sourceSHA':digest(u[i]['orig']),'role':'indexed-source-step'} for i,n in [(1,1),(2,2),(7,3)]]
        return u,st
    def test_real_geometry_members_not_raw_extract_order(self):
        u,st=self.fixture();old={1:[1],2:list(range(2,7)),7:list(range(7,len(u)))}
        want={1:[1,4,10],2:[2,5,9],7:[7,8]}
        self.assertNotEqual(old,want)
        self.assertEqual(native_step_members(u,st,view,source_roster_sha(u),rect),want)
    def test_stale_overlap_foreign_column(self):
        u,st=self.fixture();self.assertIsNone(native_step_members(u,st,view,'0'*64,rect))
        u[2]['boxes'][0]['x']=350;self.assertIsNone(native_step_members(u,st,view,source_roster_sha(u),rect))
        u,st=self.fixture();u[2]['boxes'][0]['y']=700;self.assertIsNone(native_step_members(u,st,view,source_roster_sha(u),rect))
        u,st=self.fixture();u.append(unit('Second competing owner.',120,700,240));self.assertIsNone(native_step_members(u,st,view,source_roster_sha(u),rect))
    def test_scope_custody(self):
        u,st=self.fixture();sha=source_roster_sha(u);r=native_step_members(u,st,view,sha,rect)
        gj=digest(json.dumps({'view':view,'unitBoxes':[q['boxes'] for q in u]},ensure_ascii=False,separators=(',',':')))
        reg={'schema':'exact-native-source-step-owner-bands-v1','sourceOnly':True,'operationAuthority':False,'scopes':[{'sourceId':'fixture','edition':'e','page':2,'nativeSourceSHA':sha,'nativeGeometrySHA':gj,'steps':[{k:s[k] for k in ('ordinal','number','sourceSHA')}|{'members':r[s['ordinal']]} for s in st]}]}
        self.assertEqual(reviewed_native_step_members(reg,'fixture','e',2,u,st,view,sha,rect),r)
        self.assertIsNone(reviewed_native_step_members(reg,'fixture','e',3,u,st,view,sha,rect))
        with self.assertRaises(ValueError):reviewed_native_step_members(reg,'fixture','other',2,u,st,view,sha,rect)
        u[4]['boxes'][0]['x']+=1
        with self.assertRaises(ValueError):reviewed_native_step_members(reg,'fixture','e',2,u,st,view,sha,rect)

if __name__=='__main__':unittest.main()
