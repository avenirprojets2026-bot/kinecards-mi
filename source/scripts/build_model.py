"""Construit public/models/membre-inferieur.glb depuis BodyParts3D 3.0 (dossier STL en argument)."""
import sys, json, struct, numpy as np, trimesh, fast_simplification
SRC, OUT = sys.argv[1], sys.argv[2]
# id: (FMA..., couche, triangles max)
P = {
 "os_coxal":([16586],"os",7000),"os_coxal_g":([16587],"os",3500),"sacrum":([16202],"os",7000),"l5":([13076],"os",2200),
 "femur":([24474],"os",6000),"patella":([24486],"os",900),"tibia":([24477],"os",3500),"fibula":([24480],"os",1800),
 "talus":([24482],"os",1400),"calcaneus":([24497],"os",1600),"naviculaire":([24500],"os",800),"cuboide":([24528],"os",800),
 "cuneiformes":([24521,24523,24525],"os",1500),"metatarsiens":([24507,24509,24511,24513,24515],"os",3200),
 "phalanges":([43253,32634,32636,32638,32640,32642,32644,32646,230986,32650,32652,32654,32656,32658],"os",3600),
 "lig_inguinal":([21964],"lien",400),"tractus":([58776],"lien",1500),"tendon_calcaneen":([258847],"lien",700),"lig_plantaire_long":([44249],"lien",400),
 "grand_gluteal":([22328],"sup",2600),"moyen_gluteal":([22330],"prof",2600),"petit_gluteal":([22332],"prof",2200),
 "tfl":([22425],"sup",1500),"sartorius":([22354],"sup",2400),"droit_femoral":([38928],"sup",2600),
 "vaste_lateral":([38930],"sup",3000),"vaste_medial":([38932],"sup",2800),"vaste_intermediaire":([38934],"prof",2600),
 "gracile":([43883],"sup",1800),"long_adducteur":([22456],"sup",1800),"court_adducteur":([22452],"prof",1500),"grand_adducteur":([22459],"prof",3000),
 "pectine":([22450],"sup",1200),"biceps_femoral":([45888,45891],"sup",3000),"semi_tendineux":([22358],"sup",2000),"semi_membraneux":([22448],"prof",2400),
 "iliaque":([22322],"prof",2200),"grand_psoas":([22342],"prof",2400),"piriforme":([22340],"prof",1200),
 "obturateur_interne":([22324],"prof",1800),"obturateur_externe":([22326],"prof",1500),"carre_femoral":([22338],"prof",1000),
 "jumeaux":([22334,22336],"prof",1200),"poplite":([22591],"prof",900),
 "tibial_anterieur":([22544],"sup",1600),"gastrocnemien":([45957,45960],"sup",2800),"soleaire":([22558],"prof",2200),"long_fibulaire":([22552],"sup",1800),
}
nodes,meshes,acc,views,blob=[],[],[],[],b""
def add(b,target):
    global blob
    blob+=b"\0"*(-len(blob)%4); views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(b),target=target)); blob+=b; return len(views)-1
C=None; total=0; info={}
for k,(ids,layer,tri) in P.items():
    m=trimesh.util.concatenate([trimesh.load(f"{SRC}/FMA{i}.stl") for i in ids]); m.merge_vertices()
    n0=len(m.faces)
    if n0>tri:
        v,f=fast_simplification.simplify(m.vertices.astype(np.float32),m.faces.astype(np.int32),target_reduction=1-tri/n0); m=trimesh.Trimesh(v,f,process=True)
    v=np.asarray(m.vertices)[:,[0,2,1]]*[1,1,-1]/100      # Z haut (mm) -> Y haut (dm)
    if C is None: C=v.mean(0)
    v=v-C; f=np.asarray(m.faces)
    c=(v.max(0)+v.min(0))/2; s=float(np.abs(v-c).max())
    q=np.round((v-c)/s*32767).astype("<i2"); q4=np.zeros((len(q),4),"<i2"); q4[:,:3]=q
    a=len(acc); view=add(q4.tobytes(),34962); views[view]["byteStride"]=8
    acc.append(dict(bufferView=view,componentType=5122,normalized=True,count=len(q),type="VEC3",min=(q.min(0)/1).tolist(),max=(q.max(0)/1).tolist()))
    acc.append(dict(bufferView=add(f.astype("<u2").tobytes(),34963),componentType=5123,count=f.size,type="SCALAR"))
    meshes.append(dict(name=k,primitives=[dict(attributes=dict(POSITION=a),indices=a+1)]))
    nodes.append(dict(name=k,mesh=len(meshes)-1,translation=[round(float(x),5) for x in c],scale=[s]*3,extras=dict(couche=layer)))
    total+=len(f); info[k]=(len(f),[round(float(x),2) for x in c])
j=dict(asset=dict(version="2.0",generator="KineCards build_model.py",copyright="BodyParts3D, (c) The Database Center for Life Science, CC BY-SA 2.1 Japan / CC BY 4.0"),
 extensionsUsed=["KHR_mesh_quantization"],extensionsRequired=["KHR_mesh_quantization"],scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(blob))])
J=json.dumps(j,separators=(",",":")).encode(); J+=b" "*(-len(J)%4); blob+=b"\0"*(-len(blob)%4)
open(OUT,"wb").write(struct.pack("<4sII",b"glTF",2,28+len(J)+len(blob))+struct.pack("<I4s",len(J),b"JSON")+J+struct.pack("<I4s",len(blob),b"BIN\0")+blob)
print(total,"triangles"); print(info)
