"""Numerical peak and silence checks using the real offline Web Audio engine."""
import os
from playwright.sync_api import sync_playwright

URL = os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/")

with sync_playwright() as pw:
    kind=os.getenv("BROWSER","chromium")
    options={"executable_path":os.environ["CHROMIUM_PATH"]} if kind=="chromium" and os.getenv("CHROMIUM_PATH") else {}
    with getattr(pw,kind).launch(**options) as browser:
        page=browser.new_page()
        page.goto(URL)
        proof=page.evaluate("""async () => {
          const base=location.pathname.replace(/\\/?$/,'/');
          const {AudioSynth}=await import(base+'src/engine/AudioSynth.ts');
          const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
          const render=async(rate,music,effects,program)=>{
            const offline=new Offline(1,rate*2,rate);
            // OfflineAudioContext has a fixed scheduling origin and starts only
            // after all nodes are wired. Expose that scheduling clock to the
            // same production mixer without changing any Web Audio nodes.
            const facade=new Proxy(offline,{
              get(t,k){
                if(k==='state')return 'running';
                if(k==='currentTime')return 0;
                const v=Reflect.get(t,k,t);
                return typeof v==='function'?v.bind(t):v;
              },
              set(t,k,v){Reflect.set(t,k,v,t);return true;}
            });
            const synth=new AudioSynth(()=>facade,{start:()=>1,stop:()=>{}});
            synth.setVolumes({master:100,music,effects});
            await synth.unlock();
            const extra=program(synth);
            const voices=synth.active.size;
            const x=(await offline.startRendering()).getChannelData(0);
            let peak=0;
            for(let i=0;i<x.length;i++){
              if(!Number.isFinite(x[i]))throw Error('Érvénytelen hangminta');
              peak=Math.max(peak,Math.abs(x[i]));
            }
            return {peak,voices,extra};
          };
          const stress=[];
          // A phase-aligned full 64-source pool is harsher than random combat
          // events and exposes clipping during compressor attack, not just RMS.
          for(const rate of [44100,48000]) for(const wave of ['square','sawtooth']){
            const result=await render(rate,100,100,a=>{
              for(let i=0;i<64;i++)
                if(!a.voice({wave,from:440,to:440,time:.8,amp:.29},.02,false,4))
                  throw Error('A teljes hangforrás-készlet nem tölthető fel');
            });
            stress.push({rate,wave,...result});
          }
          const battle=await render(48000,100,100,a=>{
            a.setScene('boss');
            for(const family of ['fan','ring','beam','cleave','charge','leap','dig','pull','rain','burst']){
              a.play('telegraph',family);
              a.play('activation',family);
            }
            for(const cue of ['hurt','ultimatum','legendary','explosion','shot','heartbeat'])
              a.play(cue);
          });
          const musicOnly=await render(44100,100,0,a=>{a.setScene('menu');return a.play('shot','gun')});
          const effectsOnly=await render(44100,0,100,a=>{a.setScene('menu');return a.play('shot','gun')});
          const muted=await render(44100,0,0,a=>{a.setScene('boss');return a.play('telegraph','beam')});
          return {stress,battle,musicOnly,effectsOnly,muted};
        }""")
        for result in proof["stress"]:
            assert result["voices"] == 64 and 0 < result["peak"] < 0.95, result
        assert 0 < proof["battle"]["peak"] < 0.95 and proof["battle"]["voices"] <= 64, proof
        assert proof["musicOnly"]["extra"] is False and proof["musicOnly"]["peak"] > 0, proof
        assert proof["effectsOnly"]["extra"] is True and proof["effectsOnly"]["peak"] > 0, proof
        assert proof["muted"]["peak"] == 0 and proof["muted"]["extra"] is False, proof
        print(f"{kind}: 64 forrás, valódi Web Audio csúcsszint és 0%-os csatornaizoláció: {proof}")
