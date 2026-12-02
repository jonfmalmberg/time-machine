import numpy as np, scipy.signal as sg, scipy.io.wavfile as wf, json
sr,x=wf.read('song.wav'); x=x.astype(np.float32)/32768
hop=256; n=1024
f,t,Z=sg.stft(x,sr,nperseg=n,noverlap=n-hop,window='hann'); M=np.log1p(100*np.abs(Z))
flux=np.maximum(0,np.diff(M,axis=1)).sum(0); flux=np.r_[0,flux]
env=flux-sg.medfilt(flux,31); env=np.maximum(env,0); env/=env.std()+1e-9
fps=sr/hop
# tempo by autocorrelation over the first 60 s
seg=env[:int(60*fps)]; ac=np.correlate(seg,seg,'full')[len(seg)-1:]
bp=np.arange(50,200,0.25); sc=[]
for b in bp:
    lag=60/b*fps; s=0
    for k,w in ((1,1),(2,.5),(4,.25)):
        L=lag*k; i=int(L); fr=L-i
        if i+1<len(ac): s+=w*((1-fr)*ac[i]+fr*ac[i+1])
    sc.append(s)
sc=np.array(sc); top=bp[np.argsort(sc)[::-1][:8]]; print('tempo candidates',top)
np.save('env.npy',env); print('fps',fps)
# loudness and band energies, per 0.5 s, first 45 s
A=np.abs(Z)**2
def band(lo,hi): return A[(f>=lo)&(f<hi)].sum(0)
for name,lo,hi in (('all',0,11000),('low',40,200),('voice',300,3000),('hi',5000,11000)):
    e=band(lo,hi); w=int(0.5*fps); v=[10*np.log10(e[i:i+w].mean()+1e-12) for i in range(0,int(45*fps),w)]
    print(name,' '.join('%3d'%round(a) for a in v))
