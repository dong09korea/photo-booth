from PIL import Image

img = Image.open('public/frames/pink.png')
img = img.convert("RGBA")
w, h = img.size

# Find all pixels with alpha < 255
transparent_pixels = []
for y in range(h):
    for x in range(w):
        r, g, b, a = img.getpixel((x, y))
        if a < 255:
            transparent_pixels.append((x, y))

if not transparent_pixels:
    print("NO TRANSPARENT PIXELS FOUND")
else:
    # Just print the bounding box of ALL transparent pixels
    min_x = min([p[0] for p in transparent_pixels])
    max_x = max([p[0] for p in transparent_pixels])
    min_y = min([p[1] for p in transparent_pixels])
    max_y = max([p[1] for p in transparent_pixels])
    print(f"Global bounding box of transparency: x={min_x}, y={min_y}, w={max_x - min_x + 1}, h={max_y - min_y + 1}")
    
    # Try to find the 4 slots by scanning y lines
    slots = []
    current_slot = None
    for y in range(h):
        row_x = [p[0] for p in transparent_pixels if p[1] == y]
        if row_x:
            min_r_x, max_r_x = min(row_x), max(row_x)
            if not current_slot:
                current_slot = {'x': min_r_x, 'y': y, 'w': max_r_x - min_r_x + 1, 'h': 1}
            else:
                current_slot['h'] += 1
                if min_r_x < current_slot['x']:
                    current_slot['w'] += (current_slot['x'] - min_r_x)
                    current_slot['x'] = min_r_x
                if max_r_x - current_slot['x'] + 1 > current_slot['w']:
                    current_slot['w'] = max_r_x - current_slot['x'] + 1
        else:
            if current_slot:
                slots.append(current_slot)
                current_slot = None
    if current_slot:
        slots.append(current_slot)
        
    for i, s in enumerate(slots):
        if s['h'] > 10:
            print(f"Slot {i}: x={s['x']}, y={s['y']}, w={s['w']}, h={s['h']}")
