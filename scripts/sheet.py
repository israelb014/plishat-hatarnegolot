import sys
from PIL import Image
out=sys.argv[1]; fs=sys.argv[2:]
ims=[Image.open(f).convert('RGB').resize((960,540)) for f in fs]
sheet=Image.new('RGB',(1920,540*((len(ims)+1)//2)))
for i,im in enumerate(ims): sheet.paste(im,((i%2)*960,(i//2)*540))
sheet.save(out)
