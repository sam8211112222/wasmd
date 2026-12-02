#!/usr/bin/env bash
# Download the pretrained ONNX FP32 models from the ONNX Model Zoo mirror
# on Hugging Face. Files that already exist are skipped.
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p models

fetch() {
  local remote="$1" local_name="$2"
  if [[ -s "models/${local_name}" ]]; then
    echo "skip   models/${local_name} (already present)"
    return
  fi
  echo "fetch  models/${local_name}"
  curl -sSL --fail "https://huggingface.co/onnxmodelzoo/${remote}" -o "models/${local_name}.part"
  mv "models/${local_name}.part" "models/${local_name}"
}

fetch "mnist-8/resolve/main/mnist-8.onnx" "mnist.onnx"
fetch "mobilenetv2-7/resolve/main/mobilenetv2-7.onnx" "mobilenetv2.onnx"
fetch "resnet50-v2-7/resolve/main/resnet50-v2-7.onnx" "resnet50.onnx"
# Held-out validation models (not used while designing the method).
fetch "squeezenet1.1-7/resolve/main/squeezenet1.1-7.onnx" "squeezenet.onnx"
fetch "resnet18-v1-7/resolve/main/resnet18-v1-7.onnx" "resnet18.onnx"

# Lightweight ImageNet classifiers (timm exports, opset 17).
for name in lcnet_050 lcnet_100 mobilenetv3_small_075 mobilenetv2_050 shufflenet_v2_x0_5 mnasnet_small tinynet_e; do
  fetch "${name}_Opset17/resolve/main/${name}_Opset17.onnx" "${name}.onnx"
done

ls -l models/*.onnx
shasum -a 256 models/*.onnx
