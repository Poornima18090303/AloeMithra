import tensorflow as tf
import keras
import os

MODEL_PATH = "models/effb0_224_fullft_noweights.keras"
OUTPUT_PATH = "models/effb0_224_fullft_noweights.tflite"

print("Loading AloeMithra model...")

model = keras.models.load_model(MODEL_PATH)

print("Model loaded successfully!")

print("Converting model to TensorFlow Lite...")

converter = tf.lite.TFLiteConverter.from_keras_model(model)

# Start with standard floating-point conversion.
converter.optimizations = []

tflite_model = converter.convert()

os.makedirs("models", exist_ok=True)

with open(OUTPUT_PATH, "wb") as f:
    f.write(tflite_model)

print("\nCONVERSION SUCCESSFUL!")
print("Saved at:", OUTPUT_PATH)
print("Model size:", round(len(tflite_model) / (1024 * 1024), 2), "MB")