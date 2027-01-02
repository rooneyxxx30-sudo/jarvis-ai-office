"""Optional CUDA worker. Never contact an inference API."""
import sys, os, json
os.environ['HF_HUB_DISABLE_IMPLICIT_TOKEN']='1'
os.environ['HF_HUB_DISABLE_TELEMETRY']='1'
import torch
if not torch.cuda.is_available():sys.exit(3)
from diffusers import WanPipeline,AutoencoderKLWan
from diffusers.utils import export_to_video
d=json.load(sys.stdin.buffer)
repo='Wan-AI/Wan2.1-T2V-1.3B-Diffusers'
vae=AutoencoderKLWan.from_pretrained(repo,subfolder='vae',torch_dtype=torch.float32,use_safetensors=True)
pipe=WanPipeline.from_pretrained(repo,vae=vae,torch_dtype=torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16,use_safetensors=True)
pipe.enable_model_cpu_offload()
w,h={'9:16':(480,832),'16:9':(832,480),'1:1':(608,608)}[d['ratio']]
from pathlib import Path
from sequence import plan
for i,(prompt,seconds) in enumerate(plan(d['seconds'],d['prompt'])):
 print(f'Wan • {i+1} • {seconds}s',flush=True)
 with torch.inference_mode():
  frames=pipe(prompt=prompt,height=h,width=w,num_frames=seconds*16+1,num_inference_steps=30,guidance_scale=5.0).frames[0]
 export_to_video(frames[:seconds*16],str(Path(sys.argv[1])/f'{i}.mp4'),fps=16)
 del frames
