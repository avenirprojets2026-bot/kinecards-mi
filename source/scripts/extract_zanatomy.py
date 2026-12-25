import bpy,json,re,numpy as np,pickle
bpy.ops.wm.open_mainfile(filepath='zanat/Z-Anatomy/Startup.blend')
names=[o.name for o in bpy.data.objects]
print([n for n in names if re.search('gluteal nerve|Cauda|obturator internus|Sacrum|Hip bone|Coccyx|^Conus|Spinal cord$|Filum|^Tibia|^Patella|^Talus|^Calcaneus|Fibula\.|Inguinal lig|Ilio-?tibial|Acetabular lab|Obturator membrane|Sacrotub|Sacrospin|Iliofemoral|Pubofemoral|Ischiofemoral|Plantar apon|Pubic symph',n) ][:90])
json.dump(names,open('znames.json','w'))
dg=bpy.context.evaluated_depsgraph_get()
def get(n):
    o=bpy.data.objects[n]; e=o.evaluated_get(dg); m=e.to_mesh(); m.calc_loop_triangles(); v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v);t=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',t);v=v.reshape(-1,3);M=np.array(o.matrix_world);v=v@M[:3,:3].T+M[:3,3];e.to_mesh_clear();return v,t.reshape(-1,3)
out={}
for n in names:
    if re.search(r'(?i)(nerve|nerves|arter|vein|Plantar arch|venous arch|Sciatic|Cauda).*',n) and bpy.data.objects[n].type=='CURVE' and not n.endswith('.l') or n in('Femur.r','Hip bone.r','Tibia.r','Fibula.r','Patella.r','Talus.r','Calcaneus.r','Sacrum','Gracilis muscle.r','Inguinal ligament.r') :
        try: out[n]=get(n)
        except Exception as x: print(n,x)
pickle.dump(out,open('z.pkl','wb'));print(len(out),{k:(len(v[1]),v[0].min(0).round(3).tolist(),v[0].max(0).round(3).tolist()) for k,v in out.items() if k in('Femur.r','Tibia.r','Hip bone.r','Talus.r','Femoral nerve.r','Sciatic nerve.r','Femoral artery.r','Cauda equina')})
