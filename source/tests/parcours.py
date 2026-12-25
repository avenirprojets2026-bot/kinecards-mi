"""Parcours complet dans Chromium sur le dossier dist. Usage : python3 tests/parcours.py [dossier des captures]"""
import sys, json, subprocess, time
from playwright.sync_api import sync_playwright
OUT=sys.argv[1] if len(sys.argv)>1 else "/tmp"; srv=subprocess.Popen(["python3","-m","http.server","8124","-d","dist"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
R=[]; ok=lambda n,c,d="":(R.append((n,bool(c),d)),print("OK " if c else "KO ",n,d))
def px(n):
  from PIL import Image; import numpy as np; a=np.asarray(Image.open(f"{OUT}/{n}.png").convert("RGB")).astype(int)[110:560]; return a[...,0],a[...,1],a[...,2]
def teinte(n): r,v,b=px(n); return int(((r>150)&(r>v*1.7)&(r>b*1.4)).sum()),int(((b>130)&(b>r*1.7)&(b>v*1.15)).sum())
def teal(n): r,v,b=px(n); return int(((v>120)&(v>r*1.5)&(b>r*1.4)).sum())
ST="""()=>new Promise(r=>{const q=indexedDB.open('kinecards',1);q.onsuccess=()=>{const g=q.result.transaction('kv').objectStore('kv').get('kinecards_v2_state');g.onsuccess=()=>{q.result.close();r(JSON.parse(g.result))}}})"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]); U="http://localhost:8124/"
    cx=b.new_context(viewport={"width":390,"height":844},device_scale_factor=1,has_touch=True,is_mobile=True); g=cx.new_page(); err=[]; g.on("pageerror",lambda e:err.append(str(e))); g.on("console",lambda m:m.type=="error" and err.append(m.text))
    shot=lambda n,**k:g.screenshot(path=f"{OUT}/{n}.png",**k); st=lambda:(g.wait_for_timeout(400),g.evaluate(ST))[1]
    btn=lambda t,**k:g.get_by_role("button",name=t,**k); tab=lambda t:g.locator("nav button",has_text=t).click()
    # migration V1 par le vrai stockage V1
    data=json.load(open("src/data/content.json"))["cards"]; g.goto(U+"icon-192.png"); now=int(time.time()*1000)
    g.evaluate("v=>localStorage.setItem('kinecards_mi_v2',JSON.stringify(v))",{"atp":200,"boosters":3,"best":40,"owned":{data[0]["v1"]:2},"srs":{c["v1"]:{"box":2,"due":now-1000} for c in data[:6]}})
    g.goto(U); g.wait_for_selector(".welcome"); ok("Migration V1 annoncée","6 fiches" in g.inner_text(".welcome")); shot("01-accueil-premier")
    g.fill("#nm","Sarah"); g.evaluate("()=>{}"); d=time.strftime("%Y-%m-%d",time.localtime(time.time()+12*86400)); g.fill("#ex",d); btn("C'est parti").click(); g.wait_for_selector(".hero canvas"); g.wait_for_timeout(2500); shot("02-accueil"); 
    btn("Commencer ma séance").click(); g.wait_for_selector(".play")
    # séance complète avec erreurs volontaires
    modes=set(); n=0; les=0
    while n<60 and g.locator(".end .huge").count()==0:
      n+=1; g.wait_for_timeout(120); m=g.locator(".meta span").nth(1).inner_text(); modes.add(m); q=g.locator(".q").inner_text()
      if m=="Flashcards": g.locator(".front").click(); g.wait_for_timeout(650); (n<20 and shot("05-flashcard")); g.locator(".rate button").nth(2 if n%3 else 0).click(); continue
      if m in("QCM","Nommer en 3D"):
        if "3D" in m: g.wait_for_selector(".stage canvas"); g.wait_for_timeout(1500); shot("06-nommer-3d")
        g.locator(".choices button").nth(n%4).click()
      elif m=="Vrai ou faux": g.locator(".two button").nth(n%2).click()
      elif m=="Réponse écrite": g.fill("#w","réponse test"); btn("Vérifier").click()
      elif m=="Réponses multiples": g.locator(".choices button").first.click(); btn("Valider").click()
      elif m=="Toucher en 3D":
        g.wait_for_timeout(1500); bx=g.locator(".stage canvas").bounding_box(); g.touchscreen.tap(bx["x"]+bx["width"]/2,bx["y"]+bx["height"]/2); g.wait_for_timeout(300)
        if g.locator(".lesson").count()==0: btn("Je ne la trouve pas").click()
      g.wait_for_selector(".lesson"); ko=g.locator(".lesson.ko").count()
      if ko and not les: les=1; g.wait_for_timeout(500); shot("04-mini-lecon",full_page=True); ok("Mini-leçon après erreur","Bonne réponse" in g.inner_text(".lesson"))
      btn("Continuer",exact=True).click()
    ok("Séance terminée",g.locator(".end .huge").count()==1,f"{n} questions, modes : {', '.join(sorted(modes))}"); shot("07-bilan"); s=st(); ok("Réponses enregistrées",len(s["log"])==n,str(len(s["log"]))); ok("Carnet d'erreurs alimenté",len(s["errors"])>0)
    btn("Terminer").click(); g.wait_for_selector(".hero"); 
    g.locator(".goals .gold").first.click() if g.locator(".goals .gold").count() else None
    # atlas
    tab("Atlas"); g.wait_for_selector(".atlas canvas"); g.wait_for_timeout(2500); shot("08-atlas"); bx=g.locator(".atlas canvas").bounding_box()
    for dy in(.3,.35,.4,.25,.5):
      g.touchscreen.tap(bx["x"]+bx["width"]*.47,bx["y"]+bx["height"]*dy); g.wait_for_timeout(500)
      if g.locator(".info").count(): break
    ok("Sélection au toucher",g.locator(".info").count()==1,g.inner_text(".info h2") if g.locator(".info").count() else ""); g.wait_for_timeout(500); shot("09-atlas-muscle")
    btn("Isoler").click(); g.wait_for_timeout(500); shot("10-atlas-isole"); btn("Tout réinitialiser").click(); btn("Couches").click(); btn("Os seuls").click(); g.locator(".panel input[role=switch]").check(); g.wait_for_timeout(500); shot("11-atlas-couches"); btn("Couches").click(); g.wait_for_timeout(900); shot("11b-maitrise")
    btn("Rechercher").click(); g.fill("#as","sciatiq"); g.fill("#as","piri"); btn("Piriforme").first.click(); g.wait_for_timeout(1500); ok("Recherche dans l'atlas",g.inner_text(".info h2")=="Piriforme"); shot("12-atlas-piriforme")
    # nerfs et vaisseaux
    btn("Tout réinitialiser").click(); btn("Couches").click(); btn("Nerfs et vaisseaux").click(); btn("Couches").click(); g.wait_for_timeout(1500); shot("12b-nerfs-vaisseaux")
    btn("Rechercher").click(); g.fill("#as","nerf sciatique"); btn("Nerf sciatique").first.click(); g.wait_for_timeout(1500); ok("Fiche du nerf sciatique","L4 à S3" in g.inner_text(".info") and "Semi-tendineux" in g.inner_text(".info")); shot("12c-sciatique")
    g.locator(".links button",has_text="Semi-tendineux").click(); g.wait_for_timeout(700); btn("Voir son nerf").click(); g.wait_for_timeout(1500); ok("Du muscle à son nerf",g.inner_text(".info h2")=="Nerf sciatique"); shot("12d-duo"); btn("Tout réinitialiser").click(); g.wait_for_timeout(900); shot("12e-tout")
    tab("Entraînement"); g.get_by_role("group",name="Chapitres").get_by_role("button",name="Nerfs & vaisseaux").click(); g.locator(".make .big").click(); g.wait_for_selector(".stage canvas"); g.wait_for_timeout(1800); shot("12f-question"); g.locator(".choices button").first.click(); g.wait_for_selector(".lesson"); btn("Continuer",exact=True).click(); btn("Quitter").first.click(); g.locator(".sheet button",has_text="Quitter").last.click(); ok("Séance nerfs et vaisseaux",st()["log"][-1]["id"][:5] in("3D-n_","3D-a_","3D-v_","3D-qu"))
    # insertions
    tab("Atlas"); g.wait_for_timeout(1500); btn("Rechercher").click(); g.fill("#as","iliaque"); g.locator(".find button",has_text="M. iliacus").click(); g.wait_for_timeout(1200); btn("Voir ses insertions").click(); g.wait_for_timeout(900); ok("Insertions du muscle","Origine" in g.inner_text(".ins")); shot("12g-insertions"); btn("Tout réinitialiser").click(); btn("Couches").click(); g.locator(".panel .chips").first.get_by_role("button",name="Zones d'insertion").click(); btn("Couches").click(); g.wait_for_timeout(1200); shot("12h-zones"); ok("Zones rouges et bleues réellement affichées",min(teinte("12h-zones"))>150,str(teinte("12h-zones")))
    btn("Rechercher").click(); g.fill("#as","lèvre interm"); g.locator(".find button").first.click(); g.wait_for_timeout(1400); ok("Lèvres de la crête iliaque","oblique interne" in g.inner_text(".info")); shot("12i-crete"); btn("Rechercher").click(); g.fill("#as","sacro-tub"); g.locator(".find button").first.click(); g.wait_for_timeout(1400); shot("12j-sacrotuberal")
    tab("Entraînement"); g.get_by_role("group",name="Chapitres").get_by_role("button",name="Zones d'insertion").click(); g.locator(".make .big").click(); g.wait_for_selector(".stage canvas"); g.wait_for_timeout(1800); shot("12k-question-zone"); ok("Zone surlignée dans la question",teal("12k-question-zone")>100,str(teal("12k-question-zone"))); g.locator(".choices button").first.click(); g.wait_for_selector(".lesson"); g.wait_for_timeout(500); g.evaluate("scrollTo(0,0)"); shot("12l-reponse-zone"); btn("Continuer",exact=True).click(); btn("Quitter").first.click(); g.locator(".sheet button",has_text="Quitter").last.click(); ok("Séance zones d'insertion",st()["log"][-1]["id"][:4]=="INS-")
    # corps mystère
    tab("Entraînement"); g.wait_for_timeout(400); shot("13-entrainement",full_page=True)
    for lv in range(4):
      btn("Corps Mystère").click(); g.wait_for_timeout(300); g.locator(".sheet .modes button").nth(lv).click(); g.wait_for_selector(".stage canvas"); g.wait_for_timeout(1800); (lv==0 and shot("14-mystere"))
      for k in range([1,1,3,3][lv]):
        if btn("Je ne le trouve pas").count(): btn("Je ne le trouve pas").click()
        else:
          g.locator(".choices button").first.click()
          if btn("Valider").count(): btn("Valider").click()
        g.wait_for_selector(".lesson"); btn("Continuer",exact=True).click(); g.wait_for_timeout(200)
      btn("Quitter").first.click(); g.locator(".sheet button",has_text="Quitter").click(); g.wait_for_timeout(200)
    ok("Corps Mystère, 4 niveaux",True)
    # chrono
    btn("Défi Chrono").click(); g.wait_for_selector(".choices"); c0=len(st()["log"]); 
    for i in range(4):
      g.locator(".choices button").first.click(); g.wait_for_timeout(150)
      if btn("Continuer",exact=True).count(): t=g.inner_text("header .num"); g.wait_for_timeout(1300); ok("Chrono en pause pendant la correction",t==g.inner_text("header .num")) if i<4 and not any(r[0].startswith("Chrono en") for r in R) else None; btn("Continuer",exact=True).click()
      g.wait_for_timeout(450)
    ok("Chrono enregistre les réponses",len(st()["log"])==c0+4); btn("Quitter").click()
    btn("Classeur").click(); g.fill("#bs","promontoire"); ok("Recherche du classeur",g.locator(".book li").count()>=1,f"{g.locator('.book li').count()} fiches"); g.locator(".book button").first.click(); shot("15-classeur"); g.fill("#bs",""); ok("96 fiches libres",g.locator(".book>li").count()==96)
    btn("Retour").click(); btn("Carnet d'erreurs").click(); g.wait_for_timeout(200); shot("16-erreurs",full_page=True)
    # chaque type de question, lancé depuis Entraînement
    for t in("Flashcards","Réponses multiples","Vrai ou faux","Réponse écrite","Nommer en 3D","Toucher en 3D"):
      tab("Entraînement"); g.get_by_role("group",name="Type de question").get_by_role("button",name=t).click(); g.locator(".make .big").click(); g.wait_for_selector(".play"); l0=len(st()["log"]); g.wait_for_timeout(1500 if "3D" in t else 100); shot("05-"+t.replace(" ","-").lower())
      if t=="Flashcards": g.locator(".front").click(); g.wait_for_timeout(700); shot("05-flash-verso"); ok("Quatre échéances affichées",g.locator(".rate small").count()==4,g.inner_text(".rate").replace("\n"," ")); g.locator(".rate button").nth(2).click()
      else:
        if t=="Réponses multiples": g.locator(".choices button").first.click(); btn("Valider").click()
        elif t=="Vrai ou faux": g.locator(".two button").first.click()
        elif t=="Réponse écrite": g.fill("#w","xx"); btn("Vérifier").click()
        elif t=="Nommer en 3D": g.locator(".choices button").first.click()
        else: ok("Toucher en 3D : la réponse n'est pas surlignée",g.locator(".lesson").count()==0); btn("Je ne la trouve pas").click(); g.wait_for_timeout(600); shot("05-touche-correction")
        btn("Continuer",exact=True).click()
      ok("Mode "+t,len(st()["log"])==l0+1); btn("Quitter").first.click(); g.locator(".sheet button",has_text="Quitter").last.click(); g.wait_for_selector(".shell")
    tab("Entraînement")
    # examen, interruption, reprise
    tab("Examens"); g.wait_for_timeout(300); shot("17-examens",full_page=True); g.get_by_role("group",name="Nombre de questions").get_by_role("button",name="10",exact=True).click(); btn("Commencer, 10").click()
    for i in range(5): g.locator(".choices button").first.click(); btn("Suivante").click()
    ok("Aucune correction pendant l'examen",g.locator(".good,.bad,.lesson").count()==0); shot("18-examen",full_page=True); g.wait_for_timeout(500); g.reload(); g.wait_for_selector(".shell"); tab("Examens"); btn("Reprendre").click(); ok("Examen repris après fermeture",g.locator(".grid .done").count()==5); btn("Rendre ma copie").click(); g.locator(".sheet .primary").click(); g.wait_for_selector(".score"); shot("19-resultat",full_page=True); ok("Note sur 20","/20" in g.inner_text(".score")); 
    # collection
    tab("Collection"); g.wait_for_timeout(400); own=len(st()["owned"]); btn("Ouvrir un booster").click(); g.wait_for_timeout(500); shot("20-booster"); g.locator(".pack").click(); g.wait_for_timeout(1700); shot("21-carte"); g.locator(".piece.big").click(); g.wait_for_timeout(700); shot("22-carte-verso"); btn("Passer").click(); g.wait_for_timeout(500); shot("23-cinq"); btn("Ranger dans ma collection").click(); g.wait_for_timeout(300); shot("24-collection",full_page=True); ok("Cartes ajoutées",len(st()["owned"])==own+5)
    # profil
    tab("Accueil"); btn("Ouvrir mon profil").click(); g.wait_for_timeout(300); shot("25-stats",full_page=True); btn("Données").click(); 
    with g.expect_download() as dl: btn("Exporter ma progression").click()
    f=f"{OUT}/save.json"; dl.value.save_as(f); btn("Effacer toutes mes données").click(); g.locator(".sheet .danger").click(); g.wait_for_selector(".welcome"); ok("Effacement complet",len(st()["log"])==0); btn("C'est parti").click(); btn("Ouvrir mon profil").click(); btn("Données").click(); g.set_input_files("input[type=file]",f); g.wait_for_timeout(500); ok("Export puis import",len(st()["log"])>n)
    btn("Réglages").click(); btn("Clair").click(); g.wait_for_timeout(300); shot("26-reglages-clair",full_page=True); tab("Accueil"); g.wait_for_timeout(2200); shot("27-accueil-clair",full_page=True); tab("Atlas"); g.wait_for_timeout(1500); shot("28-atlas-clair"); btn_err=None
    # largeurs
    for w,h in((360,740),(390,844),(430,932),(673,841),(841,673),(820,1180),(1280,800),(844,390)):
      g.set_viewport_size({"width":w,"height":h}); bad=[]
      for t in("Accueil","Atlas","Entraînement","Examens","Collection"):
        tab(t); g.wait_for_timeout(500)
        if g.evaluate("document.documentElement.scrollWidth>innerWidth"): bad.append(t)
        if w in(673,841,1280,844) and t in("Accueil","Atlas","Collection"): g.wait_for_timeout(1000); shot(f"w{w}-{t[:4]}")
      ok(f"Pas de débordement à {w}×{h}",not bad,", ".join(bad))
    # hors connexion
    g.wait_for_timeout(1500); g.evaluate("navigator.serviceWorker.ready.then(()=>1)"); g.reload(); g.wait_for_selector(".shell"); cx.set_offline(True); g.reload(); g.wait_for_selector(".shell"); tab("Atlas"); g.wait_for_timeout(2500); ok("Hors connexion, 3D comprise",g.locator(".atlas canvas").count()==1 and g.locator(".wait").count()==0); cx.set_offline(False)
    ok("Aucune erreur JavaScript",not err," | ".join(err[:4]))
    # sans WebGL
    b2=p.chromium.launch(args=["--disable-gpu","--disable-3d-apis"]); h=b2.new_page(viewport={"width":390,"height":844}); h.goto(U); h.get_by_role("button",name="C'est parti").click(); h.locator("nav button",has_text="Atlas").click(); h.wait_for_timeout(800); ok("Sans WebGL, message et repli","pas disponible" in h.inner_text(".atlas"))
finally: srv.kill()
print(sum(r[1] for r in R),"/",len(R)); json.dump(R,open(f"{OUT}/rapport.json","w"),ensure_ascii=False)
