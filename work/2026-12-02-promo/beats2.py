import numpy as np, scipy.signal as sg, scipy.io.wavfile as wf
env=np.load('env.npy'); fps=22050/256
# refine tempo 58..66 on first 45 s, then phase by comb sum
seg=env[:int(45*fps)]
best=None
for bpm in np.arange(59,65,0.05):
    per=60/bpm*fps/2      # eighth-note grid
    for ph in np.arange(0,per,1.0):
        idx=np.arange(ph,len(seg)-1,per); i=idx.astype(int); v=seg[i].sum()/len(i)
        if best is None or v>best[0]: best=(v,bpm,ph/fps)
print('best eighth grid: score %.2f bpm %.2f phase %.3f s'%best)
_,bpm,ph=best; per=30/bpm
# which eighths are the strong ones (quarter beats / bar downbeats)? print mean onset strength by position modulo 8
g=np.arange(ph,45,per); st=np.array([env[int(t*fps)-1:int(t*fps)+3].max() for t in g])
for m in (2,4,8):
    print('mod',m,[round(float(st[k::m].mean()),2) for k in range(m)])
print('grid times 0-14 s:',[round(float(t),2) for t in g if t<14])
print('strength:',[round(float(s),1) for s,t in zip(st,g) if t<14])
# vocal entry: voice-band energy at 0.1 s steps from 7 to 11 s
sr,x=wf.read('song.wav'); x=x.astype(np.float32)/32768
f,t,Z=sg.stft(x,sr,nperseg=1024,noverlap=768); A=np.abs(Z)**2; e=A[(f>=300)&(f<3000)].sum(0)
w=int(0.1*fps); print('voice dB 7.0-11.0:',[int(round(10*np.log10(e[i:i+w].mean()+1e-12))) for i in range(int(7*fps),int(11*fps),w)])
