// Где лицо и руки: туда нельзя класть текст, скриншот и линии. Считается прямо на телефоне, фото никуда не уходит.
(()=>{
const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';let tools;
const load=()=>tools||(tools=(async()=>{const v=await import(CDN+'/vision_bundle.mjs'),fs=await v.FilesetResolver.forVisionTasks(CDN+'/wasm');
 const face=await v.FaceDetector.createFromOptions(fs,{baseOptions:{modelAssetPath:'models/face.tflite'},runningMode:'IMAGE',minDetectionConfidence:.45});
 const hand=await v.HandLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:'models/hand.task'},runningMode:'IMAGE',numHands:2,minHandDetectionConfidence:.35});return {face,hand}})().catch(e=>{tools=null;throw e}));
const wait=(p,ms)=>Promise.race([p,new Promise((_,j)=>setTimeout(()=>j(new Error('долго грузится')),ms))]);
async function detect(cv){const t=await wait(load(),15000),out=[];
  for(const d of t.face.detect(cv).detections){const b=d.boundingBox;if(b.width>90)out.push({k:'face',x:b.originX-b.width*.18,y:b.originY-b.height*.62,w:b.width*1.36,h:b.height*1.72})}
  for(const l of t.hand.detect(cv).landmarks){const X=l.map(p=>p.x*1080),Y=l.map(p=>p.y*1920),x=Math.min(...X),y=Math.min(...Y),w=Math.max(...X)-x,h=Math.max(...Y)-y,m=Math.max(w,h)*.14;out.push({k:'hand',x:x-m,y:y-m,w:w+2*m,h:h+2*m})}return out}
// cv 1080×1920; faceTop: где на экране камеры была макушка силуэта (null, если лица в кадре нет).
// После сбоя распознавание не оживает само: пересоздаём и пробуем ещё раз. Не вышло: верим силуэту, серию не блокируем.
let slow=false;
async function zones(cv,faceTop){if(!slow)for(let n=0;n<2;n++)try{return {zones:await detect(cv),sure:true}}catch(e){tools=null;console.warn('распознавание лица:',e.message);if(/долго|import|fetch|load/i.test(e.message)){slow=true;break}}
 return {zones:faceTop==null?[]:[{k:'face',x:270,y:faceTop,w:540,h:620}],sure:false}}
window.Zones={zones,load};
})();
