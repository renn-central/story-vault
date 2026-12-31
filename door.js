// Draws the front door and runs its opening. Signing in itself is in index.html.
(() => {
const gate = document.getElementById('gate');
let seed = 5;
const R = (a = 1, b = 0) => { seed = (seed * 16807) % 2147483647; return b + (seed / 2147483647) * (a - b); };
const pick = l => l[Math.floor(R(l.length))];
const GREENS = ['#3f6b32','#557f3a','#2f5229','#6f9444','#456f3d'];
const JEWELS = ['#b8433c','#d9912f','#2f6f9e','#6d4a93','#2e7d5b','#c2557a'];
const leaf = (x,y,s,a) => `<path d="M0 0C${s*.3} ${-s*.6} ${s} ${-s*.5} ${s*1.25} 0C${s} ${s*.5} ${s*.3} ${s*.6} 0 0Z" fill="${pick(GREENS)}" transform="translate(${x} ${y}) rotate(${a})"/>`;
function flower(x,y,r){const c=pick(['#e8b4d0','#f0d77a','#c9a7ee','#f29a8a']);let s='';for(let a=0;a<5;a++)s+=`<circle cx="${x+r*Math.cos(a*1.257)}" cy="${y+r*Math.sin(a*1.257)}" r="${r*.75}" fill="${c}"/>`;return s+`<circle cx="${x}" cy="${y}" r="${r*.55}" fill="#a96f14"/>`;}
function bush(x,y,w,h,n){let s='';for(let i=0;i<n;i++)s+=leaf(x+R(w,-w),y+R(h,-h),R(22,10),R(360));return s;}
function vine(x,y,len,sway=1){let s='',d=`M${x} ${y}`;for(let t=0;t<len;t+=13){const nx=x+Math.sin(t/38+x)*9*sway,ny=y+t;d+=` L${nx} ${ny}`;s+=leaf(nx,ny,R(14,8),R(70,10))+leaf(nx,ny+6,R(13,7),R(170,110));if(R()<.1)s+=flower(nx,ny,R(5,3.5));}return `<path d="${d}" fill="none" stroke="#3b4a22" stroke-width="2.5"/>`+s;}

/* door face, drawn once and split down the middle */
const W=440,H=700, ARCH='M0 700V224C0 100 98 0 220 0S440 100 440 224V700Z';
let face=`<rect width="${W}" height="${H}" fill="#6b4224"/>`;
for(let i=0;i<8;i++){const x=i*55;
  face+=`<rect x="${x}" width="55" height="${H}" fill="${['#6f4526','#63391f','#754a2a','#693f22'][i%4]}"/><path d="M${x} 0V${H}" stroke="#2c1a0c" stroke-width="3"/>`;
  for(let k=0;k<4;k++){const gx=x+R(46,9);face+=`<path d="M${gx} 0C${gx+R(9,-9)} 200 ${gx+R(12,-12)} 440 ${gx+R(8,-8)} 700" stroke="${k%2?'#4a2a14':'#8a5c35'}" stroke-width="${R(2,.7)}" fill="none" opacity=".7"/>`;}
  const ky=R(620,90);face+=`<ellipse cx="${x+R(40,15)}" cy="${ky}" rx="5" ry="11" fill="#3f2411" opacity=".8"/>`;
}
face+=`<path d="${ARCH}" fill="none" stroke="#3a220f" stroke-width="22"/><path d="${ARCH}" fill="none" stroke="#9a6b3f" stroke-width="3" transform="translate(14 14) scale(${(W-28)/W} ${(H-28)/H})"/>`;
for(const y of [250,628]){for(const [x,dir] of [[0,1],[440,-1]]){
  face+=`<path d="M${x} ${y-11}h${dir*122}l${dir*24} 11l${-dir*24} 11h${-dir*122}Z" fill="#221a14" stroke="#4a3d30" stroke-width="2"/>`;
  for(const d of [24,66,108])face+=`<circle cx="${x+dir*d}" cy="${y}" r="4.5" fill="#8a7350"/>`;}}
/* jewel window below the sign */
const cx=220,cy=278,r=48;face+=`<circle cx="${cx}" cy="${cy}" r="${r+9}" fill="#2a190b"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#f4dfa0"/>`;
for(let a=0;a<8;a++)face+=`<ellipse cx="${cx}" cy="${cy-r*.56}" rx="${r*.2}" ry="${r*.4}" fill="${JEWELS[a%6]}" stroke="#1d150c" stroke-width="2.5" transform="rotate(${a*45+22.5} ${cx} ${cy})"/>`;
face+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#1d150c" stroke-width="5"/><circle cx="${cx}" cy="${cy}" r="11" fill="#d9912f" stroke="#1d150c" stroke-width="2.5"/>`;
for(const x of [196,244])face+=`<circle cx="${x}" cy="348" r="7" fill="#c9a24a"/><circle cx="${x}" cy="362" r="13" fill="none" stroke="#d3ae58" stroke-width="5"/>`;
face+=`<path d="M220 0V700" stroke="#1a0f06" stroke-width="5"/>`;
gate.querySelector('.leaf.l').innerHTML=`<svg viewBox="0 0 220 700" preserveAspectRatio="none">${face}</svg>`;
gate.querySelector('.leaf.r').innerHTML=`<svg viewBox="220 0 220 700" preserveAspectRatio="none">${face}</svg>`;

/* stone arch round the door, with trailing vines */
const rim='M-17 700V224C-17 90 89 -18 220 -18S457 90 457 224V700';
let st=`<path d="${rim}" fill="none" stroke="#56604f" stroke-width="36"/><path d="${rim}" fill="none" stroke="#2b3328" stroke-width="36" stroke-dasharray="3 47"/><path d="${ARCH.slice(0,-1)}" fill="none" stroke="#24190e" stroke-width="5"/>`;
st+=bush(20,66,44,30,45)+bush(62,28,40,16,28)+bush(420,66,44,30,45)+bush(378,28,40,16,28);
st+=vine(-18,90,250,.8)+vine(12,70,120,.7)+vine(458,100,200,.8)+vine(428,70,150,.7);
gate.querySelector('.stone').innerHTML=st;

/* outgrowths at the foot of the door: ferns, leaves, mushrooms, flowers */
function growth(){
  let s='';
  const frond=(x,y,len,ang)=>{let f=`<path d="M0 0Q${len*.5} -14 ${len} 6" stroke="#4d7134" stroke-width="3" fill="none"/>`;for(let i=1;i<9;i++){const px=len*i/9,py=-14*4*(i/9)*(1-i/9)*.5+6*(i/9)**2,z=18*(1-i/11);f+=leaf(px,py,z,-55)+leaf(px,py,z,55);}return `<g transform="translate(${x} ${y}) rotate(${ang})">${f}</g>`;};
  s+=frond(55,235,95,-105)+frond(50,238,105,-135)+frond(62,236,90,-72)+frond(70,240,80,-30);
  s+=vine(26,70,160,.8)+bush(48,228,46,24,80)+bush(100,244,34,12,28);
  const shroom=(x,y,z)=>`<path d="M${x-z*.3} ${y}q${z*.1} ${-z} ${z*.3} ${-z}t${z*.3} ${z}Z" fill="#f2e3c4"/><path d="M${x-z} ${y-z*.85}q${z} ${-z*1.45} ${z*2} 0q${-z} ${z*.35} ${-z*2} 0Z" fill="#b8433c" stroke="#7d2b26" stroke-width="1.5"/><circle cx="${x-z*.35}" cy="${y-z*1.25}" r="${z*.13}" fill="#fbf0d8"/><circle cx="${x+z*.3}" cy="${y-z*1.1}" r="${z*.1}" fill="#fbf0d8"/>`;
  s+=shroom(58,250,20)+shroom(92,252,13)+shroom(32,246,11);
  for(const [x,y,z] of [[24,190,7],[74,214,6],[112,238,5],[44,160,5]])s+=flower(x,y,z);
  return s;
}
for(const g of gate.querySelectorAll('.growth')){seed=23;g.innerHTML=growth();}

const lamp=`<defs><radialGradient id="gateGlow"><stop offset="0" stop-color="#ffcf6a" stop-opacity=".6"/><stop offset="1" stop-color="#ffcf6a" stop-opacity="0"/></radialGradient></defs><path d="M75 0V200" stroke="#2a1c0e" stroke-width="4"/><circle cx="75" cy="232" r="90" fill="url(#gateGlow)"/><path d="M57 210L75 195L93 210Z" fill="#3b2812"/><rect x="60" y="210" width="30" height="44" rx="6" fill="#ffd579" stroke="#3b2812" stroke-width="4"/><path d="M75 210v44" stroke="#3b2812" stroke-width="2"/><rect x="57" y="253" width="36" height="7" fill="#3b2812"/>`;
for(const l of gate.querySelectorAll('.lamp'))l.innerHTML=lamp+vine(20,0,230,.8)+bush(30,8,70,20,60)+vine(128,0,140,.8);

// The library cat, awake and sitting on the welcome sign, tail curled round its paws.
gate.querySelector('.greeter').innerHTML = `
<path d="M45 52C43 66 26 76 24 100C22 116 30 127 44 127H76C90 127 98 116 96 100C94 76 77 66 75 52Z" fill="#d9843a"/>
<path d="M31 92C37 98 41 108 39 122M89 92C83 98 79 108 81 122" stroke="#b9681f" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M27 90q7 1 11 6M25 101q7 0 11 5M93 90q-7 1-11 6M95 101q-7 0-11 5" stroke="#a9581e" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<path d="M50 62C46 76 50 88 60 98C70 88 74 76 70 62Z" fill="#f6dcb4"/>
<path d="M50 86C45 96 46 112 46 123C46 129 58 129 58 123L60 94L62 123C62 129 74 129 74 123C74 112 75 96 70 86Z" fill="#e3924a"/>
<path d="M46 100V123M74 100V123M60 96V125" stroke="#b9681f" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<ellipse cx="52" cy="124" rx="7" ry="4.5" fill="#f6dcb4"/><ellipse cx="68" cy="124" rx="7" ry="4.5" fill="#f6dcb4"/>
<path d="M91 108C100 124 86 132 66 130C54 129 43 130 36 126" stroke="#c9732f" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M92 118l-7-3M81 128l-2-8M66 129v-8" stroke="#a9581e" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M36 126q5 3 10 3" stroke="#f6dcb4" stroke-width="8" fill="none" stroke-linecap="round"/>
<path d="M37 34C35 22 36 10 39 6C45 9 52 16 55 22ZM83 34C85 22 84 10 81 6C75 9 68 16 65 22Z" fill="#d9843a"/>
<path d="M40 27L41 13C45 16 48 19 50 23ZM80 27L79 13C75 16 72 19 70 23Z" fill="#f0b0a0"/>
<path d="M60 18C78 18 87 29 88 41C92 46 90 52 85 54C80 64 70 68 60 68C50 68 40 64 35 54C30 52 28 46 32 41C33 29 42 18 60 18Z" fill="#e08d42"/>
<path d="M60 20v10M52 21l2 8M68 21l-2 8M34 44l9 2M86 44l-9 2" stroke="#a9581e" stroke-width="2.5" stroke-linecap="round"/>
<path d="M60 48C68 48 73 55 71 60C68 65 63 63 60 60C57 63 52 65 49 60C47 55 52 48 60 48Z" fill="#f6dcb4"/>
<g class="eyes"><path d="M41 42Q47 36 53 42Q47 47 41 42ZM67 42Q73 36 79 42Q73 47 67 42Z" fill="#b9c25a" stroke="#4a2c10" stroke-width="1.3"/><ellipse cx="47" cy="41.7" rx="2" ry="3.6" fill="#22170a"/><ellipse cx="73" cy="41.7" rx="2" ry="3.6" fill="#22170a"/><circle cx="48.3" cy="40" r="1" fill="#fff"/><circle cx="74.3" cy="40" r="1" fill="#fff"/></g>
<path d="M57 51h6l-3 3.5Z" fill="#a9473a"/><path d="M60 54.5q-1 5-6 4M60 54.5q1 5 6 4" stroke="#6b3d17" stroke-width="1.3" fill="none" stroke-linecap="round"/>
<path d="M48 54L25 51M48 58L27 61M72 54l23-3M72 58l21 3" stroke="#fbeedd" stroke-width=".8" opacity=".85"/>`;

const form = gate.querySelector('form'), msg = gate.querySelector('#msg'), button = form.querySelector('button');
for (let i = 0; i < 18; i++) {
    const f = document.createElement('i');
    f.className = 'fly';
    f.style.cssText = `left:${R(96, 2)}%;top:${R(92, 3)}%;animation-delay:-${R(9)}s;animation-duration:${R(13, 7)}s`;
    gate.appendChild(f);
}

let timers = [];
// While the door is up, nothing behind it can be clicked, tabbed to or scrolled.
function lock(on) {
    document.body.classList.toggle('locked', on);
    for (const el of document.body.children) {
        if (el !== gate && el.tagName !== 'SCRIPT') el.inert = on;
    }
}
function reset(state) {
    timers.forEach(clearTimeout);
    timers = [];
    gate.hidden = false;
    gate.scrollTop = 0;
    gate.className = state;
    button.disabled = false;
    lock(true);
}
function leave() {
    gate.hidden = true;
    lock(false);
}
const at = (ms, fn) => timers.push(setTimeout(fn, ms));

window.Door = {
    // Closed, with the sign-in box showing.
    ask(message = '') {
        const wasUp = !gate.hidden && gate.className === '';
        if (!wasUp) { reset(''); form.reset(); }
        button.disabled = false;
        msg.textContent = message;
        if (message) {
            form.classList.remove('shake');
            void form.offsetWidth;
            form.classList.add('shake');
        }
    },
    busy() {
        button.disabled = true;
        msg.textContent = '';
    },
    // Swings open and walks in.
    open() {
        if (gate.hidden) return;
        document.activeElement?.blur();
        msg.textContent = '';
        window.scrollTo(0, 0);
        gate.classList.add('unlock');
        at(500, () => gate.classList.add('open'));
        at(2100, () => gate.classList.add('enter'));
        at(3000, () => gate.classList.add('gone'));
        at(3800, leave);
    },
    // Already signed in on this device: just fade away.
    skip() {
        if (gate.hidden) return;
        gate.classList.add('gone');
        at(800, leave);
    },
    broken(message) {
        reset('broken');
        gate.querySelector('.wait').textContent = message;
    }
};

lock(true);
// The rest of the page is read after this script, so lock it again once it is all there.
document.addEventListener('DOMContentLoaded', () => { if (!gate.hidden) lock(true); });
// If the sign-in service never answers, say so instead of waiting for ever.
setTimeout(() => {
    if (gate.className === 'checking') Door.broken('The library could not load. Check your connection and refresh the page.');
}, 15000);
})();
