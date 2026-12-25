"""Zones d'insertion et ligaments de Z-Anatomy, recalés puis plaqués sur nos os.
Usage : build_insertions.py z2.pkl dossier_stl modele_os.glb sortie.glb zones.json"""
import sys,json,struct,pickle,numpy as np,trimesh,fast_simplification
from scipy.spatial import cKDTree
Z=pickle.load(open(sys.argv[1],"rb")); STL,OS,OUT,ZJ=sys.argv[2:6]
r=lambda *a:[x+"r" for x in a]
HAM=r("Long head of biceps femoris.o","Semitendinosus muscle.o","Semimembranosus muscle.o"); QUA=r("Quadriceps femoris muscle.e","Patellar ligament.e"); ILP=r("Iliopsoas muscle.e"); TRI=r("Triceps surae muscle.e")
O={"grand_gluteal":r("Gluteus maximus muscle.o"),"moyen_gluteal":r("Gluteus medius muscle.o"),"petit_gluteal":r("Gluteus minimus muscle.o"),"tfl":r("Tensor fasciae latae.o"),"sartorius":r("Sartorius muscle.o"),"droit_femoral":r("Rectus femoris muscle.o"),"vaste_lateral":r("Vastus lateralis muscle.o"),"vaste_medial":r("Vastus medialis muscle.o"),"vaste_intermediaire":r("Vastus intermedius muscle.o"),"gracile":r("Gracilis muscle.o"),"long_adducteur":r("Adductor longus.o"),"grand_adducteur":r("Adductor magnus.o"),"pectine":r("Pectineus muscle.o"),"biceps_femoral":HAM,"semi_tendineux":HAM,"semi_membraneux":HAM,"iliaque":r("Iliacus muscle.o"),"piriforme":["Piriformis muscle.ol"],"obturateur_interne":r("Obturator internus.o"),"obturateur_externe":r("Obturator externus.o"),"carre_femoral":r("Quadratus femoris muscle.o"),"jumeaux":r("Superior gemellus muscle.o","Inferior gemellus muscle.o"),"poplite":r("Popliteus muscle.o"),"tibial_anterieur":r("Tibialis anterior muscle.o"),"gastrocnemien":r("Lateral head of gastrocnemius.o","Medial head of gastrocnemius.o"),"soleaire":r("Soleus muscle.o","Soleus muscle.o1"),"long_fibulaire":r("Fibularis longus muscle.o")}
T={"grand_gluteal":r("Gluteus maximus muscle.e"),"moyen_gluteal":r("Gluteus medius muscle.e"),"sartorius":r("Sartorius muscle.e"),"droit_femoral":QUA,"vaste_lateral":QUA,"vaste_medial":QUA,"vaste_intermediaire":QUA,"gracile":r("Gracilis muscle.e"),"long_adducteur":r("Adductor longus.e"),"grand_adducteur":r("Adductor magnus.e"),"pectine":["Pectineus muscle.el"],"biceps_femoral":r("Biceps femoris muscle.e"),"semi_tendineux":r("Semitendinosus muscle.e"),"semi_membraneux":r("Semimembranosus muscle.e"),"iliaque":ILP,"grand_psoas":ILP,"piriforme":["Piriformis muscle.el"],"carre_femoral":r("Quadratus femoris muscle.e"),"poplite":r("Popliteus muscle.e"),"tibial_anterieur":r("Tibialis anterior muscle.e","Tibialis anterior muscle.e1"),"gastrocnemien":TRI,"soleaire":TRI}
CR={"crete_externe":r("External abdominal oblique muscle.o4"),"crete_intermediaire":r("Internal abdominal oblique muscle.o3"),"crete_interne":r("Transversus abdominis muscle.o")}
LG={"labrum":["Acetabular labrum.r"],"membrane_obturatrice":["Obturator membrane.r"],"lig_sacro_epineux":["Sacrospinous ligament.r"],"lig_sacro_tuberal":["Sacrotuberous ligament.r"],"aponevrose_plantaire":["Plantar aponeurosis.r"],"symphyse_pubienne":["Pubic symphysis"]}
B={"Femur.r":24474,"Hip bone.r":16586,"Tibia.r":24477,"Fibula.r":24480,"Patella.r":24486,"Calcaneus.r":24497}
TT={k:trimesh.load(f"{STL}/FMA{i}.stl").sample(20000,seed=1) for k,i in B.items()}; tree={k:cKDTree(v) for k,v in TT.items()}
A={k:trimesh.Trimesh(*Z[k],process=False).sample(4000,seed=2)*1000 for k in B}
s,R=1/1.032,np.eye(3); a,b=np.vstack(list(A.values())),np.vstack(list(TT.values())); t=(b.max(0)+b.min(0))/2-s*(a.max(0)+a.min(0))/2
for _ in range(80):
    X,Y=[],[]
    for k in B: d,i=tree[k].query(A[k]*s@R.T+t); q=d<np.quantile(d,.9); X.append(A[k][q]); Y.append(TT[k][i[q]])
    X,Y=np.vstack(X),np.vstack(Y); mx,my=X.mean(0),Y.mean(0); U,S,V=np.linalg.svd((Y-my).T@(X-mx)); D=np.diag([1,1,np.sign(np.linalg.det(U@V))]); R=U@D@V; s=(S*np.diag(D)).sum()/((X-mx)**2).sum(); t=my-s*R@mx
