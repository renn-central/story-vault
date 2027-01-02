// Genres. The names follow the publishers' BISAC headings. Nobody's own opinion
// goes in: a book gets what Open Library or Apple Books lists for it, or what
// you tick in the book's form, and otherwise stays unlisted.
(() => {
    const LIST = ['Fantasy', 'Science Fiction', 'Romance', 'Mystery & Detective', 'Thrillers', 'Horror', 'Historical',
        'Literary', 'Dystopian', 'Action & Adventure', 'Fairy Tales & Folklore', 'Classics', 'Nonfiction',
        'LGBTQ+', 'Young Adult', "Children's"];

    // Open Library subjects are free text typed by many people. Only these
    // wordings count.
    const SUBJECTS = {
        'Fantasy': /\bfantasy\b(?! football)/,
        'Science Fiction': /science fiction|\bsci-fi\b|space opera|fiction, science/,
        'Romance': /\bromance\b|love stories|\bromantic\b/,
        'Mystery & Detective': /mystery|detective/,
        'Thrillers': /thriller|suspense/,
        'Horror': /\bhorror\b|ghost stories|gothic fiction/,
        'Historical': /historical (fiction|romance)|fiction.*\bhistorical\b|\bhistorical\b.*fiction/,
        'Literary': /literary fiction|fiction.*\bliterary\b/,
        'Dystopian': /dystop/,
        'Action & Adventure': /action (&|and) adventure|adventure (fiction|stories|and adventurers)|fiction.*\badventure\b/,
        'Fairy Tales & Folklore': /fairy tales?\b|folklore/,
        'Classics': /\bclassics\b(?! mythology)|classic literature/,
        'LGBTQ+': /lesbian|lgbt|queer|\bgay\b|bisexual|transgender|sapphic/,
        'Young Adult': /young adult|teen fiction/,
        "Children's": /juvenile fiction|children'?s (fiction|literature|stories|books)/,
        'Nonfiction': /^biography & autobiography|^nonfiction$/
    };

    // A long list of subjects collects stray ones, so a genre then needs two
    // mentions, or a publisher's own "FICTION / ..." heading.
    function fromSubjects(subjects) {
        const all = subjects.map(s => s.toLowerCase()).filter(s => !/^(nyt|award|series|collectionid)[:=]/.test(s));
        const needed = all.length > 20 ? 2 : 1;
        return LIST.filter(genre => {
            const found = all.filter(s => SUBJECTS[genre].test(s));
            return found.length >= needed || found.some(s => /^(juvenile |young adult )?fiction \//.test(s));
        });
    }

    const plain = text => text.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
    // The title without its series tag: "Ash (Alpennia, #1)" -> "Ash".
    const shortTitle = title => {
        const oneLine = title.replace(/\s+/g, ' ').trim();
        const tagged = oneLine.match(/^(.*?)\s*\([^()]*#[^()]*\)?\s*$/);
        return (tagged?.[1] || oneLine).replace(/\s*#[\d.\-– ]+$/, '').trim();
    };
    const firstAuthor = author => author.split(/[,\n]| and /)[0].trim();

    // The list below names no books: each is filed under a scrambled form of its
    // title and author, as this file is public and the book list is not.
    function key(title, author) {
        const text = `${plain(title)}|${plain(author)}`;
        let a = 0x811c9dc5, b = 0x01000193;
        for (let i = 0; i < text.length; i++) {
            a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
            b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b);
        }
        return (a >>> 0).toString(36) + (b >>> 0).toString(36);
    }

    async function lookUp(title, author) {
        const short = shortTitle(title), name = firstAuthor(author);
        const query = new URLSearchParams({ title: short, author: name, limit: 5, fields: 'title,author_name,subject' });
        const response = await fetch(`https://openlibrary.org/search.json?${query}`, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) throw new Error(`Open Library answered ${response.status}`);
        const words = name.split(/\s+/).map(plain).filter(w => w.length > 2);
        const matches = (await response.json()).docs.filter(d => {
            const theirs = plain(d.title || '');
            return words.some(w => plain((d.author_name || []).join(' ')).includes(w))
                && theirs && (theirs.includes(plain(short)) || plain(short).includes(theirs));
        });
        return fromSubjects(matches.slice(0, 3).flatMap(d => d.subject || []));
    }

    // Looked up on 2027-01-02.
    const FOUND = /*FOUND*/{"80zp5u30teb0":[2,6,7,13],"f25ty3bll1jp":[0,6,9],"1oi9wre1errww8":[0,1,9,13],"1yxr7nd1wyf6qz":[0,2,9,12,13],"dv6c1keee65y":[0,9],"1krz0rb117gu5l":[0,5],"123w0xe17roy0":[0,3,9,14],"1goqvn21imjq7c":[13],"1r6ogzr1ajvqz1":[0,2,6,10,13],"jbgux11yvyqbj":[2,13],"s2i2sf13qaa41":[0,15],"1i54mf3stp60p":[2,13],"1nt7lyv1jlyly5":[2,13,14,15],"46mgw9c18oer":[3,4],"mnpfo28gc8a8":[0,1,9,15],"m50ezn1ed58up":[0,1,9,15],"syrbc31dtf0ft":[0,9,15],"116du8s1o04gwy":[0,9,15],"18xfbtm1qsjf3w":[0,9,15],"11yrukr50ugr9":[0,9,15],"hbzyic1oalvna":[0,9,15],"zg96iic7kir8":[0,9,15],"16h6b4w1twwrqm":[2,10,13,14,15],"n6eslr10nx63p":[2,13],"h1a208jl0wlm":[2,13],"9q1tc2qsyhk4":[2,13],"egx6yyema8kc":[2,13],"1ul6b2fpubuid":[0,2,5,6,13],"3qjwx41c8qlsm":[0,2,13],"hbdj6xvcl97j":[13],"h5nmrv2heetp":[0,15],"8lt5po19s9q2a":[0,2,10,13,14],"19zw2lj17ocv6t":[0,2,13,14],"15tr5p8egoujq":[0,1,13,14,15],"rnehvbd04afh":[0,15],"p7o2s2fr9tg":[15],"g0sbw91txnq83":[0,1],"1k5rdfg5ab2ge":[1],"f3nwx1vgikaf":[0],"9evmlp10vu25z":[2,13,15],"1uiptpea9sohs":[0,15],"19mcdsmyf04pk":[15],"15dj66e140n9mk":[0,15],"khohpv13gwbhp":[0,15],"1y8oaj01hrnk2u":[0,15],"wcdcmo1035xbm":[0,2,13],"m6qzbkb2q8sy":[6,13],"c6fe9w1e7kma6":[2,13],"d66mxg1dd1slm":[1,15],"vma9h51pd7yib":[1,5],"1nlfyhj1d16mex":[2,13],"izu4n1jjf2x7":[15],"1sobeh31j1ce7t":[2,13],"1l7koje15ihh0k":[0],"25nisl3kj7mv":[0],"ixz9n1d4udld":[0,14,15],"r5vxsc1wvckq2":[2,10,13,15],"1egjkfu19hrja0":[2,13,14],"1oy3pihqcs8nf":[2,13],"2pa4oq1bfhh1g":[2,13],"1nv928qtwer74":[13,15],"hzgf25eqdgdj":[2,13],"109qmhe14ppke8":[13],"1pf2tel1cxfs1b":[1,15],"6a594e1rcjdqk":[0,2,13],"ja9htkqfkqw6":[0],"1jj8g221hczzo0":[7],"1nxg9dpayrf7v":[0,9,15],"b1e40j1yyj7k5":[0,9,15],"1vzus1q7wwdt0":[0,9,15],"1oaim1t1cm6vc3":[2],"1eew9x41veaame":[0,1,5,10,11,14,15],"1uoaoad19ao0lb":[0,10],"jlkfo6k1vhj0":[0],"93asdvrmipmp":[0],"1tww49j1xjkd4t":[0,15],"cl6gvrg4cdrx":[0,5],"1dptcgu2prsds":[2,13],"n5c3nz1ty29qt":[0,1,13,14,15],"1xox2xg73pv7u":[5,7,13],"180gfp515rtjcj":[2,6,7,11,15],"l18hpx13wmxvz":[2,13],"9y9xnz160odsh":[1,8,15],"r0s0aco0d39u":[1,15],"rej10h1l9w0mz":[1,8,15],"swhqrtd9gu8z":[2,13],"8crbamm0pxq4":[0,1,8,14],"12ys7g91mgkrlz":[1,8,9],"tpmopx3lq8vj":[1,8,9],"1x3a04y1hnsqm0":[0,13],"rsauao1cdu822":[0,15],"wlsc3hfu5r7j":[15],"14qiz8p1f6jkf":[2,13,14,15],"iif69zivjrix":[15],"1qhgx3ohmauze":[13],"1om8fdq14j7q48":[3,4],"17n8gp05pw1vu":[13],"139cugjwj5cp9":[2,9,13],"liqm9q4ak7ts":[0,1,2,8,14,15],"1o4umheuxqi98":[1,14],"140g4e3194entx":[0,2,13,14],"1eoylv2uy2oec":[0,2],"fhpude1ttj34s":[15],"p56s7b1iuccyp":[0,15],"1vwt1zc13nzziu":[13],"pt593b1m66ydd":[0,9,15],"1lfs1g51yl5hpz":[0,9,11,15],"71kq7y1i5htck":[0,9,10,15],"1gbvhsuq759fw":[0,9,15],"1ae73ec102dm9y":[0,9,15],"1xpgq9v9vtfad":[0,9,15],"zcfq4bumywe":[0,15],"3mcr2nrf0b0d":[0,2,14,15],"4fmexkxco7ye":[0,2,14],"3168791ny3kv7":[0,9],"z0n7f2sqhyj4":[0,2],"n1333m1kkr6fg":[0,2,6],"917oeinqn1o0":[2,13,14,15],"10qkfdz54tnb5":[2,13],"2vm5py1xwq23k":[0],"1c5csi73sv7a5":[0,9,15],"4cnqyl1e9x1k3":[15],"4lek2x17s6rbj":[0,5,15],"l98gqizf3rug":[2,13],"lbj36v11mlq6t":[0,1,2,13],"womy30w1ptru":[8,15],"sc2avj1fyyq1x":[0,13],"x35umj5z6ns1":[15],"jh82y21pe214g":[0,1,3,5,9,13],"nuihg01si5fl2":[0,1,9,13],"avqmr412671uq":[0,1,5,13],"6be0uj1bq4uzp":[0,9,15],"1b17egz1pyag7p":[0,2,6,9,13,14],"uhgyga1yxkjgo":[15],"17qjnnpxqf2nz":[0],"1mtya1obwl3iy":[0],"nsin7ubc36dc":[0],"6sepcm1de8xo8":[0,6],"1sn5uops5v2oz":[0,6],"1mhv27j1knx1th":[0],"1yi64gz1g851lh":[6,13],"10eojc11xxvb7z":[0,3,15],"1lnkbe01umkm6m":[2,8,15],"12dc6difknqyw":[15],"1haak9wrp7kvy":[2,15],"mt5x8n1whznvl":[2,13],"u63plo1q0sfra":[0,6,9],"10s4ta212dajrw":[0,1,13],"1yk4r9sjjup0a":[3,15],"efu7i01f9a08m":[2,13],"1ktskhmk0js7c":[1,9,15],"1q72e3s1wvzbou":[0,2,13,14],"1k1g8l1la55jf":[0,9,15],"rr8kll1mred77":[0,9,15],"1pe1lkj1as4ekp":[0,9,14,15],"1eak6qd1dckyh3":[1],"1otynw16n6lwb":[0,5],"1gyrd426k5h7k":[1,13],"phpflu1v3yc3s":[2,13],"exosewl6b6k2":[6,13],"13lyhhsl5ys5e":[11],"chj552mryeio":[0],"6n4r8i1xazxm8":[2,13],"1i3j1l096yhc2":[2,13],"68uqua1ft3geg":[2,13],"vs5vh656nm8o":[6],"17w6x741q13n9e":[6],"6yjhf81phyfzu":[6],"e6o610od9p36":[0,3,9,15]};

    window.VaultGenres = {
        LIST, lookUp, key, fromSubjects,
        // What is saved on the book wins over the looked-up list.
        forBook: book => book.genres ?? (FOUND[key(book.title || '', book.author || '')] || []).map(i => LIST[i])
    };
})();
