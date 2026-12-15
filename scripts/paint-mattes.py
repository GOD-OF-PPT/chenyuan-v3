"""Isolate the new characters and keep unscaled production mattes for authoring.
Only selected, size-bounded exports are distributed to the game."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageOps,ImageFilter
import sys,hashlib,os,time
import numpy as np
root=Path(__file__).resolve().parents[1]
stage=root/'output/remake'
sys.path.insert(0,str(stage/'deps'))
import onnxruntime as ort
cuts=stage/'cuts'
cuts.mkdir(exist_ok=True)
network=stage/'models/matte.onnx'
if hashlib.md5(network.read_bytes()).hexdigest()!='6f184e756bb3bd901c8849220a83e38e':
 raise ValueError("Supply the isnet-anime.onnx segmentation checkpoint from rembg.")
opts=ort.SessionOptions()
opts.intra_op_num_threads=5;opts.inter_op_num_threads=1
sess=ort.InferenceSession(str(network),sess_options=opts,providers=['CPUExecutionProvider'])
def matte(image):
 sample=np.asarray(image.convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS),dtype=np.float32)
 sample=sample/np.maximum(np.max(sample),1)-.5
 source=sample.transpose((2,0,1))[None,...].astype('float32')
 result=sess.run([sess.get_outputs()[0].name],{sess.get_inputs()[0].name:source})[0]
 alpha=result[0,0]
 alpha=np.clip((alpha-alpha.min())/max(1e-5,alpha.max()-alpha.min()),0,1)
 alpha=np.clip((alpha-.047)/.912,0,1)
 image=image.convert('RGBA')
 mask=Image.fromarray(np.uint8(alpha*255)).resize(image.size, Image.Resampling.LANCZOS)
 rgb=np.array(image)[:,:,:3].astype(float)
 a=np.asarray(mask).astype(float)[:,:,None]/255
 # Recover edge chroma from a light studio background without leaving a white fringe.
 if np.median(rgb[::9,:15])>205:
  rgb=np.clip((rgb-(1-a)*247)/np.maximum(.48,a),0,255)
 im=Image.fromarray(rgb.astype('uint8'))
 im.putalpha(mask)
 return im
def process():
 for png in sorted((stage/'renders').glob('*.png')):
  name=png.name.rsplit('_',2)[0]
  if name.startswith(('cover','valley','moon','temple','nightroad','shen_scene','cg_')):continue
  path=cuts/(name+'.png')
  if path.exists() or time.time()-png.stat().st_mtime<.45:continue
  print('Matte',name,flush=True)
  try:
   raw=Image.open(png).convert('RGB')
  except OSError:continue
  im=matte(raw)
  im.save(path)
if __name__=='__main__':
 process()
 if '--watch' in sys.argv:
  while not (stage/'stop').exists():
   time.sleep(2);process()