print("échelle",round(s,4))
raw=open(OS,"rb").read(); n=struct.unpack("<I",raw[12:16])[0]; J=json.loads(raw[20:20+n]); BIN=raw[28+n:]
bones={}
for nd in J["nodes"]:
    if nd["extras"]["couche"]!="os": continue
    p=J["meshes"][nd["mesh"]]["primitives"][0]; ac=J["accessors"]; bv=J["bufferViews"]; pa=ac[p["attributes"]["POSITION"]]; o=bv[pa["bufferView"]]["byteOffset"]; v=np.frombuffer(BIN,"<i2",pa["count"]*4,o).reshape(-1,4)[:,:3]/32767*nd["scale"][0]+np.array(nd["translation"])
    ia=ac[p["indices"]]; f=np.frombuffer(BIN,"<u2",ia["count"],bv[ia["bufferView"]]["byteOffset"]).reshape(-1,3); bones[nd["name"]]=trimesh.Trimesh(v,f,process=False)
allb=trimesh.util.concatenate(list(bones.values())); who=np.repeat(list(bones),[len(m.faces) for m in bones.values()])
fv=trimesh.load(f"{STL}/FMA24474.stl").vertices[:,[0,2,1]]*[1,1,-1]/100; C=(fv.max(0)+fv.min(0))/2-np.array(next(x for x in J["nodes"] if x["name"]=="femur")["translation"])
ok=lambda x: x in Z and len(Z[x][1])
def load(ns,sub=None):
    ms=[]
    for x in ns:
        v,f=Z[x]; v=v*1000
        if x.endswith("l") and v[:,0].mean()>0: v=v*[-1,1,1]; f=f[:,::-1]      # zone fournie à gauche seulement : symétrie
        m=trimesh.Trimesh(v*s@R.T+t,f,process=True)
        if sub: vv,ff=trimesh.remesh.subdivide_to_size(m.vertices,m.faces,sub,max_iter=12); m=trimesh.Trimesh(vv,ff,process=True)
        ms.append(m)
    m=trimesh.util.concatenate(ms); return m.vertices[:,[0,2,1]]*[1,1,-1]/100-C,m.faces
nodes,meshes,acc,views,blob=[],[],[],[],b""; tot=0; ZB={}
def add(x,tg):
    global blob
    blob+=b"\0"*(-len(blob)%4); views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(x),target=tg)); blob+=x; return len(views)-1
def node(k,v,f,lay):
    global tot
    c=(v.max(0)+v.min(0))/2; sc=float(np.abs(v-c).max()); q=np.zeros((len(v),4),"<i2"); q[:,:3]=np.round((v-c)/sc*32767); i=len(acc); w=add(q.tobytes(),34962); views[w]["byteStride"]=8
    acc.extend([dict(bufferView=w,componentType=5122,normalized=True,count=len(q),type="VEC3",min=q[:,:3].min(0).tolist(),max=q[:,:3].max(0).tolist()),dict(bufferView=add(f.astype("<u2").tobytes(),34963),componentType=5123,count=int(f.size),type="SCALAR")])
    meshes.append(dict(name=k,primitives=[dict(attributes=dict(POSITION=i),indices=i+1)])); nodes.append(dict(name=k,mesh=len(meshes)-1,translation=[round(float(x),5) for x in c],scale=[sc]*3,extras=dict(couche=lay))); tot+=len(f)
def patch(k,ns,lay):
    miss=[x for x in ns if not ok(x)]
    if miss: print("  absent",k,miss); ns=[x for x in ns if ok(x)]
    if not ns: return
    v,f=load(ns,6); p,d,tri=trimesh.proximity.closest_point(allb,v); near=d<.04; b_,n_=np.unique(who[tri[near]],return_counts=True); ZB[k]=[str(b_[i]) for i in np.argsort(-n_) if n_[i]>.08*near.sum()]
    # on oriente et on garde une seule couche : les zones de la source sont des coques fines à deux faces
    nv=allb.face_normals[tri]; w=v.copy(); w[near]=p[near]+nv[near]*.006; e1,e2=w[f[:,1]]-w[f[:,0]],w[f[:,2]]-w[f[:,0]]; fn=np.cross(e1,e2); keep=(np.einsum("ij,ij->i",fn,nv[f[:,0]]+nv[f[:,1]]+nv[f[:,2]])>0)&(np.linalg.norm(fn,axis=1)>1e-9)
    f=f[keep]; u,inv=np.unique(f,return_inverse=True); w=w[u]; f=inv.reshape(-1,3); assert len(w)<65535
    print(f"  {k:24s} {ZB[k]} écart médian {np.median(d)*100:.1f} mm, collé {near.mean():.0%}, {len(f)} tri"); node(k,w,f,lay)
for k,ns in O.items(): patch("o-"+k,ns,"zone")
for k,ns in T.items(): patch("t-"+k,ns,"zone")
for k,ns in CR.items(): patch(k,ns,"crete")
for k,ns in LG.items():
    v,f=load(ns); v,f=(fast_simplification.simplify(v.astype("f"),f.astype("i"),target_reduction=1-1400/len(f)) if len(f)>1400 else (v,f)); node(k,v,f,"lien"); print("  ligament",k,len(f))
j=dict(asset=dict(version="2.0",generator="KineCards build_insertions.py",copyright="Z-Anatomy (Gauthier Kervyn et al.), CC BY-SA 4.0, derived from BodyParts3D, (c) The Database Center for Life Science"),extensionsUsed=["KHR_mesh_quantization"],extensionsRequired=["KHR_mesh_quantization"],scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(blob)+(-len(blob)%4))])
H=json.dumps(j,separators=(",",":")).encode(); H+=b" "*(-len(H)%4); blob+=b"\0"*(-len(blob)%4)
open(OUT,"wb").write(struct.pack("<4sII",b"glTF",2,28+len(H)+len(blob))+struct.pack("<I4s",len(H),b"JSON")+H+struct.pack("<I4s",len(blob),b"BIN\0")+blob); json.dump(ZB,open(ZJ,"w"),indent=1); print(len(nodes),"maillages",tot,"triangles",len(blob)//1024,"Ko")
