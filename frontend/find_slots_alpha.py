import cv2
import numpy as np

print("Opening image...")
img = cv2.imread('public/frames/pink.png', cv2.IMREAD_UNCHANGED)
print(f"Shape: {img.shape}")

if img.shape[2] == 4:
    A = img[:,:,3]
    trans_mask = (A < 255).astype(np.uint8) * 255
    contours, _ = cv2.findContours(trans_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    print(f"Found {len(contours)} contours")
    rects = []
    for c in contours:
        x, y, w, h = cv2.boundingRect(c)
        if w > 50 and h > 50:
            rects.append({'x':x, 'y':y, 'w':w, 'h':h})
    
    rects.sort(key=lambda r: r['y'])
    print("Transparent slots:")
    for i, r in enumerate(rects):
        print(f"Slot {i}: x={r['x']}, y={r['y']}, w={r['w']}, h={r['h']}")
else:
    print("No alpha channel found! Finding #e2e8f0 or similar placeholder colors...")
    # Maybe the placeholder in the holes is a specific color?
    # Let's check the most common colors in the image, except the background color.
    pixels = img.reshape(-1, 3)
    colors, counts = np.unique(pixels, axis=0, return_counts=True)
    sorted_idx = np.argsort(-counts)
    print("Top 5 colors:")
    for i in range(5):
        if i < len(colors):
            print(f"Color: {colors[sorted_idx[i]]}, Count: {counts[sorted_idx[i]]}")
