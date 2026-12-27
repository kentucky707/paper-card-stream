// Zeichnet Ausschnitte der Matte entzerrt und aufgehellt aus einem Kamerabild (WebGL).
class Bild {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL fehlt');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 q;uniform sampler2D t;uniform mat3 H;uniform vec4 r;uniform vec2 px;uniform float hell,scharf,dreh;uniform vec3 grund;
      void main(){vec2 a=mix(q,1.-q,dreh);vec3 s=H*vec3(r.xy+a*r.zw,1.);vec2 u=s.xy/s.z;
      if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){gl_FragColor=vec4(grund,1.);return;}
      vec3 c=texture2D(t,u).rgb;
      vec3 n=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*.25;
      c=clamp(c+(c-n)*scharf,0.,1.);c=pow(c,vec3(1./hell));gl_FragColor=vec4(c,1.);}`));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(['H', 'r', 'px', 'hell', 'scharf', 'dreh', 'grund'].map(n => [n, gl.getUniformLocation(p, n)]));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  // teile: [{ r:[x,y,w,h] in Mattenkoordinaten, d:[x,y,w,h] in Pixeln der Leinwand }]
  zeichne(quelle, H, teile, { hell = 1, scharf = 0, dreh = false, grund = [0.13, 0.05, 0.07] } = {}) {
    const gl = this.gl, c = this.canvas;
    gl.viewport(0, 0, c.width, c.height); gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!quelle || !H) return;
    const b = quelle.videoWidth || quelle.width, h = quelle.videoHeight || quelle.height;
    if (!b || !h) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, quelle);
    const u = this.u;
    gl.uniformMatrix3fv(u.H, false, [H[0], H[3], H[6], H[1], H[4], H[7], H[2], H[5], H[8]]);
    gl.uniform2f(u.px, 1 / b, 1 / h); gl.uniform1f(u.hell, hell); gl.uniform1f(u.scharf, scharf);
    gl.uniform1f(u.dreh, dreh ? 1 : 0); gl.uniform3f(u.grund, ...grund);
    for (const { r, d } of teile) {
      gl.viewport(Math.round(d[0]), Math.round(c.height - d[1] - d[3]), Math.round(d[2]), Math.round(d[3]));
      gl.uniform4f(u.r, ...r); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
}
