// 17 rows. Graphic coordinates follow the conventional display order with x reversed.
(() => {
  'use strict'
  const master = BigInt('58931704413564105188939314072790499269582769731394800812888008453093842115075198314594247198002387132760802526176341091805544960288686573898472720749689775778465149799251950548659847046225379915092274862564928365949547524885080921906525708047774564912474407031324466213539954527861489864844556318682195369679998832010715442931423566538578774299302537915185754691227090944')
  const vertex = `precision highp float;
attribute vec2 point;
varying vec2 paper;
void main(){
  gl_Position=vec4(point,0.,1.);
  paper=vec2(19.5,8.5)+point*vec2(21.5,-10.5);
}
`
  const fragment = `precision highp float;
uniform sampler2D nacre, cells;
uniform vec4 run, lamp;
uniform float pixel;
varying vec2 paper;
float sq(float a){return a*a;}
float sat(float x){return clamp(x,0.,1.);}
float peak(float a,float v){return exp2(-v*a*a);}
float hash(vec2 p){
  vec3 h=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yzx+19.19);
  return fract((h.x+h.y)*h.z)-.5;
}
vec4 over(vec4 a, vec4 b){return a+(1.-a.a)*b;}
vec4 put(vec3 c, float a){return vec4(clamp(c,0.,1.)*a,a);}
float infinity(vec2 p){return max(abs(p.x),abs(p.y));}
vec4 cell(vec2 c){
  vec2 uv=(c+.5)/vec2(run.x,17.);
  return texture2D(cells,uv)*step(infinity(uv-.5),.5);
}
float aa;
vec4 graph(vec2 p,vec4 data) {
  vec2 a=abs(fract(p)-.5), d=abs(p-vec2(run.x,17.)*.5)-.5*vec2(run.x,17.);
  float mask=1.-smoothstep(.0,aa,max(d.x,d.y));
  float line=smoothstep(.50-aa,.5,max(a.x,a.y));
  float grid=mask*(.034+.086*line+.091*(1.-smoothstep(-aa,.0,max(d.x,d.y))));
  float spot=1.-smoothstep(.043,.043+.93*aa,length(a));
  grid+=spot*mask*.13;
  // Graph-paper axes with an unnumbered tick at each integer.
  vec2 pc=abs(p-vec2(floor(run.x*.5)+.5,8.5));
  float ax=min(pc.x,pc.y);
  float axes=1.-smoothstep(.0,.96*aa,ax);
  float ticks=(1.-smoothstep(.105,.105+aa,ax))*spot;
  float rim=max(d.x,d.y);
  float edge=1.-smoothstep(.02,.02+aa,abs(rim));
  float top=run.z*(.14*axes*mask+.24*ticks*mask+.045*edge);
  float mat=run.z*grid;
  float mark=data.a*(1.-smoothstep(.364,.364+aa,max(a.x,a.y)));
  return over(put(vec3(.105,.214,.242),mark*.42),put(vec3(.206,.307,.332),top+mat));
}

// Analytic intersection with a prism. A ray to the eye travels across the tile
// as z increases. Cap, fillet, vertical walls and self-occlusion share one depth.
const vec2 view=vec2(.204,.315);
void prism(vec2 p, vec2 c, vec4 d, inout float front, inout vec4 paint){
  if(d.r<.001 || d.b>.999) return;
  float g=d.g, n=hash(c);
  float opening=sin(g*3.14159265);
  float lift=(.016+g*(.565+.196*n)+opening*(.83+.21*n))*(1.-d.b);
  float hw=.470+.027*d.b-.034*opening;
  vec2 o=p-c-.5;
  vec2 entryPoint=(-hw-o)/view, exitPoint=(hw-o)/view;
  float z0=max(max(entryPoint.x,entryPoint.y),0.),z1=min(min(exitPoint.x,exitPoint.y),lift);
  vec2 q=o+view*lift;
  float outside=max(max(-hw-q.x,-hw-q.y),max(o.x-hw,o.y-hw));
  outside=max(outside,(max(entryPoint.x-exitPoint.y,entryPoint.y-exitPoint.x))*.132);
  float coverage=(1.-smoothstep(-aa*.59,aa*.59,outside))*d.x;
  if(coverage<=0. || z1<front-.002)return;
  float r=infinity(q), rim=hw-r;
  float top=smoothstep(-.49*aa,.49*aa,rim);
  float polish=1.-smoothstep(0.,.025+.012*opening+aa*.44,abs(rim));
  vec2 face=abs(q.x)>abs(q.y)?vec2(sign(q.x),0.):vec2(0.,sign(q.y));
  vec2 slope=vec2(n,hash(c.yx+31.));
  vec2 uv=(paper-vec2(19.5,8.5))/vec2(19.5,8.5);
  vec3 normal=normalize(vec3(slope*(.36+.51*opening)+q*.105+face*(.53*polish)+view*(.59-.9*g),1.));
  vec3 light=normalize(vec3(vec2(-.39,-.60)-.33*uv+lamp.xy*1.07,1.));
  vec3 halfV=normalize(light+vec3(-view,1.));
  float nl=dot(normal,light),shine=pow(sat(dot(halfV,normal)),66.);
  float band=dot(normal,vec3(.58,-.7,.14))+.24*n-.21*uv.y+.12*uv.x+.56*opening;
  vec3 luster=.031*cos(vec3(5.6,6.1,7.15)*band+vec3(1.02,3.12,5.12));
  vec3 body=mix(vec3(.863,.855,.835),vec3(.643,.763,.884),smoothstep(.12,.82,uv.x*.41+.52+.48*n));
  vec3 cap=body+vec3(.277*(nl-.64)+.132*n+.215*shine)+luster;
  cap+=vec3(.042,.048,.055)*peak(dot(q,vec2(.82,.38))+.3*n,6.2);
  cap+=polish*vec3(.22*dot(face,-vec2(.6,.83))+.06);
  float sideRun=sat(z1/max(.01,lift));
  vec3 wall=mix(vec3(.081,.127,.207),vec3(.42,.508,.63),sideRun);
  wall+=.128*step(exitPoint.x,exitPoint.y)+.054*n+vec3(.254,.229,.192)*peak(sideRun-.81,271.);
  float grow=g*1.75-.32-.525*(q.x+q.y)+.14*n;
  float line=peak(grow-.46,126.);
  float pearl=smoothstep(.10,.68,grow);
  vec3 ink=vec3(.062,.119,.130)+.022*n+.013*q.y;
  vec3 enamel=mix(ink,mix(wall,cap,top),pearl);
  enamel+=line*vec3(.24,.305,.346)+.23*d.a;
  front=z1;
  paint=over(put(enamel,coverage),paint);
}


// The engraved name spans 38.2652 grid units, centred inside 39 samples.
vec4 shell(vec2 p) {
  p.x-=.3674;
  const vec2 extent=vec2(38.2652,17.);
  vec2 map=clamp(p/extent,vec2(0.),vec2(1.));
  vec2 sampleStep=pixel*.255/extent;
  vec4 coat=.25*(texture2D(nacre,map+sampleStep)+texture2D(nacre,map-sampleStep)
              +texture2D(nacre,map+sampleStep*vec2(-1.,1.))+texture2D(nacre,map+sampleStep*vec2(1.,-1.)));
  vec2 edge=abs(p-.5*extent)-.5*extent;
  float cov=coat.a*(1.-smoothstep(-.5*pixel,.5*pixel,max(edge.x,edge.y)));
  if(cov<=.0001)return vec4(0.);
  vec3 base=coat.rgb/max(.0039,coat.a);
  vec2 v,uv=(p-.5*extent)/(.5*extent);
  float crease,noise=0.;
  // Same 1 in both places, with the identical cut and polished ridge.
  bool second=p.x>17.72;
  if(second) p.x-=18.5;
  if(p.x<5.2) {
    float f=p.x-4.92+3.36*p.y/17.;
    float m=sign(f)*(.21+.099*cos(.47*p.y+.24*p.x));
    float cut=p.y-5.06+p.x*1.02846;
    v=vec2(m+.18*sin(.34*p.y-.31)+.21*f,.19765*m+.136*cos(.42*p.y-.83)+.05*f);
    if(cut<0.)v-=vec2(.28,.45);
    crease=min(abs(f),abs(cut));
  } else {
    mat2 basis=mat2(-.8,.6,.6,.8);
    // The upright 7 and the K's inlaid arms share local surface coordinates.
    if(second)basis=mat2(1.);
    vec2 d=second ? p-vec2(6.23,0.) : basis*(p-vec2(12.67349333,-1.00512));
    float split=d.y-.88495*(13.5352-d.x);
    bool cap=split<0.;
    float f=cap?d.y-1.2564-.125*d.x:d.x-7.34186-.354*(17.-d.y);
    float t=3.14159*(cap?d.x/13.5352:clamp((d.y-2.2)/14.8,0.,1.));
    float slope=sign(f)*(.282+.15*sin(t-.38))+.139*f;
    v=cap?vec2(-.125*slope-.17*cos(t),slope-.14*sin(t)):vec2(slope+.10*cos(t),.354*slope+.087*cos(t));
    vec2 a=floor(d+(cap?vec2(-.13,1.):vec2(1.,.354))*(.104*abs(f)+.014*f*f)*smoothstep(0.,2.11,abs(split)));
    noise=hash(a);
    v=basis*(v+.24*vec2(noise,hash(a+78.)));
    crease=min(abs(split)*.77,abs(f));
  }
  vec3 normal=normalize(vec3(v,1.));
  vec3 L0=vec3(vec2(-.30,-.41)-uv*.34,1.15);
  vec3 L=normalize(L0+vec3(1.38*lamp.xy,0.));
  vec3 H=normalize(L+vec3(0.,0.,1.));
  vec3 H0=normalize(normalize(L0)+vec3(0.,0.,1.));
  float inc=dot(normal,L-normalize(L0));
  float spec=pow(sat(dot(normal,H)),60.+noise*42.)-pow(sat(dot(normal,H0)),60.+noise*42.);
  float shift=dot(uv-lamp.xy*1.13,vec2(.58,.86));
  float seam=peak(crease,58.)*peak(shift,7.);
  float tint=dot(normal,vec3(.86,-.4,.11))+.14*noise+.21*uv.y;
  float arc=tint+.72*inc+.17*dot(lamp.xy,vec2(.81,.54));
  vec3 spectrum=vec3(-.062,.093,.092)*(peak(arc-.24,22.)-peak(tint-.24,22.))
               +vec3(.112,.058,-.068)*(peak(arc+.21,25.)-peak(tint+.21,25.))
               +vec3(.101,-.030,.067)*(peak(arc-.69,24.)-peak(tint-.69,24.));
  float glint=seam+.38*peak(shift+.38*noise,31.);
  return put(base+.146*inc+.108*spec+.132*glint*sat(length(lamp.xy)*2.)+.45*spectrum,cov);
}
void main(){
  float scale=max(1.,run.x/39.);
  aa=pixel*scale;
  vec2 p=(paper-vec2(19.5,8.5))*scale+vec2(run.x*.5,8.5);
  vec2 c=floor(p), f=fract(p);
  vec4 d=cell(c);
  vec4 plate=vec4(0.);
  if(d.b>.0)plate=shell(paper);
  if(d.b>.999) {
    gl_FragColor=plate;
    return;
  }
  vec4 base=vec4(0.);
  if(run.z>.0)base=graph(p,d);
  float depth=-1.;
  vec4 solid=vec4(0.);
  prism(p,c,d,depth,solid);
  if(f.x>.655)prism(p,c+vec2(1.,0.),cell(c+vec2(1.,0.)),depth,solid);
  if(f.y>.517)prism(p,c+vec2(0.,1.),cell(c+vec2(0.,1.)),depth,solid);
  if(f.x>.655 && f.y>.517)prism(p,c+1.,cell(c+1.),depth,solid);
  // A cutting front seats individual tiles. It trims outside corners, fills inside
  // corners and closes their seams. It never spins or translates the finished K.
  if(d.b>0.) {
    float s=(d.b*1.18-.09)-dot(f,vec2(.56,.44));
    float unionEdge=smoothstep(-aa,aa,s);
    solid=mix(solid,plate,unionEdge);
    solid.rgb+=vec3(.11,.128,.117)*peak(s,137.)*solid.a;
  }
  gl_FragColor=over(solid,base);
}
`
  const clamp = v => Math.min(1,Math.max(0,v))
  const ease = t => t*t*(3-2*t)
  const phase = (v,a,b) => ease(clamp((v-a)/(b-a)))

  function ink(k,x,row) {
    const y=k+BigInt(row), r=(y%17n+17n)%17n
    // Taking the integer part after division by a power of 2 is an arithmetic shift.
    // The floor of its residue modulo 2 is 0 or 1. Only 1 exceeds one half.
    return Number(( ((y-r)/17n) >> (17n*BigInt(x)+r) ) & 1n)
  }
  function plot(k) {
    const cells=new Uint8Array(106*17)
    let left=106, right=-1
    for(let c=0;c<106;c++) for(let r=0;r<17;r++) {
      if(ink(k,105-c,r)) {
        cells[17*c+r]=1
        left=Math.min(left,c)
        right=Math.max(right,c)
      }
    }
    const width=Math.max(17,right-left+1)
    const start=Math.min(106-width,Math.max(0,Math.floor((left+right+1-width)/2)))
    return {cells,width,start}
  }

  // Use measured advances, including the cost of putting ink on the glass.
  // Empty rows take time too. Every cell in the strip is evaluated.
  function makeEngine(k) {
    const {width,start,cells}=plot(k)
    const count=17*width, stride=width*4
    const state=new Uint8Array(4*count)
    const due=new Float32Array(count), eroded=new Float32Array(count)
    const phaseAge=new Float32Array(count), salt=new Float32Array(count)
    let budget=0
    for(let i=0;i<count;i++) {
      const c=Math.floor(i/17), r=i%17
      salt[i]=Math.sin(93.187*c+17.17*r+5.11*Math.sin(c+r))*.5+.5
      const lit=cells[i+start*17]
      budget+=.83+lit*.72+.09*salt[i]+(r===0?1.65+1.8*Math.cos(1.2*c)**2:0)
      due[i]=budget
      const x=(c+.5)*39/width, y=r+.5
      phaseAge[i]=.0365*x+.020*y+.125*salt[i]+.081*Math.sin(.78*y+x*.45)
    }
    for(let i=0;i<count;i++) due[i]=.04+3.56*due[i]/budget
    const original=k===master
    const uniforms=new Float32Array(8)
    function sample(t,delta,pointer) {
      const focus=pointer&&t>6.97
      const scale=Math.min(1,39/width)
      for(let i=0;i<count;i++) {
        const c=Math.floor(i/17), r=i%17
        const pos=c*4+r*stride
        const ink=cells[i+start*17]
        const x=(c+.5-width*.5)*scale+19.5, y=(r-8)*scale+8.5
        const dist=focus?Math.hypot(x-pointer[0],y-pointer[1]):99
        const target=1-phase(dist,1.1,3.25+.28*salt[i])
        const tau=target>eroded[i]?.064:.23+.071*salt[i]
        eroded[i]+=(target-eroded[i])*(1-Math.exp(-delta/tau))
        const undo=eroded[i]
        const age=t-due[i]
        const h=phase(t,3.83+phaseAge[i],4.58+phaseAge[i])
        const welded=phase(t,4.96+.75*phaseAge[i],5.57+.75*phaseAge[i])
        state[pos]=ink*Math.round(255*phase(age,-.012,.052))
        state[pos+1]=Math.round(255*h*phase(undo,.86,.31))
        state[pos+2]=original?Math.round(255*welded*phase(undo,.29,0)):0
        state[pos+3]=Math.round(255*phase(age,-.024,-.006)*(1-phase(age,.016,.118)))
      }
      const x=pointer?pointer[0]/19.5-1:.32*Math.sin(t*.67)
      const y=pointer?pointer[1]/8.5-1:.27*Math.cos(t*.42)
      uniforms.set([width,t,1-phase(t,3.72,4.38),original?1:0, x,y,
        focus?pointer[0]:-80,focus?pointer[1]:-80])
      return {state, uniforms}
    }
    return {sample,width,state,original,due,cells,start}
  }
  const api={master,plot,ink,vertex,fragment,makeEngine}
  if(typeof module!=='undefined')module.exports=api
  else drawPage(api)
})()


