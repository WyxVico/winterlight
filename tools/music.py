"""Four instrumental carol arrangements. Synthesise our own recordings, including the reverb tail."""
from pathlib import Path
import numpy as np
import subprocess
out=Path(__file__).parent.parent/'public'/'res'
out.mkdir(exist_ok=True)
# Scale degrees, uppercase chords, durations in pulses. A trailing apostrophe raises the octave.
library=[
 ('night',76,3,-2,1,[
 ('C','5:1.5 6:0.5 5'),('C','3:3'),('C','5:1.5 6:0.5 5'),('C','3:3'),
 ('G','9:2 9'),('C','7:3'),('C','8:2 8'),('C','5:3'),
 ('F','6:2 6'),('F','8:1.5 7:0.5 6'),('C','5:1.5 6:0.5 5'),('C','3:3'),
 ('F','6:2 6'),('F','8:1.5 7:0.5 6'),('C','5:1.5 6:0.5 5'),('C','3:3'),
 ('G','9:2 9'),('G','11:1.5 9:0.5 7'),('C','8:3'),('Am','10:3'),
 ('C','8 5 3'),('G','5:1.5 4:0.5 2'),('C','1:3'),('C','0:3')]),
 ('wish',102,3,0,2,[
 ('C','0:2 5'),('C','8 8:0.5 9:0.5 8:0.5 7:0.5'),('F','6 6 6'),
 ('D','9 9:0.5 10:0.5 9:0.5 8:0.5'),('G','7 5 5'),
 ('E','10 10:0.5 11:0.5 10:0.5 9:0.5'),('Am','8 6 5:0.5 5:0.5'),
 ('F','6 9 7'),('C','8:2 5'),('C','8 8 8'),('G','7:2 7'),
 ('Am','8 7 6'),('G','5:2 5'),('C','10 9 8'),('F','12 5 5:0.5 5:0.5'),
 ('G','6 9 7'),('C','8:3')]),
 ('holly',116,4,3,3,[
 ('C','5:1.5 4:0.5 3 2'),('C','1 2 3 1'),('G','2:0.5 3:0.5 4:0.5 2:0.5 3 2'),('C','1 7b 1:2'),
 ('C','5:1.5 4:0.5 3 2'),('Am','1 2 3 1'),('G','2:0.5 3:0.5 4:0.5 2:0.5 3 2'),('C','1 7b 1:2'),
 ('G','2:1.5 3:0.5 4 2'),('C','3:1.5 4:0.5 5 2'),('D','3:0.5 4:0.5 5 6:0.5 7:0.5 8'),('G','7 6 5:2'),
 ('C','5:1.5 4:0.5 3 2'),('C','1 2 3 1'),('F','6:0.5 6:0.5 6:0.5 6:0.5 5 4'),('C','3 2 1:2')]),
 ('pine',85,3,-3,4,[
 ('C','0:2 5'),('C','8:1.5 8:0.5 8'),('C','9:1.5 10:0.5 10'),('G','10:0.5 9:0.5 10:0.5 11:0.5 7:0.5 9:0.5'),('C','8:2 5'),
 ('C','8:1.5 8:0.5 8'),('C','9:1.5 10:0.5 10'),('G','10:0.5 9:0.5 10:0.5 11:0.5 7:0.5 9:0.5'),('C','8:2 12'),
 ('G','12 10 13'),('C','12:1.5 12:0.5 11'),('F','11 9 12'),('G','11:1.5 11:0.5 10'),
 ('C','10 8 11'),('C','10:1.5 10:0.5 9'),('G','9:0.5 8:0.5 9:0.5 10:0.5 7:0.5 9:0.5'),('C','8:3')])]
chords={'C':[36,48,55,60,64,67],'F':[41,48,53,57,60,65],'G':[43,50,55,59,62,65],'Am':[45,52,57,60,64,69],'D':[38,45,54,57,60,62],'E':[40,47,52,56,59,64]}
sr=32000
for name,bpm,beats,key,style,bars in library:
    beat=60/bpm
    buf=np.zeros(int(sr*(len(bars)*beats*beat+3.8)))
    def note(m,offset,vol,length,voice):
        start=int(sr*(offset*beat+.025))
        t=np.arange(min(len(buf)-start,int(sr*(length*beat+2.2))))/sr
        x=2*np.pi*440*2**((m+key-69)/12)*t
        if voice=='box':
            y=np.sin(x)*np.exp(-2.9*t)+.21*np.sin(2.005*x)*np.exp(-5*t)+.24*np.sin(3.984*x)*np.exp(-8*t)+.065*np.sin(6.23*x)*np.exp(-14*t)
        elif voice=='strings':
            y=(np.sin(x)+.46*np.sin(x*1.003)+.23*np.sin(x*2.002))*(1-np.exp(-5*t))*np.exp(-.35*t)
        else:
            y=(np.sin(x)+.24*np.sin(x*1.002))*np.exp(-1.34*t)+.32*np.sin(x*2.0007)*np.exp(-2.7*t)+.1*np.sin(x*3.002)*np.exp(-3.6*t)+.047*np.sin(4.006*x)*np.exp(-5*t)
        y*=np.minimum(1,t/.009)*np.exp(-np.maximum(t-length*beat,0)*4.2)
        buf[start:start+len(t)]+=vol*y
    for j,(keyname,melody) in enumerate(bars):
        bar=j*beats
        chord=chords[keyname]
        note(chord[0],bar,.29,beats,'piano')
        for k in [2,3,4]:
            note(chord[k],bar,.076 if style in (0,3) else .113,beats-.15,'strings')
        pattern=[[1,2,3,4,2,3,4,5],[1,2,3,4,5,4],[1,2,3,4,2,4],[1,3,4,3,2,4,3,4],[1,2,4,3,4,2]][style]
        for u,k in enumerate(pattern):
            note(chord[k],bar+u*.5+.022*(u%2),.15 if u%2 else .19,1.4,'piano')
        at=bar
        for segment in melody.split():
            degree,_,span=segment.partition(':')
            span=float(span or '1')
            if degree!='0':
                d=int(degree.rstrip('b'))-1
                midi=60+12*(d//7)+[0,2,4,5,7,9,11][d%7]-(12 if degree.endswith('b') else 0)
                vol=(.64 if span>=1 else .53)*(.96+.065*np.cos(at*1.35))
                note(midi,at,vol*(.78 if style==0 else 1),span*1.2,'piano')
                note(midi+12,at+.012,vol*[.89,.25,.44,.72,.26][style],span*1.5,'box')
            at+=span
        assert abs(at-bar-beats)<.01
    dry=buf.copy()
    for delay,gain in [(.049,.102),(.136,.094),(.21,.075),(.283,.057),(.401,.049),(.506,.04),(.73,.027),(.818,.022)]:
        count=int(sr*delay)
        buf[count:]+=dry[:-count]*gain
    buf=np.tanh(buf*.81)
    buf*=.86/max(abs(buf))
    data=(buf*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ar',str(sr),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','64k',str(out/('song-'+name+'.mp3'))],input=data,check=True)
    print(name,round(len(buf)/sr,1))
