"""Read the plan and the small detached door marker from the same PDF display list.
Both clips keep their source coordinates; no change to any PDF on disk."""
from plans import cv,np,fitz,src,HERE,dest
import json,sys
from concurrent.futures import ProcessPoolExecutor
# Some L-shaped apartments wrap around the legend of the document.
# Split only in those rows; never intersect the detected plan component.
margins={'A1-2-L8':'bottom','A1-4-L1':'bottom','A1-F-L2':'top',
         'A2-4-L1':'bottom','A2-F-L6':'bottom','A2-F-L7':'bottom',
         'A3-2-L8':'bottom','A3-F-L6':'bottom','A3-F-L7':'bottom',
         'A4-2-L8':'bottom','A4-F-L2':'bottom','A4-F-L7':'bottom'}
def windows(fn,main,arrow,mask,x,y,w,h):
    if fn not in margins:return (main,arrow)
    split=int(h*(.90 if margins[fn]=='bottom' else .115))
    piece=mask[y:y+h,x:x+w]
    parts=[]
    for a,b in [(0,split),(split,h)]:
        ys,xs=np.where(piece[max(0,a-3):b+3])
        parts.append(fitz.Rect((x+int(xs.min()))/2,(y+a)/2,(x+int(xs.max())+1)/2,(y+b)/2))
    return (*parts,arrow)

def viewport(pdf):
    fn=pdf.stem
    with fitz.open(pdf) as doc:
        page=doc[0]
        dl=page.get_displaylist()
        pix=dl.get_pixmap(matrix=fitz.Matrix(2,2),alpha=False)
        sheet=np.frombuffer(pix.samples,dtype=np.uint8).reshape((pix.height,pix.width,3))
        ink=cv.cvtColor(sheet,cv.COLOR_RGB2GRAY)<245
        _,labels,components,_=cv.connectedComponentsWithStats(ink.astype('uint8'),8)
        index=1+int(np.argmax(components[1:,4]))
        x,y,w,h,size=map(int,components[index])
        assert 414<x<1060 and 163<y<630 and x+w<1340 and y+h<1112 and w*h>110000,(fn,x,y,w,h,size)
        main=fitz.Rect(x/2,y/2,(x+w)/2,(y+h)/2)
        candidates=[]
        teal=cv.inRange(sheet,(0,65,101),(35,127,148))
        for a,b,c,d,area in cv.connectedComponentsWithStats(teal,8)[2][1:]:
            if not ((9<=c<=16 and 20<=d<=28) or (9<=d<=16 and 20<=c<=28)) or not 112<area<192:continue
            u,v=a+c/2,b+d/2
            distance=max(x-u,u-x-w,y-v,v-y-h)
            if distance>48:continue
            candidates.append(fitz.Rect(int(a)/2,int(b)/2,int(a+c)/2,int(b+d)/2))
        # A2-F-L5 has no detached teal marker in the source document.
        if len(candidates)!=1 and not (fn=='A2-F-L5' and not candidates):raise ValueError((fn,len(candidates),[x,y,w,h]))
        arrow=candidates[0] if candidates else fitz.Rect()
        # Verify the selected rectangle also accounts for the complete approved plan.
        old=cv.imread(str(dest/(fn+'.jpg')),0)
        orig=cv.connectedComponentsWithStats((old<242).astype('uint8'),8)[2][1:]
        px,py,pw,ph,ps=map(float,max(orig,key=lambda box:box[4]))
        assert abs(1-(pw/ph)/(w/h))<.035 and abs(size/(w*h)-ps/(pw*ph))<.08,(fn,round((pw/ph)/(w/h),3),round(size/(w*h)-ps/(pw*ph),3))
        rect=main|arrow
        border=max(rect.width,rect.height)*.038
        whole=rect+(-border,-border,border,border)
        scale=2047/max(whole.width,whole.height)
        # Keep a clean margin around the PDF content even when the compass is on the door's baseline.
        with fitz.open() as out:
            frame=out.new_page(width=whole.width,height=whole.height)
            for box in windows(fn,main,arrow,labels==index,x,y,w,h):
                if box.is_empty:continue
                region=box+(-.9,-.9,.9,.9)
                frame.show_pdf_page(region+(-whole.x0,-whole.y0,-whole.x0,-whole.y0),doc,0,clip=region)
            p=frame.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False)
            root=HERE/'verified'
            root.mkdir(exist_ok=True)
            data=np.frombuffer(p.samples,dtype=np.uint8).reshape((p.height,p.width,3))
            assert 2046<=max(p.width,p.height)<=2048
            assert np.min(data[0])>230 and np.min(data[-1])>230 and np.min(data[:,0])>230 and np.min(data[:,-1])>230
            p.save(root/(fn+'.jpg'),jpg_quality=91)
            return [fn,p.width,p.height, list(main),list(arrow)]
def job(pdf):
    try:return viewport(pdf)
    except Exception as e:return (pdf.stem,str(e)[:135])
if __name__=='__main__':
    files=[f for f in sorted(src.glob('A?-*-L*.pdf')) if len(sys.argv)==1 or f.stem in sys.argv]
    manifest=HERE/'verified.json'
    results=json.loads(manifest.read_text()) if manifest.exists() else {}
    files=[f for f in files if f.stem not in results or f.stem in margins]
    with ProcessPoolExecutor(max_workers=3) as pool:
        for record in pool.map(job,files):
            if len(record)==2:print('check',record)
            else:results[record[0]]=record[1:]
            if len(results)%30==0:print('plans',len(results))
    print('validated',len(results),'of',124)
    if len(sys.argv)==1:(HERE/'verified.json').write_text(json.dumps(results))
