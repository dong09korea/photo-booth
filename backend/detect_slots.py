import cv2
import numpy as np
import os
import glob

frames_dir = 'd:/사업/가게/사진 프로그램/frontend/public/frames'
for filepath in glob.glob(os.path.join(frames_dir, '*.png')):
    img = cv2.imread(filepath, cv2.IMREAD_UNCHANGED)
    if img is None: continue
    
    h, w = img.shape[:2]
    print(f'\n--- {os.path.basename(filepath)} ---')
    print(f'Size: {w} x {h}')
    
    if img.shape[2] >= 3:
        B = img[:,:,0]
        G = img[:,:,1]
        R = img[:,:,2]
        
        # Checkerboards are usually light grey/white alternating
        grey_mask = (R == G) & (G == B) & (R > 150) & (R < 240)
        
        if img.shape[2] == 4:
            A = img[:,:,3]
            grey_mask = grey_mask & (A == 255)
            
        grey_pixels = np.argwhere(grey_mask)
        if len(grey_pixels) > 0:
            grey_mask_uint8 = (grey_mask * 255).astype(np.uint8)
            kernel = np.ones((15, 15), np.uint8)
            closed = cv2.morphologyEx(grey_mask_uint8, cv2.MORPH_CLOSE, kernel)
            contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            
            rects = []
            for c in contours:
                x, y, w_box, h_box = cv2.boundingRect(c)
                if w_box > 50 and h_box > 50:
                    rects.append({'x':x, 'y':y, 'w':w_box, 'h':h_box})
            
            rects.sort(key=lambda r: r['y'])
            print(f'Found {len(rects)} potential checkerboard slots:')
            for i, r in enumerate(rects):
                print(f"  Slot {i}: x={r['x']}, y={r['y']}, w={r['w']}, h={r['h']}")
        else:
            print('No grey checkerboard pattern found.')
    else:
        print('Not an RGB image.')
