(() => {
  'use strict'

  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const field = document.querySelector('.entry input')
  const label = field.parentElement
  const alert = document.querySelector('[role="alert"]')
  const html = document.documentElement
  const view = window.visualViewport
  let restore = 0, say = 0, refusal

  function fit() {
    const h = Math.floor(view ? view.height : innerHeight)
    if (view && Math.abs(view.scale - 1) > .05 && document.activeElement === field) return
    const focused = document.activeElement === field
    const compact = focused && (h < 465 || (h < innerHeight - 60 && h < 570))
    const shallow = compact && h < 211 && innerWidth > 430
    html.classList.toggle('compact', compact)
    html.classList.toggle('shallow', shallow)
    if ((focused && h < innerHeight - 5) || compact) html.style.setProperty('--room', h + 'px')
    else html.style.removeProperty('--room')
  }

  function reset() {
    clearTimeout(restore)
    cancelAnimationFrame(say)
    field.removeAttribute('aria-invalid')
    alert.textContent = ''
    if (refusal) refusal.cancel()
  }
  function clear() {
    field.value = ''
    reset()
  }
  function reject(event) {
    if (event.isComposing) return
    event.preventDefault()
    if (event.repeat) return
    clear()
    field.setAttribute('aria-invalid','true')
    say = requestAnimationFrame(() => { alert.textContent = 'Incorrect password.' })
    restore = setTimeout(reset, 1500)
    if (!reduced.matches && label.animate) {
      refusal = label.animate([0, -3.5, 2.5, -1, 0].map(x => ({
        transform:'translateX(' + x + 'px)'
      })), {duration:270, easing:'ease-in-out'})
    }
  }
  // Deliberately outside a form. The only access to the value is an empty assignment.
  field.addEventListener('keydown', event => {
    if (event.key === 'Enter') reject(event)
  })
  field.addEventListener('beforeinput', event => {
    if (event.inputType === 'insertLineBreak' || event.inputType === 'insertParagraph') reject(event)
  })
  field.addEventListener('input', reset)
  field.addEventListener('focus', fit)
  field.addEventListener('blur', () => { clear(); fit() })
  window.addEventListener('pagehide', clear)
  window.addEventListener('pageshow', clear)
  window.addEventListener('resize', fit)
  if (view) view.addEventListener('resize', fit)
  field.disabled = false
  clear()
  fit()

  const frame = document.querySelector('figure')
  const still = frame.querySelector('img')
  const canvas = frame.querySelector('canvas')
  let visited = true // no opening: the mark stands finished from the first frame
  let close
  function start() {
    if (close) close()
    close = null
    frame.classList.remove('lit')
    if (reduced.matches) { visited = true; return }
    try { close = illuminate() } catch { frame.classList.remove('lit') }
  }
  if (reduced.addEventListener) reduced.addEventListener('change', start)
  else reduced.addListener(start)
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    if (close) close()
    close = null
    frame.classList.remove('lit')
  })
  canvas.addEventListener('webglcontextrestored', start)

  // The same two paths as the wordmark. Coordinates are in seventeenths of cap height.
  // A third coordinate lifts each crease. Both sides meet at a narrow polished edge.
  function shellMesh() {
    const v = []
    const put = (p, z, side) => v.push(p[0],p[1],p[2]+z,side)
    function sculpt(points, boundary, triangles) {
      for (const tri of triangles) for (const n of tri) put(points[n],0,0)
      for (let i=0; i<boundary; ++i) {
        const a=points[i], b=points[(i+1)%boundary]
        for (const [p,z] of [[a,0],[b,0],[b,-.074],[b,-.074],[a,-.074],[a,0]]) put(p,z,1)
      }
    }
    sculpt([[0,2.4,.02],[2.07,0,0],[4.92,0,.42],[4.92,17,0],
      [1.56,17,.42],[1.56,3.74,.08],[0,5.06,.18]],7,
      [[2,3,4],[2,4,5],[2,5,6],[2,6,0],[2,0,1]])
    const stemCount = v.length/4
    sculpt([[1.6752,0,.06],[13.5352,0,.03],[13.5352,2.6524,.12],
      [9.0170667,15.7436,0],[7.3418667,17,.22],[5.6666667,14.7664,.02],
      [9.5915,3.49,.06],[1.6752,3.49,0],[0,1.2564,.21],[11.85,2.73,.56]],
      9,Array.from({length:9},(_,i)=>[i,(i+1)%9,9]))
    return { vertices: new Float32Array(v), stemCount, armCount:v.length/4-stemCount }
  }

  const vertex = `
  precision highp float;
  attribute vec4 point;
  uniform float arm, travel, arriving;
  uniform vec4 rotation;
  uniform vec2 lean;
  varying vec2 digit, home;
  varying float edge, joinX;
  void main() {
    digit = point.xy;
    edge = point.w;
    home = digit;
    vec3 p = point.xyz;
    float depth = 0.;
    if (arm > .5) {
      home = mat2(-.8,.6,.6,.8)*digit + vec2(12.67349333,-1.00512);
      vec2 hub = vec2(6.7676,8.5);
      vec2 seat = mat2(-.8,.6,.6,.8)*hub + vec2(12.67349333,-1.00512);
      p.xy -= hub;
      // True rotation about the vertical axis, followed by the 3:4:5 turn.
      p.xz = mat2(rotation.x,-rotation.y,rotation.y,rotation.x)*p.xz;
      p.xy = mat2(rotation.z,rotation.w,-rotation.w,rotation.z)*p.xy;
      p.xy += mix(hub+vec2(6.20+.21*(1.-arriving),-.62*(1.-arriving)),seat,travel);
      p.xy += vec2(.28,-.69)*rotation.y;
      depth = p.z*rotation.y/66.;
    }
    joinX = p.x;
    p.xy -= vec2(8.5);
    p.xy += lean*p.z;
    p.xy -= .5*lean*dot(lean,p.xy);
    depth -= dot(lean,p.xy)/89.;
    gl_Position=vec4(p.xy*vec2(2./23.,-2./23.),0.,1.-depth);
  }`

  const fragment = `
  precision highp float;
  uniform sampler2D nacre, joint;
  uniform float arm, travel, arriving, pixel;
  uniform vec2 lamp, lean;
  uniform vec4 rotation;
  varying vec2 digit, home;
  varying float edge, joinX;

  float glow(float x, float falloff) { return exp2(-x*x*falloff); }
  float hash(vec2 p) {
    vec3 h=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    h+=dot(h,h.yzx+19.19);
    return fract((h.x+h.y)*h.z)-.5;
  }
  // Tangents of the two folded sheets, in local digit coordinates.
  vec2 surface(out float ridge, out float fleck, out float tileEdge) {
    float x=digit.x, y=digit.y;
    fleck=0.;
    tileEdge=0.;
    if (arm<.5) {
      float r=x-(4.92-3.36*y/17.);
      float signum=sign(r)*(.221+.107*cos(.47*y+.24*x));
      vec2 v=vec2(signum+.184*sin(.34*y-.31)+.218*r,
                   .19765*signum+.136*cos(.42*y-.83)+.05*r);
      float flag=y-5.06+x*1.02846;
      if(flag<0.) v-=vec2(.28,.45);
      ridge=min(abs(r),abs(flag));
      return v;
    }
    float split=y-.88495*(13.5352-x);
    bool cap=split<=0.;
    float t=cap ? x/13.5352 : clamp((y-2.2)/14.8,0.,1.);
    float side=cap ? y-1.2564-.125*x : x-7.34186-.354*(17.-y);
    float slope=sign(side)*(.282+.15*sin(3.14159*t-.38))+.139*side;
    float along=cos(3.14159*t);
    vec2 v=cap ? vec2(-.125*slope-.17*along,slope-.14*sin(3.14159*t)) :
                 vec2(slope+.10*along,.354*slope+.087*along);
    ridge=min(abs(split)*.77,abs(side));
    // The inlay follows the sloping face. Each tile has its own normal and rim.
    float d=.104*abs(side)+.014*side*side;
    float wt=smoothstep(0.,.90,x)*smoothstep(0.,.84,y)*
             smoothstep(0.,1.5,17.-y)*smoothstep(0.,2.11,abs(split));
    vec2 grid=digit+(cap ? vec2(-.13,1.) : vec2(1.,.354))*d*wt;
    vec2 cell=floor(grid), sc=fract(grid)-.5;
    fleck=hash(cell);
    vec2 slopeTile=vec2(hash(cell+vec2(76.,19.)),hash(cell.yx+vec2(37.,48.)));
    vec2 distanceToRim=abs(sc);
    float halfWidth=max(pixel*.72,.025);
    vec2 trim=smoothstep(vec2(.49-halfWidth),vec2(.499),distanceToRim);
    tileEdge=max(trim.x,trim.y);
    return v+.22*slopeTile+vec2(.16,.084)*fleck+.24*sign(sc)*trim;
  }
  void main() {
    if(arm>.5 && joinX<4.84+.62*smoothstep(.68,1.,travel)) discard;
    vec4 paint=texture2D(nacre,home/17.,-.27);
    if(arm>.5) {
      vec4 elbow=texture2D(joint,home/vec2(5.6,17.),-.18);
      paint=mix(elbow,paint,smoothstep(5.505,5.585,home.x));
    }
    paint.rgb/=max(.00392,paint.a);
    float ridge,fleck,tileEdge;
    vec2 v=surface(ridge,fleck,tileEdge);
    vec3 n=vec3(v,1.);
    if(arm>.5) {
      n.xz=mat2(rotation.x,-rotation.y,rotation.y,rotation.x)*n.xz;
      n.xy=mat2(rotation.z,rotation.w,-rotation.w,rotation.z)*n.xy;
      n.z=abs(n.z);
    }
    n=normalize(n+vec3(lean,0.));
    vec2 uv=(home-vec2(8.5))/8.5;
    vec3 L=normalize(vec3(-.30,-.41,1.15)+vec3(lamp*1.33-uv*.34,0.));
    vec3 old=normalize(vec3(-.30,-.41,1.15)+vec3(-uv*.34,0.));
    vec3 H=normalize(L+vec3(0.,0.,1.));
    vec3 H0=normalize(old+vec3(0.,0.,1.));
    float nh=clamp(dot(n,H),0.,1.), base=clamp(dot(n,H0),0.,1.);
    float change=dot(n,L-old);
    float reach=clamp(length(lamp)*1.65,0.,1.);
    float sparkle=pow(nh,65.+52.*fleck)-pow(base,65.+52.*fleck);
    float skim=dot(uv-lamp*1.15,arm>.5?vec2(.61,.76):vec2(.20,.96));
    float crest=glow(ridge,65.)*glow(skim,10.)*reach;
    float skitter=arm*glow(skim+.40*fleck,34.)*reach;
    float tint=dot(n,vec3(.86,-.4,.11))+.09*fleck+.21*uv.y;
    float band=tint+.72*change+.17*dot(lamp,vec2(.81,.54));
    vec3 fire=vec3(-.062,.093,.092)*(glow(band-.24,22.)-glow(tint-.24,22.))
             +vec3(.112,.058,-.068)*(glow(band+.21,25.)-glow(tint+.21,25.))
             +vec3(.101,-.030,.067)*(glow(band-.69,24.)-glow(tint-.69,24.));
    vec3 light=vec3(.155*change+.102*sparkle+.105*crest+.067*skitter)+.56*fire;
    light+=vec3(.10,.09,.085)*tileEdge*skitter;
    if(arm>.5) light+=vec3(.09*(1.-travel)*(nh-.42)+.19*rotation.y*rotation.y);
    vec3 color=paint.rgb+light;
    color=mix(color,vec3(.61,.65,.76)+.19*nh,edge);
    float coverage=arm>.5 ? arriving : 1.;
    float a=mix(smoothstep(.01,.74,paint.a),1.,edge)*coverage;
    gl_FragColor=vec4(clamp(color,0.,1.)*a,a);
  }`


  function illuminate() {
    const attributes={
      alpha:true, premultipliedAlpha:true, antialias:true, depth:false,
      stencil:false, preserveDrawingBuffer:false, powerPreference:'low-power'
    }
    const gl=canvas.getContext('webgl2',attributes)||canvas.getContext('webgl',attributes)
    if (!gl) return
    const mipmaps=typeof gl.texStorage2D==='function'

    const program=gl.createProgram()
    function attach(kind, source) {
      const s=gl.createShader(kind)
      gl.shaderSource(s,source)
      gl.compileShader(s)
      gl.attachShader(program,s)
      gl.deleteShader(s)
    }
    attach(gl.VERTEX_SHADER,vertex)
    attach(gl.FRAGMENT_SHADER,fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      return
    }
    gl.useProgram(program)
    const model=shellMesh()
    const vbo=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
    gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW)
    const point=gl.getAttribLocation(program,'point')
    gl.enableVertexAttribArray(point)
    gl.vertexAttribPointer(point,4,gl.FLOAT,false,0,0)
    const u={}
    for (const name of ['arm','travel','rotation','lean','lamp','pixel','arriving','nacre','joint']) {
      u[name]=gl.getUniformLocation(program,name)
    }
    const textures=[]
    function upload(unit,source,uniform) {
      const t=gl.createTexture()
      textures.push(t)
      gl.activeTexture(gl.TEXTURE0+unit)
      gl.bindTexture(gl.TEXTURE_2D,t)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
      // Non-power-of-two mip levels in WebGL2 keep subpixel inlay seams stable.
      if(mipmaps) {
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      }
      gl.uniform1i(uniform,unit)
    }
    const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x))
    const smooth=t=>t*t*(3-2*t)
    const ease=t=>t*t*t*(t*(6*t-15)+10)
    let alive=true, ready=false, startFold=false, drawn=false, dirty=true
    let raf=0, sleep=0, last=0, clock=0, lastMove=-100, pressing=false
    let aimX=0, aimY=0, x=0, y=0
    const on=(target,name,fn)=>target.addEventListener(name,fn,{passive:true})
    const off=(target,name,fn)=>target.removeEventListener(name,fn)
    const joint=new Image()
    function resize() {
      const width=Math.round(canvas.getBoundingClientRect().width*Math.min(2.5,devicePixelRatio||1))
      const pixels=clamp(width,128,1280)
      if (canvas.width!==pixels) {
        canvas.width=canvas.height=pixels
        gl.viewport(0,0,pixels,pixels)
        gl.uniform1f(u.pixel,23/pixels)
      }
      dirty=false
    }
    function stop() {
      clearTimeout(sleep)
      cancelAnimationFrame(raf)
      sleep=raf=last=0
    }
    function schedule() {
      if(!alive||!ready||document.hidden||raf) return
      clearTimeout(sleep)
      sleep=0
      raf=requestAnimationFrame(render)
    }
    function repaint() { dirty=true; schedule() }
    function visibility() {
      stop()
      if(!document.hidden) repaint()
    }
    function pointAt(event) {
      if(event.isPrimary===false||event.target===field) return
      if(event.type==='pointerdown'&&event.pointerType!=='mouse') pressing=true
      aimX=clamp(event.clientX*2/Math.max(1,innerWidth)-1,-1,1)
      aimY=clamp(event.clientY*2/Math.max(1,innerHeight)-1,-1,1)
      lastMove=clock
      schedule()
    }
    function release() { pressing=false }
    function render(now) {
      raf=0
      if(!alive||!ready||document.hidden) return
      if(gl.isContextLost()) { frame.classList.remove('lit'); return }
      if(!dirty && last && now-last<13.5) { schedule(); return }
      if(dirty) resize()
      const delta=last ? clamp((now-last)*.001,0,.09) : 0
      clock+=delta
      last=now
      const intro=startFold&&clock<2.1
      const open= startFold ? smooth(clamp((clock-.04)/.35)) : 1
      const t= startFold ? clamp((clock-.41)/1.60) : 1
      const turn=ease(t)
      const spin=Math.PI*turn
      const tilt=-.6435011087932844*ease(clamp((t-.09)/.91))
      const follow=pressing?1:1-smooth(clamp((clock-lastMove-2.45)/1.8))
      const idleX=.34*Math.sin(clock*.42)+.13*Math.sin(clock*.91)
      const idleY=.28*Math.sin(clock*.57+.82)+.14*Math.cos(clock*.33)
      const weight=1-Math.exp(-delta*7.8)
      x+=(idleX+(aimX-idleX)*follow-x)*weight
      y+=(idleY+(aimY-idleY)*follow-y)*weight
      const gain=smooth(clamp(clock/1.2))
      const dx=x*gain, dy=y*gain
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(u.travel,turn)
      gl.uniform4f(u.rotation,Math.cos(spin),Math.sin(spin),Math.cos(tilt),Math.sin(tilt))
      gl.uniform1f(u.arriving,open)
      gl.uniform2f(u.lamp,dx,dy)
      gl.uniform2f(u.lean,.033*dx,.033*dy)
      gl.uniform1f(u.arm,1)
      gl.drawArrays(gl.TRIANGLES,model.stemCount,model.armCount)
      gl.uniform1f(u.arm,0)
      gl.drawArrays(gl.TRIANGLES,0,model.stemCount)
      if(!drawn) {
        if(gl.getError()!==gl.NO_ERROR) { dispose(); return }
        drawn=true
        frame.classList.add('lit')
      }
      if(intro||clock-lastMove<.72) schedule()
      else sleep=setTimeout(schedule,20)
    }
    function dispose() {
      if(!alive)return
      stop()
      alive=false
      frame.classList.remove('lit')
      for(const key of ['pointermove','pointerdown']) off(window,key,pointAt)
      for(const key of ['pointerup','pointercancel','blur']) off(window,key,release)
      off(document,'visibilitychange',visibility)
      off(window,'resize',repaint)
      off(window,'pageshow',repaint)
      observer?.disconnect()
      if(!gl.isContextLost()) {
        for(const tex of textures) gl.deleteTexture(tex)
        gl.deleteBuffer(vbo)
        gl.deleteProgram(program)
      }
    }
    const observer=window.ResizeObserver?new ResizeObserver(repaint):null
    const loaded = img => new Promise((resolve,reject)=>{
      if(img.complete) { if(img.naturalWidth) resolve(); else reject(); return }
      img.addEventListener('load',resolve,{once:true})
      img.addEventListener('error',reject,{once:true})
    })
    joint.src='hinge.webp'
    Promise.all([loaded(still),loaded(joint)]).then(()=>{
      if(!alive||gl.isContextLost()) return
      upload(0,still,u.nacre)
      upload(1,joint,u.joint)
      // Avoid returning to an unfinished mark after a slow or late enhancement.
      const finished=performance.getEntriesByName(still.currentSrc).slice(-1)[0]?.responseEnd
      startFold=!visited&&(!finished||performance.now()-finished<380)
      visited=true
      ready=true
      for(const key of ['pointermove','pointerdown']) on(window,key,pointAt)
      for(const key of ['pointerup','pointercancel','blur']) on(window,key,release)
      on(document,'visibilitychange',visibility)
      on(window,'resize',repaint)
      on(window,'pageshow',repaint)
      observer?.observe(frame)
      if(!document.hidden) render(performance.now())
    }).catch(dispose)
    return dispose
  }
  start()
})()

