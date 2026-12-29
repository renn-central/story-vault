// Draws the forest-library decoration: stained glass window, wooden sign,
// sleeping cat, hanging plants, lanterns and fireflies. Purely visual.
(() => {
    // Seeded random numbers, so the scene looks the same on every visit.
    let seed = 7;
    const R = (a = 1, b = 0) => {
        seed = (seed * 16807) % 2147483647;
        return b + (seed / 2147483647) * (a - b);
    };
    const pick = list => list[Math.floor(R(list.length))];
    const GREENS = ['#3f6b32', '#557f3a', '#2f5229', '#6f9444', '#456f3d'];
    const JEWELS = ['#b8433c', '#d9912f', '#2f6f9e', '#6d4a93', '#2e7d5b', '#c2557a'];

    function leaf(x, y, s, angle) {
        const at = `transform="translate(${x} ${y}) rotate(${angle})"`;
        return `<path d="M0 0C${s * .3} ${-s * .6} ${s} ${-s * .5} ${s * 1.25} 0C${s} ${s * .5} ${s * .3} ${s * .6} 0 0Z" fill="${pick(GREENS)}" ${at}/><path d="M0 0H${s}" stroke="#ffffff30" stroke-width=".8" ${at}/>`;
    }

    function flower(x, y, r) {
        const colour = pick(['#e8b4d0', '#f0d77a', '#c9a7ee', '#f29a8a']);
        let s = '';
        for (let a = 0; a < 5; a++) {
            s += `<circle cx="${x + r * Math.cos(a * 1.257)}" cy="${y + r * Math.sin(a * 1.257)}" r="${r * .75}" fill="${colour}"/>`;
        }
        return s + `<circle cx="${x}" cy="${y}" r="${r * .55}" fill="#a96f14"/>`;
    }

    function vine(x, y, length, sway = 1) {
        let s = '', d = `M${x} ${y}`;
        for (let t = 0; t < length; t += 13) {
            const nx = x + Math.sin(t / 38 + x) * 13 * sway, ny = y + t;
            d += ` L${nx} ${ny}`;
            s += leaf(nx, ny, R(17, 9) * (1 - t / length * .4), R(70, 10)) +
                leaf(nx, ny + 6, R(15, 8) * (1 - t / length * .4), R(170, 110));
            if (R() < .07) s += flower(nx + R(9, -9), ny, R(5, 3.5));
        }
        return `<path d="${d}" fill="none" stroke="#3b4a22" stroke-width="2.5"/>` + s;
    }

    function bush(x, y, w, h, n) {
        let s = '';
        for (let i = 0; i < n; i++) s += leaf(x + R(w, -w), y + R(h, -h), R(24, 11), R(360));
        return s;
    }

    function lantern(x, y) {
        return `<path d="M${x} 0V${y}" stroke="#2a1c0e" stroke-width="3"/><circle cx="${x}" cy="${y + 30}" r="70" fill="url(#glow)"/><path d="M${x - 16} ${y + 9}L${x} ${y - 4}L${x + 16} ${y + 9}Z" fill="#3b2812"/><rect x="${x - 13}" y="${y + 9}" width="26" height="38" rx="5" fill="#ffd579" stroke="#3b2812" stroke-width="4"/><path d="M${x} ${y + 9}v38" stroke="#3b2812" stroke-width="2"/><rect x="${x - 16}" y="${y + 47}" width="32" height="6" fill="#3b2812"/>`;
    }

    const CAT = `<path d="M118 72C146 70 140 92 128 100C122 106 112 100 118 94C126 88 128 82 112 80Z" fill="#c9732f"/><ellipse cx="80" cy="56" rx="50" ry="27" fill="#d9843a"/><path d="M75 31q8 12 2 24M93 32q9 12 4 25M110 40q8 9 5 20" stroke="#a9581e" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M20 44L18 16L38 32ZM50 30L70 18L66 46Z" fill="#d9843a"/><path d="M23 37L22 24L32 32ZM55 31L65 25L63 39Z" fill="#f0b0a0"/><circle cx="43" cy="55" r="26" fill="#e08d42"/><ellipse cx="43" cy="66" rx="14" ry="10" fill="#f6dcb4"/><path d="M29 52q6 6 12 0M49 52q6 6 12 0" stroke="#3a220e" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M40 61h6l-3 4Z" fill="#a9473a"/><path d="M28 66H8M29 70L11 76M58 66h20M57 70l18 6" stroke="#f6dcb4" stroke-width="1"/><path d="M43 30v9M34 32l3 8M52 32l-3 8" stroke="#a9581e" stroke-width="3"/><ellipse cx="62" cy="78" rx="12" ry="6" fill="#f6dcb4"/><ellipse cx="88" cy="79" rx="12" ry="6" fill="#f6dcb4"/>`;

    function scene(phone) {
        seed = 7;
        const W = phone ? 400 : 1440, H = phone ? 270 : 390;
        const cx = W / 2, w = phone ? 270 : 560, l = cx - w / 2, r = cx + w / 2;
        const top = 12, b = H - (phone ? 52 : 70), spr = top + (phone ? 105 : 150);
        const arch = `M${l} ${b}V${spr}C${l} ${spr - (spr - top) * .65} ${cx - w * .22} ${top} ${cx} ${top}C${cx + w * .22} ${top} ${r} ${spr - (spr - top) * .65} ${r} ${spr}V${b}Z`;

        let s = `<svg viewBox="0 0 ${W} ${phone ? H : H + 8}" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d5a8a"/><stop offset=".55" stop-color="#9cc3b0"/><stop offset="1" stop-color="#f4dfa0"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="#ffcf6a" stop-opacity=".65"/><stop offset="1" stop-color="#ffcf6a" stop-opacity="0"/></radialGradient><clipPath id="in"><path d="${arch}"/></clipPath></defs>`;

        // Forest seen through the window
        s += `<g clip-path="url(#in)"><rect width="${W}" height="${H}" fill="url(#sky)"/><circle cx="${cx}" cy="${spr - 20}" r="${w * .2}" fill="url(#glow)"/>`;
        [['#6f9c86', .34, 34], ['#3f7260', .22, 28], ['#23503e', .1, 22]].forEach(([colour, lift, step]) => {
            for (let x = l - 20; x < r + 20; x += step * (phone ? .6 : 1)) {
                const h = R(95, 45) * (phone ? .6 : 1), base = b - (b - top) * lift + R(14);
                s += `<path d="M${x} ${base - h}L${x + h * .28} ${base}H${x - h * .28}Z" fill="${colour}"/><rect x="${x - h * .28}" y="${base}" width="${h * .56}" height="${H}" fill="${colour}"/>`;
            }
        });

        // Coloured glass around the arch, lead lines and a rose window
        const bw = phone ? 22 : 42;
        s += `<path d="${arch}" fill="none" stroke="#14100a" stroke-width="${bw * 2 + 8}"/>`;
        for (let i = 0; i < 6; i++) {
            s += `<path d="${arch}" fill="none" stroke="${JEWELS[i]}" stroke-width="${bw * 2}" stroke-dasharray="${bw * 1.3} ${bw * 1.3 * 5}" stroke-dashoffset="${-i * bw * 1.3}" opacity=".88"/>`;
        }
        s += `<path d="${arch}" fill="none" stroke="#1d150c" stroke-width="${bw * 2 + 10}" stroke-dasharray="3 ${bw * 1.3 - 3}"/><path d="M${l + bw} ${b}V${spr}C${l + bw} ${spr - (spr - top) * .55} ${cx - w * .2} ${top + bw} ${cx} ${top + bw}C${cx + w * .2} ${top + bw} ${r - bw} ${spr - (spr - top) * .55} ${r - bw} ${spr}V${b}" fill="none" stroke="#1d150c" stroke-width="5"/>`;
        s += `<path d="M${cx} ${top}V${b}M${cx - w * .2} ${top + 15}V${b}M${cx + w * .2} ${top + 15}V${b}M${l} ${spr}H${r}" stroke="#1d150c" stroke-width="${phone ? 3 : 4}" fill="none"/>`;
        const rr = phone ? 26 : 44, ry = top + (phone ? 52 : 82);
        s += `<circle cx="${cx}" cy="${ry}" r="${rr}" fill="#f4dfa0"/>`;
        for (let a = 0; a < 8; a++) {
            s += `<ellipse cx="${cx}" cy="${ry - rr * .56}" rx="${rr * .2}" ry="${rr * .4}" fill="${JEWELS[a % 6]}" stroke="#1d150c" stroke-width="2" transform="rotate(${a * 45} ${cx} ${ry})"/>`;
        }
        s += `<circle cx="${cx}" cy="${ry}" r="${rr}" fill="none" stroke="#1d150c" stroke-width="5"/><circle cx="${cx}" cy="${ry}" r="${rr * .2}" fill="#d9912f" stroke="#1d150c" stroke-width="2"/></g>`;
        s += `<path d="${arch}" fill="none" stroke="#5b3a1f" stroke-width="${phone ? 9 : 15}"/><path d="${arch}" fill="none" stroke="#8d6236" stroke-width="3"/>`;

        // Plants and lanterns
        const fx = phone ? 35 : 250;
        s += bush(l - fx * .2, b + 5, phone ? 35 : 110, phone ? 22 : 40, phone ? 40 : 130) +
            bush(r + fx * .2, b + 5, phone ? 35 : 110, phone ? 22 : 40, phone ? 40 : 130);
        if (!phone) {
            s += bush(70, 20, 160, 34, 150) + bush(W - 70, 20, 160, 34, 150);
            for (const x of [40, 95, 170, W - 190, W - 110, W - 45]) s += vine(x, 0, R(330, 150));
            s += lantern(270, 95) + lantern(W - 270, 95);
        } else {
            s += bush(20, 8, 50, 18, 35) + bush(W - 20, 8, 50, 18, 35) +
                vine(14, 0, 200, .6) + vine(W - 14, 0, 165, .6) + vine(44, 0, 90, .6);
        }
        for (const [x, n] of [[l + 10, .55], [r - 10, .45], [l + w * .14, .25]]) {
            s += vine(x, top + (spr - top) * .35, (b - top) * n, .7);
        }

        // Wooden sign
        const sw = phone ? 260 : 470, sh = phone ? 56 : 84, sx = cx - sw / 2, sy = b - (phone ? 12 : 20);
        s += `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="12" fill="#6b4526" stroke="#32200f" stroke-width="5"/>`;
        for (let i = 1; i < 6; i++) {
            s += `<path d="M${sx + 8} ${sy + sh * i / 6}q${sw / 4} ${R(7, -7)} ${sw / 2} 0t${sw / 2 - 16} 0" stroke="#4c2f17" stroke-width="1.6" fill="none"/>`;
        }
        for (const x of [sx + 14, sx + sw - 14]) s += `<circle cx="${x}" cy="${sy + sh / 2}" r="4" fill="#c9a24a"/>`;
        s += `<text x="${cx}" y="${sy + sh * .68}" text-anchor="middle" font-family="Cinzel Decorative, serif" font-weight="700" font-size="${phone ? 28 : 48}" fill="#f7e3ae" stroke="#2a1908" stroke-width="4" paint-order="stroke">Story Vault</text>`;
        s += bush(sx + 4, sy + 4, 20, 12, 18) + bush(sx + sw - 4, sy + sh - 4, 20, 12, 18) +
            flower(sx + 10, sy + 6, 6) + flower(sx + sw - 14, sy + sh - 2, 6);

        // The cat naps on top of the sign
        const catW = phone ? 58 : 120;
        s += `<svg x="${phone ? 264 : 827}" y="${phone ? 174 : 234}" width="${catW}" height="${catW * .7}" viewBox="0 0 150 105">${CAT}</svg>`;
        return s + '</svg>';
    }

    const hero = document.getElementById('hero');
    const narrow = window.matchMedia('(max-width: 639px)');
    const draw = () => { hero.innerHTML = scene(narrow.matches); };
    draw();
    narrow.addEventListener('change', draw);

    // Little plants that hang from the ends of the shelves
    const sprig = (x, a, b) => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -24 110 158">${bush(x, 12, 24, 9, 22)}${vine(a, 10, 95)}${vine(b, 8, 55)}</svg>`;
        return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    };
    seed = 11;
    document.documentElement.style.setProperty('--sprig-a', sprig(32, 30, 52));
    document.documentElement.style.setProperty('--sprig-b', sprig(38, 40, 18));

    for (let i = 0; i < (narrow.matches ? 12 : 28); i++) {
        const fly = document.createElement('i');
        fly.className = 'firefly';
        fly.style.cssText = `left:${R(96, 2)}%;top:${R(94, 3)}%;animation-delay:-${R(9)}s;animation-duration:${R(13, 7)}s`;
        document.body.appendChild(fly);
    }
})();
