@echo off
cd /d "%~dp0"
echo Optional Wan 2.1 local video generation - NVIDIA CUDA only.
echo Large downloads. Reserve 40 GB free. Model downloads on first generation.
where nvidia-smi >nul 2>&1 || (echo NVIDIA driver not found & pause & exit /b 1)
if not exist .venv\Scripts\python.exe (echo Run start.cmd first & pause & exit /b 1)
.venv\Scripts\python.exe -m venv .wan || (pause & exit /b 1)
.wan\Scripts\python.exe -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu128 || (pause & exit /b 1)
.wan\Scripts\python.exe -m pip install "diffusers>=0.34,<0.37" "transformers>=4.50,<5" accelerate sentencepiece ftfy imageio-ffmpeg imageio protobuf || (pause & exit /b 1)
.wan\Scripts\python.exe -c "import torch;from diffusers import WanPipeline,AutoencoderKLWan;assert torch.cuda.is_available();print('CUDA ready')"
pause
