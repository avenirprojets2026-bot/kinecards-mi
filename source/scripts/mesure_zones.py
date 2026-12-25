"""Mesure, pour chaque question de zone, les pixels réellement visibles et le temps de cadrage. Lancer d'abord : npx vite --port 5199"""
import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]); g=b.new_page(viewport={"width":390,"height":390})
    g.goto("http://localhost:5199/index.html")
    r=g.evaluate("""async()=>{document.body.innerHTML='<div id=z style="width:390px;height:390px"></div>';
     const {Viewer}=await import('/src/three/viewer.ts'),{showZone}=await import('/src/ui/Session.tsx'),{QUIZ_ZONES}=await import('/src/data/zones.ts');
     const v=new Viewer(document.getElementById('z'),{motion:false});await v.init();cancelAnimationFrame(v.raf);const out={};
     const cv=document.createElement('canvas');cv.width=cv.height=390;const x=cv.getContext('2d',{willReadFrequently:true});
     for(const z of QUIZ_ZONES){const px=[];let ms=0;for(let k=0;k<5;k++){const t=performance.now();v.randomView(z,showZone(v,z).around);ms=Math.max(ms,performance.now()-t);v.r.render(v.scene,v.cam);x.clearRect(0,0,390,390);x.drawImage(v.r.domElement,0,0,390,390);const d=x.getImageData(0,0,390,390).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i+1]>d[i]*1.5&&d[i+1]>60&&d[i+3]>200)n++;px.push(n)}out[z]=[Math.min(...px),Math.max(...px),Math.round(ms)]}return out}""")
    for k,u in sorted(r.items(),key=lambda e:e[1][0]): print(k,u)
