"""Ajoute nerfs, artères et veines de Z-Anatomy (CC BY-SA 4.0), recalés sur les os BodyParts3D.
Usage : build_vessels.py z.pkl dossier_stl modele_os.glb sortie.glb   (z.pkl vient de extract_zanatomy.py)"""
import sys,json,struct,pickle,numpy as np,trimesh,fast_simplification
from scipy.spatial import cKDTree
Z=pickle.load(open(sys.argv[1],"rb")); STL,OS,OUT=sys.argv[2:5]
r=lambda *a:[x+".r" for x in a]
P={
"n_femoral":("nerf",r("Femoral nerve","Anterior cutaneous branches of femoral nerve")),
"n_saphene":("nerf",r("Saphenous nerve","Infrapatellar branch of saphenous nerve","Medial crural cutaneous branches of saphenous nerve")),
"n_obturateur":("nerf",r("Obturator nerve","Anterior branch of obturator nerve","Posterior branch of obturator nerve")),
"n_genito_femoral":("nerf",r("Genitofemoral nerve","Genital branch of genitofemoral nerve","Femoral branch of genitofemoral nerve")),
"n_cutane_lateral":("nerf",r("Lateral femoral cutaneous nerve")),
"n_gluteal_sup":("nerf",r("Superior gluteal nerve")),
"n_carre_femoral":("nerf",r("Nerve to quadratus femoris muscle")),
"n_cutane_post":("nerf",r("Posterior femoral cutaneous nerve","Anterior root of posterior femoral cutaneous nerve","Posterior root of posterior femoral cutaneous nerve")),
"n_pudendal":("nerf",r("Pudendal nerve")),
"n_sciatique":("nerf",r("Sciatic nerve")),
"n_tibial":("nerf",r("Tibial nerve")),
"n_fibulaire_commun":("nerf",r("Common fibular nerve")),
"n_fibulaire_superficiel":("nerf",r("Superficial fibular nerve","Dorsal digital branches of superficial fibular nerve")),
"n_fibulaire_profond":("nerf",r("Deep fibular nerve","Muscular branches of deep fibular nerve","Dorsal digital branches of deep fibular nerve")),
"n_sural":("nerf",r("Sural nerve","Medial sural cutaneous nerve","Sural communicating branch of common fibular nerve")),
"n_plantaires":("nerf",r("Medial plantar nerve","Lateral plantar nerve","Common plantar digital branches of lateral plantar nerve","Proper plantar digital branches of lateral plantar nerve","Proper plantar digital branches of medial plantar nerve")),
"queue_de_cheval":("nerf",["Cauda equina"]),
"a_iliaque_commune":("artere",r("Common iliac artery")),"a_iliaque_externe":("artere",r("External iliac artery")),
"a_iliaque_interne":("artere",r("Internal iliac artery","Anterior division of internal iliac artery","Posterior division of internal iliac artery")),
"a_gluteale_sup":("artere",r("Superior gluteal artery")),"a_gluteale_inf":("artere",r("Inferior gluteal artery")),
"a_obturatrice":("artere",r("Obturator artery")),"a_pudendale":("artere",r("Internal pudendal artery")),
"a_femorale":("artere",r("Femoral artery")),"a_femorale_profonde":("artere",r("Deep femoral artery","Perforating femoral arteries")),
"a_circonflexe_lat":("artere",r("Lateral circumflex femoral artery")),"a_circonflexe_med":("artere",r("Medial circumflex femoral artery")),
"a_poplitee":("artere",r("Popliteal artery","Superior lateral genicular artery","Superior medial genicular artery","Middle genicular artery","Inferior lateral genicular artery","Inferior medial genicular artery")),
"a_tibiale_ant":("artere",r("Anterior tibial artery")),"a_tibiale_post":("artere",r("Posterior tibial artery","Calcaneal branches of posterior tibial artery")),
"a_fibulaire":("artere",r("Fibular artery","Calcaneal branches of fibular artery")),"a_dorsale_pied":("artere",r("Dorsalis pedis artery","Arcuate artery","Deep plantar artery")),
"a_plantaires":("artere",r("Medial plantar artery","Lateral plantar artery","Plantar arch","Plantar metatarsal arteries","Common plantar digital arteries","Proper plantar digital arteries")),
"v_iliaque_commune":("veine",r("Common iliac vein")),"v_iliaque_externe":("veine",r("External iliac vein")),"v_iliaque_interne":("veine",r("Internal iliac vein")),
"v_femorale":("veine",r("Femoral vein")),"v_femorale_profonde":("veine",r("Deep femoral vein")),"v_poplitee":("veine",r("Popliteal vein","Genicular veins")),
"v_tibiales_ant":("veine",r("Anterior tibial veins")),"v_tibiales_post":("veine",r("Posterior tibial veins")),"v_fibulaires":("veine",r("Fibular veins")),
"v_grande_saphene":("veine",r("Great saphenous vein")),"v_petite_saphene":("veine",r("Small saphenous vein")),"v_arcade_dorsale":("veine",r("Dorsal venous arch of foot")),
"v_plantaires":("veine",r("Medial plantar veins","Lateral plantar veins","Plantar venous arch")),
}
# --- recalage : similitude (échelle, rotation, translation) par points les plus proches, sur les os communs
B={"Femur.r":24474,"Hip bone.r":16586,"Tibia.r":24477,"Fibula.r":24480,"Patella.r":24486,"Talus.r":24482,"Calcaneus.r":24497}
T={k:trimesh.load(f"{STL}/FMA{i}.stl").sample(20000,seed=1) for k,i in B.items()}; tree={k:cKDTree(v) for k,v in T.items()}
rng=np.random.default_rng(0); A={k:trimesh.Trimesh(*Z[k],process=False).sample(4000,seed=2)*1000 for k in B}
s,R,t=1/1.032,np.eye(3),None; a=np.vstack(list(A.values())); b=np.vstack(list(T.values())); t=(b.max(0)+b.min(0))/2-s*(a.max(0)+a.min(0))/2
for _ in range(80):
    X,Y=[],[]
    for k in B: p=A[k]*s@R.T+t; d,i=tree[k].query(p); q=d<np.quantile(d,.9); X.append(A[k][q]); Y.append(T[k][i[q]])
    X,Y=np.vstack(X),np.vstack(Y); mx,my=X.mean(0),Y.mean(0); U,S,V=np.linalg.svd((Y-my).T@(X-mx)); D=np.diag([1,1,np.sign(np.linalg.det(U@V))]); R=U@D@V; s=(S*np.diag(D)).sum()/((X-mx)**2).sum(); t=my-s*R@mx
