"""Project the existing plan-only rectangle onto the source PDF, render that rectangle only."""
from pathlib import Path
import sys
ROOT=Path.cwd()
HERE=ROOT/'lenslab'
sys.path.insert(0,str(HERE/'qa-deps'))
import cv2 as cv,numpy as np,fitz,json
cv.setNumThreads(1)
src=ROOT.parent/'2026-12-27-virtual-v2/glb/tour/cache'
dest=HERE/'build/hd'
dest.mkdir(exist_ok=True)
def inset(sheet,rect):
    # Exclude fragments of the page's key map and compass only across clear
    # paper gutters. The architectural footprint plus its door arrow stays intact.
    x0,y0,x1,y1=map(round,[k*2 for k in rect])
    focus=sheet[y0:y1,x0:x1]<246
    def main(mask):
        n=len(mask)
        runs=np.flatnonzero(np.diff(np.r_[False,mask,False])).reshape(-1,2)
        spans=[]
        for a,b in runs:
            if spans and a-spans[-1][1]<14:spans[-1][1]=b
            else:spans.append([a,b])
        i=max(range(len(spans)),key=lambda i:spans[i][1]-spans[i][0])
        a,b=spans[i]
        if b-a<.67*n:return (0,n)
        pad=round(n*.042)
        return (int(max(a-pad,(a+spans[i-1][1])//2 if i else 0)),int(min(b+pad,(b+spans[i+1][0])//2 if i+1<len(spans) else n)))
    left,right=main(focus.any(axis=0))
    top,bottom=main(focus[:,left:right].any(axis=1))
    left,right=main(focus[top:bottom,:].any(axis=0))
    out=fitz.Rect((x0+left)/2,(y0+top)/2,(x0+right)/2,(y0+bottom)/2)
    assert out.width>.66*rect.width and out.height>.66*rect.height
    return out

def convert(pdf):
    name=pdf.stem
    ref=cv.imread(str(ROOT.parents[1]/'assets/property-floorplans'/(name+'-cn-floorplan-display.jpg')),0)
    h,w=ref.shape
    with fitz.open(pdf) as doc:
        page=doc[0]
        pix=page.get_pixmap(matrix=fitz.Matrix(2,2),colorspace=fitz.csGRAY)
        base=np.frombuffer(pix.samples,dtype=np.uint8).reshape((pix.height,pix.width))
        sift=cv.SIFT_create(nfeatures=1700)
        kp,des=sift.detectAndCompute(ref,None)
        kp2,des2=sift.detectAndCompute(base,None)
        hits=[m for m,n in cv.FlannBasedMatcher(dict(algorithm=1,trees=5),dict(checks=60)).knnMatch(des,des2,k=2) if m.distance<.74*n.distance]
        if len(hits)<7:raise ValueError(('features',len(hits)))
        a=np.float32([kp[m.queryIdx].pt for m in hits])
        b=np.float32([kp2[m.trainIdx].pt for m in hits])
        mat,keep=cv.estimateAffinePartial2D(a,b,ransacReprojThreshold=2)
        assert keep.sum()>=7 and abs(mat[1,0])<.009 and .3<mat[0,0]<2.7,(keep.sum(),mat.flatten().tolist())
        x,y=(mat@np.array([.5,.5,1])-.5)/2
        scale=mat[0,0]/2
        clip=fitz.Rect(x,y,x+w*scale,y+h*scale)
        # Cross-check different regions of the plan against the unit's approved preview.
        warp=cv.warpAffine(base,mat,(w,h),flags=cv.WARP_INVERSE_MAP|cv.INTER_LINEAR,borderValue=255)
        score=float(cv.matchTemplate(cv.GaussianBlur(ref,(7,7),2),cv.GaussianBlur(warp,(7,7),2),cv.TM_CCOEFF_NORMED)[0,0])
        assert score>.89 and page.rect.contains(clip), (round(score,3),list(clip))
        clip=inset(base,clip)
        z=2046/max(clip.width,clip.height)
        pix=page.get_pixmap(matrix=fitz.Matrix(z,z),clip=clip,alpha=False)
        pix.save(dest/(name+'.jpg'),jpg_quality=91)
        return [round(score,4),int(keep.sum()),pix.width,pix.height]
if __name__=='__main__':
    ok={}
    for pdf in sorted(src.glob('A?-*-L*.pdf')):
        if len(sys.argv)>1 and pdf.stem not in sys.argv[1:]:continue
        try:ok[pdf.stem]=convert(pdf)
        except Exception as e:print(pdf.stem,str(e)[:95],flush=True)
        if len(ok)%20==0:print('checked',len(ok),flush=True)
    if len(sys.argv)==1:(HERE/'plans.json').write_text(json.dumps(ok))
    print(len(ok),min(ok.values()) if ok else [],sum(p.stat().st_size for p in dest.glob('*.jpg')))
