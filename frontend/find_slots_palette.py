from PIL import Image

img = Image.open('public/frames/pink.png')
print("Mode:", img.mode)
print("Info:", img.info)
if 'transparency' in img.info:
    print("Transparency index/color:", img.info['transparency'])
    # Let's find pixels with this transparency
    trans = img.info['transparency']
    if img.mode == 'P':
        # Get palette
        palette = img.getpalette()
        # Find pixels with index == trans
        w, h = img.size
        min_x, max_x, min_y, max_y = w, 0, h, 0
        found = False
        for y in range(h):
            for x in range(w):
                if img.getpixel((x, y)) == trans:
                    found = True
                    min_x = min(min_x, x)
                    max_x = max(max_x, x)
                    min_y = min(min_y, y)
                    max_y = max(max_y, y)
        if found:
            print(f"Transparent bbox (P): x={min_x}, y={min_y}, w={max_x-min_x+1}, h={max_y-min_y+1}")
            
    elif img.mode == 'RGB':
        # Trans is a tuple of (r, g, b)
        w, h = img.size
        for y in range(h):
            for x in range(w):
                if img.getpixel((x, y)) == trans:
                    print(f"Found transparent pixel at {x}, {y}")
                    break
            else:
                continue
            break
