import cv2
import numpy as np

img = cv2.imread('public/frames/pink.png')
# Background is likely the top-left pixel
bg_color = img[0, 0]
print(f"Bg color: {bg_color}")

# Create a mask of pixels that are NOT bg_color
# Tolerance of 5
diff = np.abs(img.astype(int) - bg_color.astype(int))
mask = (np.max(diff, axis=2) > 5).astype(np.uint8) * 255

# Morphological close to connect components
kernel = np.ones((5,5), np.uint8)
closed = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)

contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

rects = []
for c in contours:
    x, y, w, h = cv2.boundingRect(c)
    if w > 50 and h > 50:
        rects.append({'x':x, 'y':y, 'w':w, 'h':h})
        
rects.sort(key=lambda r: r['y'])
print("Found regions:")
for i, r in enumerate(rects):
    print(f"Region {i}: x={r['x']}, y={r['y']}, w={r['w']}, h={r['h']}")

