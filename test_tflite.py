import tensorflow as tf
import numpy as np
import keras

KERAS_PATH = "models/effb0_224_fullft_noweights.keras"
TFLITE_PATH = "models/effb0_224_fullft_noweights.tflite"

print("Loading original model...")
keras_model = keras.models.load_model(KERAS_PATH)

print("Loading TensorFlow Lite model...")
interpreter = tf.lite.Interpreter(model_path=TFLITE_PATH)
interpreter.allocate_tensors()

input_details = interpreter.get_input_details()
output_details = interpreter.get_output_details()

print("\nInput details:", input_details)
print("\nOutput details:", output_details)

# Generate a test input
test_image = np.random.rand(1, 224, 224, 3).astype(np.float32)

# Original Keras prediction
keras_prediction = keras_model.predict(test_image, verbose=0)

# TFLite prediction
interpreter.set_tensor(
    input_details[0]["index"],
    test_image
)

interpreter.invoke()

tflite_prediction = interpreter.get_tensor(
    output_details[0]["index"]
)

print("\nKeras prediction:", keras_prediction)
print("TFLite prediction:", tflite_prediction)

difference = np.max(
    np.abs(keras_prediction - tflite_prediction)
)

print("\nMaximum prediction difference:", difference)

if np.allclose(keras_prediction, tflite_prediction, atol=1e-4):
    print("\nSUCCESS: Both models produce matching predictions!")
else:
    print("\nWARNING: Predictions differ. Further investigation needed.")