print("échelle",round(s,4),"rotation (deg)",round(float(np.degrees(np.arccos((np.trace(R)-1)/2))),2))
for k in B: d,_=tree[k].query(A[k]*s@R.T+t); print(f"  {k:14s} écart médian {np.median(d):.1f} mm, 95 % sous {np.quantile(d,.95):.1f} mm")
# --- même repère que le modèle osseux : on retrouve le centre à partir du fémur du GLB
raw=open(OS,"rb").read(); n=struct.unpack("<I",raw[12:16])[0]; J=json.loads(raw[20:20+n]); nd=next(x for x in J["nodes"] if x["name"]=="femur"); f=trimesh.load(f"{STL}/FMA24474.stl").vertices[:,[0,2,1]]*[1,1,-1]/100; C=(f.max(0)+f.min(0))/2-np.array(nd["translation"])
nodes,meshes,acc,views,blob=[],[],[],[],b""
def add(x,tg):
    global blob
    blob+=b"\0"*(-len(blob)%4); views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(x),target=tg)); blob+=x; return len(views)-1
tot=0
for k,(lay,ns) in P.items():
    miss=[x for x in ns if x not in Z]; 
    if miss: print("absent :",k,miss)
    ms=[trimesh.Trimesh(*Z[x],process=True) for x in ns if x in Z]
    if not ms: continue
    m=trimesh.util.concatenate(ms); L=sum(float(np.linalg.norm(np.ptp(x.vertices,axis=0))) for x in ms); tri=int(min(4200,max(500,L*3600))); v,f=m.vertices.astype("f"),m.faces.astype("i")
    if len(f)>tri: v,f=fast_simplification.simplify(v,f,target_reduction=1-tri/len(f))
    v=(v*1000*s@R.T+t)[:,[0,2,1]]*[1,1,-1]/100-C; c=(v.max(0)+v.min(0))/2; sc=float(np.abs(v-c).max()); q=np.zeros((len(v),4),"<i2"); q[:,:3]=np.round((v-c)/sc*32767)
    i=len(acc); w=add(q.tobytes(),34962); views[w]["byteStride"]=8
    acc+=[dict(bufferView=w,componentType=5122,normalized=True,count=len(q),type="VEC3",min=q[:,:3].min(0).tolist(),max=q[:,:3].max(0).tolist()),dict(bufferView=add(f.astype("<u2").tobytes(),34963),componentType=5123,count=int(f.size),type="SCALAR")]
    meshes.append(dict(name=k,primitives=[dict(attributes=dict(POSITION=i),indices=i+1)])); nodes.append(dict(name=k,mesh=len(meshes)-1,translation=[round(float(x),5) for x in c],scale=[sc]*3,extras=dict(couche=lay))); tot+=len(f)
j=dict(asset=dict(version="2.0",generator="KineCards build_vessels.py",copyright="Z-Anatomy (Gauthier Kervyn et al.), CC BY-SA 4.0, derived from BodyParts3D, (c) The Database Center for Life Science"),extensionsUsed=["KHR_mesh_quantization"],extensionsRequired=["KHR_mesh_quantization"],scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(blob)+(-len(blob)%4))])
H=json.dumps(j,separators=(",",":")).encode(); H+=b" "*(-len(H)%4); blob+=b"\0"*(-len(blob)%4)
open(OUT,"wb").write(struct.pack("<4sII",b"glTF",2,28+len(H)+len(blob))+struct.pack("<I4s",len(H),b"JSON")+H+struct.pack("<I4s",len(blob),b"BIN\0")+blob); print(len(nodes),"structures,",tot,"triangles,",len(blob)//1024,"Ko")
