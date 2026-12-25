import bpy,re,pickle,json,numpy as np
bpy.ops.wm.open_mainfile(filepath='zanat/Z-Anatomy/Startup.blend')
dg=bpy.context.evaluated_depsgraph_get()
def get(n):
    o=bpy.data.objects[n]; e=o.evaluated_get(dg); m=e.to_mesh(); m.calc_loop_triangles(); v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v);t=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',t);v=v.reshape(-1,3);M=np.array(o.matrix_world);v=v@M[:3,:3].T+M[:3,3];e.to_mesh_clear();return v,t.reshape(-1,3)
pat=r'(?i)glute|tensor fas|sartor|rectus fem|vastus|gracil|adductor (long|brev|magn)|pectin|biceps fem|semi(tend|mem)|iliac|iliops|psoas|piriform|obturator|quadratus fem|gemell|poplit|tibialis ant|gastroc|soleus|(fibularis|peroneus) long|abdominal oblique|transversus abd|quadriceps|patellar lig|triceps surae'
ins={c for c in bpy.data.collections if c.name=='2: Muscular insertions'}
EXTRA=('Piriformis muscle.ol','Piriformis muscle.el','Pectineus muscle.el')
names=[o.name for o in bpy.data.objects if o.name in EXTRA or o.type in('MESH','CURVE') and (any(c in ins for c in o.users_collection) and re.search(pat,o.name) and re.search(r'\.[oe]\d?r$',o.name) or o.name in('Acetabular labrum.r','Obturator membrane.r','Sacrospinous ligament.r','Sacrotuberous ligament.r','Plantar aponeurosis.r','Pubic symphysis','Femur.r','Hip bone.r','Tibia.r','Fibula.r','Patella.r','Sacrum','Coccyx','Calcaneus.r','Medial cuneiform.r','Medial cuneiform bone.r'))]
o={n:get(n) for n in names}; pickle.dump(o,open('z2.pkl','wb')); print(len(o))
