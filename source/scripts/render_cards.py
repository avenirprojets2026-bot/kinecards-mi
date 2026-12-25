"""Illustrations des cartes, rendues depuis le modèle 3D. Lancer d'abord : npx vite --port 5199"""
import base64
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]); g=b.new_page(viewport={"width":380,"height":430})
    g.goto("http://localhost:5199/icon-192.png")
    g.goto("http://localhost:5199/index.html"); 
    r=g.evaluate("""async()=>{document.body.innerHTML='<div id=z style="width:380px;height:430px"></div>';
     const {Viewer}=await import('/src/three/viewer.ts'),{COLLECT,S,STRUCTS}=await import('/src/data/structures.ts');
     const v=new Viewer(document.getElementById('z'),{motion:false});await v.init();cancelAnimationFrame(v.raf);const out={};
     const post=['grand_gluteal','biceps_femoral','semi_tendineux','semi_membraneux','piriforme','obturateur_interne','carre_femoral','jumeaux','poplite','gastrocnemien','soleaire','tendon_calcaneen','sacrum','n_sciatique','n_tibial','n_cutane_post','n_gluteal_sup','n_carre_femoral','n_pudendal','n_sural','a_gluteale_sup','a_gluteale_inf','a_poplitee','a_tibiale_post','a_fibulaire','a_circonflexe_med','v_poplitee','v_tibiales_post','v_fibulaires','v_petite_saphene','lig_sacro_epineux','lig_sacro_tuberal','queue_de_cheval'],lat=['moyen_gluteal','petit_gluteal','tfl','tractus','vaste_lateral','long_fibulaire','calcaneus','talus','cuboide','n_fibulaire_commun','n_fibulaire_superficiel','n_cutane_lateral','labrum'];
     const ctx={Bassin:['os_coxal','sacrum','femur'],Hanche:['os_coxal','femur','sacrum'],Cuisse:['os_coxal','femur','patella','tibia'],Genou:['femur','tibia','fibula'],Jambe:['tibia','fibula','calcaneus'],Pied:[],Rachis:['l5','sacrum','os_coxal']};
     for(const s of STRUCTS.filter(x=>x.quiz||x.layer==="crete")){const bone=s.layer==='os',thin=['nerf','artere','veine'].includes(s.layer)||s.id==='aponevrose_plantaire';v.only=new Set(bone?[s.id]:[s.id,...(s.layer==='crete'?['os_coxal','sacrum','crete_externe','crete_intermediaire','crete_interne']:s.region==='Pied'&&thin?['tibia','talus','calcaneus','metatarsiens','phalanges','cuneiformes','cuboide','naviculaire']:thin&&s.region!=='Rachis'?['os_coxal','sacrum','femur','patella','tibia','fibula','talus','calcaneus','metatarsiens','phalanges','cuneiformes','cuboide','naviculaire']:ctx[s.region])]);v.sel=null;v.apply();
      for(const[id,m]of v.mesh)if(m.visible&&id!==s.id&&!(s.layer==='crete'&&id.startsWith('crete'))){m.material.transparent=true;m.material.opacity=.3;m.material.depthWrite=true;m.material.needsUpdate=true}
      const az=post.includes(s.id)?2.75:lat.includes(s.id)?-1.15:s.region==='Pied'?.9:-.45;v.frame([s.id],az,s.region==='Pied'?.4:.1,bone?1.05:.82,true);out[s.id]=v.shot();
      for(const m of v.mesh.values()){m.material.transparent=false;m.material.opacity=1;m.material.needsUpdate=true}}
     return out}""")
    for k,u in r.items(): open(f"public/cards/{k}.webp","wb").write(base64.b64decode(u.split(",")[1]))
    print(len(r))
