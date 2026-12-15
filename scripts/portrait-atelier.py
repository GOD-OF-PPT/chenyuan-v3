"""Offline image production. Submit only to the artist's local ComfyUI instance.
The game and ordinary build only use the selected exported WebPs."""
import json, pathlib, sys, time, urllib.request, urllib.error
HERE=pathlib.Path(__file__).resolve().parents[1]
URL="http://127.0.0.1:18674"
MODEL="animagine-xl-4.0-opt.safetensors"
NEG="lowres, bad anatomy, bad hands, malformed limbs, extra fingers, missing fingers, text, letters, watermark, error, missing finger, extra digits, fewer digits, cropped, worst quality, low quality, low score, bad score, average score, signature, logo, username, blurry, photorealistic, chibi, child, western clothes, comic panels, simple shading, cleavage, nudity, nsfw, suggestive"
LOOK="detailed wuxia game illustration, jianghu, traditional chinese painting, ink wash painting, painterly, soft rim light, intricate embroidery, depth of field, dramatic light, masterpiece, high score, great score, absurdres"
def call(method,payload=None):
 req=urllib.request.Request(URL+method, data=None if payload is None else json.dumps(payload).encode("utf8"),headers={"Content-Type":"application/json"})
 with urllib.request.urlopen(req,timeout=40) as r: return json.load(r)
def submit(n):
 def node(typ,**kw):return dict(class_type=typ,inputs=kw)
 a=n['id']
 flow={"1":node("CheckpointLoaderSimple",ckpt_name=MODEL),
       "2":node("CLIPTextEncode",text=n["prompt"]+", "+LOOK,clip=["1",1]),
       "3":node("CLIPTextEncode",text=NEG+", "+n.get("negative",""),clip=["1",1]),
       "4":node("EmptyLatentImage",width=n["w"],height=n["h"],batch_size=1),
       "5":node("KSampler",model=["1",0],positive=["2",0],negative=["3",0],latent_image=["4",0],
           seed=n["seed"],steps=n.get("steps",25),cfg=n.get("cfg",5.2),sampler_name="euler_ancestral",scheduler="normal",denoise=1.0),
       "6":node("VAEDecode",samples=["5",0],vae=["1",2]),
       "7":node("SaveImage",images=["6",0],filename_prefix=a)}
 return call("/prompt",{"prompt":flow})["prompt_id"]
def produce(queue):
 out=HERE/"output/remake/renders"
 out.mkdir(exist_ok=True,parents=True)
 for n in queue:
  if list(out.glob(n['id']+'_0*.png')):continue
  try:pid=submit(n)
  except urllib.error.HTTPError as exc:
   print(exc.read().decode("utf8")[:1200]);raise
  print(n["id"],pid,flush=True)
  while True:
   time.sleep(1.5)
   h=call("/history/"+pid).get(pid)
   if not h:continue
   if not h.get('outputs',{}).get('7'):
    print(h.get('status',{}).get('messages',[])[-2:]);raise RuntimeError("No image created")
   print(h["outputs"]["7"]["images"][0]["filename"],flush=True)
   break
if __name__=="__main__":
 source=HERE/"artwork/inkcast.json"
 only=set(sys.argv[1:])
 produce([n for n in json.loads(source.read_text("utf8")) if not only or n['id'] in only])

