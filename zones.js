// Где лицо и руки: туда нельзя класть текст, скриншот и линии. Считается прямо на телефоне, фото никуда не уходит.
(()=>{
const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';let tools;
const load=()=>tools||(tools=(async()=>{const v=await import(CDN+'/vision_bundle.mjs'),fs=await v.FilesetResolver.forVisionTasks(CDN+'/wasm');
 const face=await v.FaceDetector.createFromOptions(fs,{baseOptions:{modelAssetPath:'models/face.tflite'},runningMode:'IMAGE',minDetectionConfidence:.45});
 const hand=await v.HandLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:'models/hand.task'},runningMode:'IMAGE',numHands:2,minHandDetectionConfidence:.35});return {face,hand}})().catch(e=>{tools=null;throw e}));
// cv 1080×1920; known: поза, если распознавание не загрузилось
async function zones(cv,pose){const out=[];
 try{const t=await load();for(const d of t.face.detect(cv).detections){const b=d.boundingBox;if(b.width>90)out.push({k:'face',x:b.originX-b.width*.18,y:b.originY-b.height*.62,w:b.width*1.36,h:b.height*1.72})}
  for(const l of t.hand.detect(cv).landmarks){const X=l.map(p=>p.x*1080),Y=l.map(p=>p.y*1920),x=Math.min(...X),y=Math.min(...Y),w=Math.max(...X)-x,h=Math.max(...Y)-y,m=Math.max(w,h)*.14;out.push({k:'hand',x:x-m,y:y-m,w:w+2*m,h:h+2*m})}
  return {zones:out,sure:true}}
 catch(e){console.warn('распознавание лица не загрузилось',e);return {zones:/^place/.test(pose)?[]:[{k:'face',x:270,y:pose==='peek'?1080:600,w:540,h:900}],sure:false}}}
window.Zones={zones,load};
})();
