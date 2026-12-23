import base64, io
import numpy as np
from PIL import Image, ImageOps
from core.predictor import MODEL_PATH

try:
    from ai_edge_litert.interpreter import Interpreter
except ImportError:
    import tensorflow as tf
    Interpreter = tf.lite.Interpreter

net = Interpreter(model_path=str(MODEL_PATH.parent / "effb0_cam.tflite"))
net.allocate_tensors()
W = np.load(MODEL_PATH.parent / "cam_weights.npy")

def generate_cam_overlay(pil_image):
    img = pil_image.convert("RGB")
    x = np.array(img.resize((224, 224)), np.float32)[None]
    net.set_tensor(net.get_input_details()[0]["index"], x)
    net.invoke()
    outs = [net.get_tensor(o["index"]) for o in net.get_output_details()]
    p = next(o for o in outs if o.ndim == 2)[0]
    f = next(o for o in outs if o.ndim == 4)[0]
    cam = np.maximum(f @ W[:, int(p.argmax())], 0)
    cam = cam / (cam.max() + 1e-8)

    img.thumbnail((320, 320))
    mask = Image.fromarray((cam * 255).astype(np.uint8)).resize(img.size, Image.BILINEAR)
    heat = ImageOps.colorize(mask, black="blue", mid="yellow", white="red")
    buf = io.BytesIO()
    Image.blend(img, heat, 0.45).save(buf, format="JPEG", quality=90)
    return base64.b64encode(buf.getvalue()).decode()