// No dependencies. WebGL is an enhancement to a complete, self-contained still.
function drawPage(api) {
  'use strict'
  const frame=document.querySelector('figure')
  const canvas=frame.querySelector('canvas')
  const still=frame.querySelector('img')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let clean=null, played=false
  function stop() {
    if(clean) clean()
    clean=null
    frame.classList.remove('lit','preparing')
  }
  function start() {
    stop()
    if(reduce.matches) { played=true; return }
    try { clean=show() } catch { stop() }
  }
  if(reduce.addEventListener)reduce.addEventListener('change',start)
  else reduce.addListener(start)
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stop()})
  canvas.addEventListener('webglcontextrestored',start)
  function show() {
    let model=api.makeEngine(BigInt(frame.dataset.k))
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,depth:false,antialias:false})
    if(!gl)return
    const program=gl.createProgram()
    for(const [kind,src] of [[gl.VERTEX_SHADER,api.vertex],[gl.FRAGMENT_SHADER,api.fragment]]) {
      const s=gl.createShader(kind)
      gl.shaderSource(s,src)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) {
        gl.deleteShader(s);gl.deleteProgram(program);return
      }
      gl.attachShader(program,s)
      gl.deleteShader(s)
    }
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return}
    gl.useProgram(program)
    const u=key=>gl.getUniformLocation(program,key)
    const run=u('run'), lamp=u('lamp'), pixel=u('pixel')
    const vbo=gl.createBuffer(), a=gl.getAttribLocation(program,'point')
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0)
    const textures=[]
    function texture(unit,key,filter) {
      const tex=gl.createTexture()
      textures.push(tex)
      gl.activeTexture(gl.TEXTURE0+unit)
      gl.bindTexture(gl.TEXTURE_2D,tex)
      for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
      for(const kind of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,kind,filter)
      gl.uniform1i(u(key),unit)
    }
    let live=true,ready=false,shown=false,resize=true,request=0,timer=0,last=0,t=played?12:0,touch=false
    let destination=null,pointer=null,moved=-12
    const listen=(target,key,action)=>target.addEventListener(key,action,{passive:true})
    const unlisten=(target,key,action)=>target.removeEventListener(key,action)
    const on=(key,action)=>listen(window,key,action)
    function schedule(){
      if(!request&&ready&&live&&!document.hidden)request=requestAnimationFrame(paint)
    }
    function wake(){
      clearTimeout(timer)
      schedule()
    }
    function fit(){resize=true;wake()}
    function pause(){
      cancelAnimationFrame(request);clearTimeout(timer);request=0;last=0
    }
    function visibility(){if(document.hidden){pause();release()}else wake()}
    function point(e){
      const b=frame.getBoundingClientRect()
      const x=(e.clientX-b.left)/b.width*38.2652+.3674,y=(e.clientY-b.top)/b.height*17
      if(x<-.5||x>39.5||y<-.5||y>17.5){release();return}
      touch=e.pointerType==='touch'
      destination=[x,y]
      moved=t
      wake()
    }
    function release(){destination=null;touch=false;wake()}
    function paint(now) {
      request=0
      if(!ready||!live||document.hidden)return
      if(resize){
        const rect=canvas.getBoundingClientRect()
        const ratio=Math.min(2.5,devicePixelRatio||1,2304/Math.max(1,rect.width))
        const w=Math.max(1,Math.round(rect.width*ratio)), h=Math.max(1,Math.round(rect.height*ratio))
        if(w!==canvas.width||h!==canvas.height) {
          canvas.width=w;canvas.height=h
          gl.viewport(0,0,w,h)
          gl.uniform1f(pixel,43/w)
        }
        resize=false
      }
      const delta=last?Math.min(.09,(now-last)/1000):0
      last=now;t+=delta
      if(!touch&&t-moved>.62)destination=null
      if(destination){
        if(!pointer) pointer=destination.slice()
        else for(let i=0;i<2;i++)pointer[i]+=(destination[i]-pointer[i])*(1-Math.exp(-delta*25))
      }else pointer=null
      const {state,uniforms}=model.sample(t,delta,pointer)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,model.width,17,0,gl.RGBA,gl.UNSIGNED_BYTE,state)
      gl.uniform4fv(run,uniforms.subarray(0,4))
      gl.uniform4fv(lamp,uniforms.subarray(4))
      gl.drawArrays(gl.TRIANGLES,0,3)
      if(!shown){
        if(gl.getError()!==gl.NO_ERROR||gl.isContextLost()){stop();return}
        frame.classList.remove('preparing')
        frame.classList.add('lit')
        shown=played=true
      }
      if(t<7.45||t-moved<2.3||touch)schedule()
      else timer=setTimeout(schedule,53)
    }
    function activate() {
      if(!live||gl.isContextLost())return
      try {
        texture(0,'nacre',gl.LINEAR)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,still)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
        texture(1,'cells',gl.NEAREST)
        ready=true
        wake()
      } catch {stop()}
    }
    const watch=window.ResizeObserver?new ResizeObserver(fit):null
    watch?.observe(frame)
    const change=new MutationObserver(()=>{
      try {
        model=api.makeEngine(BigInt(frame.dataset.k))
        t=0;last=0;moved=-12;release()
      } catch {stop()}
    })
    change.observe(frame,{attributes:true,attributeFilter:['data-k']})
    for(const key of ['pointermove','pointerdown'])on(key,point)
    for(const key of ['pointercancel','pointerup','blur'])on(key,release)
    on('resize',fit);on('pageshow',fit)
    listen(document,'visibilitychange',visibility)
    if(!played)frame.classList.add('preparing')
    if(still.complete)Promise.resolve().then(()=>still.naturalWidth?activate():stop())
    else {listen(still,'load',activate);listen(still,'error',stop)}
    return ()=>{
      live=false;pause()
      watch?.disconnect();change.disconnect()
      for(const key of ['pointermove','pointerdown'])unlisten(window,key,point)
      for(const key of ['pointercancel','pointerup','blur'])unlisten(window,key,release)
      unlisten(window,'resize',fit);unlisten(window,'pageshow',fit)
      unlisten(document,'visibilitychange',visibility)
      unlisten(still,'load',activate);unlisten(still,'error',stop)
      if(!gl.isContextLost()){
        for(const tex of textures)gl.deleteTexture(tex)
        gl.deleteBuffer(vbo);gl.deleteProgram(program)
      }
    }
  }
  start()
}
